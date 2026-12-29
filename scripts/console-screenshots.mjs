// Captures console screenshots into static/img/agent/<name>-{light,dark}.png.
// Runs each console's real UI from its repo and answers its requests with console-fixtures.mjs: no backend, no wallet.
// Needs Chrome, Node 22+, and the console repos checked out next to this one with `npm ci` run in their web/.
// Usage: node scripts/console-screenshots.mjs [shot ...]   (no argument = every shot)
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  OWNER,
  AMOY_6022,
  agentApi,
  draft,
  notMinted,
  orchestratorApi,
  spendPolicy,
} from "./console-fixtures.mjs";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const CHROME =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT_DIR = join(REPO, "static/img/agent/");
const WIDTH = 1600;
const HEIGHT = 1000;
const PORT = 9333;

const CONSOLES = {
  agent: {
    repo: process.env.AGENT_NODE_DIR ?? join(REPO, "../agentic-agent-node"),
    port: 5601,
    api: agentApi,
  },
  orchestrator: {
    repo:
      process.env.ORCHESTRATOR_DIR ?? join(REPO, "../agentic-orchestrator"),
    port: 5602,
    api: orchestratorApi,
  },
};

const FONT_ORIGINS = [
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
];

// A connected wallet, served in place of each console's wallet module.
const WALLET_MODULE = `
const wallet = { address: "${OWNER}", isConnected: true, wallet: { request: async () => { throw new Error("no wallet in screenshots") } } };
export const WalletProvider = ({ children }) => children;
export const useWallet = () => wallet;
`;

// On-chain reads replaced in the console's own modules: [export, default answer].
const CHAIN_READS = {
  "/src/queries/contracts/agent-ens-registry.ts": [
    "getEnsRecordsDrift",
    "{ provisioned: true, drift: [] }",
  ],
  // The owner moderates the collection, the agent's wallet doesn't.
  "/src/queries/contracts/agent-collection.ts": [
    "canMintDirectly",
    `args[1] === "${OWNER}"`,
  ],
};

// What the console shows before the mint.
const beforeMint = (registration) => ({
  "GET /agent/soul": { soul: "" },
  "GET /access/me": notMinted,
  "GET /agent/registration": registration,
});

// Each shot opens a page, optionally acts on it, then captures the viewport.
// api replaces some of the console's answers, reads some of its on-chain reads.
const SHOTS = {
  "identity-republish": {
    path: "/dashboard/identity",
    waitFor: "Republish",
    reads: {
      getEnsRecordsDrift: `{ provisioned: true, drift: [{ key: "url", current: "https://old.example.com", desired: "https://claims.example.com" }] }`,
    },
  },
  "soul-guidance": {
    path: "/dashboard/identity",
    waitFor: "Guidance",
    api: {
      "GET /agent/guidance": {
        content:
          "Answer insurance claim questions in plain English. Ask for the claim number before anything else. Never promise a payout.",
      },
    },
    act: (page) => page.scrollTo("Guidance"),
  },
  "wizard-details": {
    path: "/dashboard/identity",
    waitFor: "Set up identity",
    api: beforeMint({}),
    act: async (page) => {
      await openWizard(page);
      await page.press('[role="dialog"] [role="combobox"]', "", 1);
      await page.press('[role="option"]', "acme-support");
      await page.fill('input[placeholder="my-agent"]', "claims");
      await page.press('[role="dialog"] [role="combobox"]', "role");
      await page.press('[role="option"]', "Expert");
    },
  },
  "wizard-new-collection": {
    path: "/dashboard/identity",
    waitFor: "Set up identity",
    api: beforeMint({}),
    act: async (page) => {
      await openWizard(page);
      await page.click("New");
      await fillCollection(page);
    },
  },
  "wizard-mint": {
    path: "/dashboard/identity",
    waitFor: "Continue setup",
    api: beforeMint(draft),
    act: async (page) => {
      await page.click("Continue setup");
      await page.waitFor("Send gas & self-register");
      await page.waitFor("needs moderator approval");
    },
  },
  "wizard-ens": {
    path: "/dashboard/identity",
    waitFor: "Continue setup",
    api: {
      "GET /agent/registration": {
        ...agentApi["GET /agent/registration"],
        ensStatus: "submitted",
      },
      "POST /agent/registration/mint/check": { mintStatus: "confirmed" },
      "POST /agent/registration/ens/check": { ensStatus: "confirmed" },
    },
    act: async (page) => {
      await page.click("Continue setup");
      await page.waitFor("ENS registration is in progress");
      page.answer(
        "GET /agent/registration",
        agentApi["GET /agent/registration"],
      );
      await page.click("Refresh status");
      await page.waitFor("Identity complete");
    },
  },
  llm: { path: "/dashboard/llm", waitFor: "established" },
  tools: { path: "/dashboard/mcp", waitFor: "run_command" },
  "mcp-add": {
    path: "/dashboard/mcp",
    waitFor: "run_command",
    act: async (page) => {
      await page.click("Add");
      await page.waitFor("Add MCP connection");
      await page.fill('input[placeholder="my-tools"]', "docs-search");
      await page.fill(
        'input[placeholder="https://my.mcp.com/v1/…"]',
        "https://mcp.example.com/v1",
      );
    },
  },
  memory: { path: "/dashboard/memory", waitFor: "Claims agent introduction" },
  access: { path: "/dashboard/access", waitFor: "CI pipeline" },
  "access-add": {
    path: "/dashboard/access",
    waitFor: "CI pipeline",
    act: async (page) => {
      await page.click("Add");
      await page.waitFor("Give access to");
      await page.fill('input[placeholder="Alice"]', "Bob");
      await page.fill(
        'input[placeholder="0x…"]',
        "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
      );
      await page.fill('input[placeholder="90"]', "30");
      // Permission rows follow the order of ACCESS_SCOPES, after the "Give access to" select.
      await page.press('[role="dialog"] [role="combobox"]', "", 2);
      await page.press('[role="option"]', "Read and write");
      await page.press('[role="dialog"] [role="combobox"]', "", 4);
      await page.press('[role="option"]', "Read");
    },
  },
  playground: {
    path: "/dashboard/playground",
    waitFor: "No messages yet",
    act: async (page) => {
      await page.fill('textarea[placeholder^="Type a message"]', "Who are you?");
      await page.sendMessage();
      await page.waitFor("claim number");
    },
  },
  "payment-receive-rule": {
    path: "/dashboard/payments",
    waitFor: "Owner free access",
    act: async (page) => {
      await page.click("Add pricing rule");
      await page.waitFor("Prices per call");
      // Amounts stay in atomic units until the node has read the token.
      await page.waitFor("decimals");
      await page.fill('input[placeholder="Public price"]', "Public price");
      await page.fill('input[placeholder="0.01"]', "0.01");
      await page.waitFor("advertised to callers");
    },
  },
  payments: {
    path: "/dashboard/payments",
    waitFor: "Small $6022 payments",
    api: spendPolicy,
  },
  "payment-spend-rule": {
    path: "/dashboard/payments",
    waitFor: "Owner free access",
    act: async (page) => {
      await page.click("Add spend rule");
      await page.waitFor("Cap per payment");
      await page.press('[role="dialog"] [role="combobox"]');
      await page.press('[role="option"]', "80002");
      await page.fill('input[placeholder="0x…"]', AMOY_6022);
      await page.waitFor("decimals");
      await page.fill(
        'input[placeholder="Only Base, small amounts"]',
        "Small $6022 payments",
      );
      await page.fill('input[placeholder="Optional"]', "1");
      await page.fill('input[placeholder="Amount"]', "10");
    },
  },
  "orchestrator-agents": {
    console: "orchestrator",
    path: "/dashboard/agents",
    waitFor: "marie-clone",
  },
  "orchestrator-new-collection": {
    console: "orchestrator",
    path: "/dashboard/agents",
    waitFor: "marie-clone",
    act: async (page) => {
      await page.click("New collection");
      await fillCollection(page);
    },
  },
};

async function openWizard(page) {
  await page.click("Set up identity");
  await page.waitFor("Create identity");
}

async function fillCollection(page) {
  await page.waitFor("Moderated mints need");
  await page.fill('input[placeholder="my-agents"]', "acme-support");
  await page.fill('input[placeholder="AGNT"]', "ACMESUP");
  await page.fill(
    'textarea[placeholder^="What this collection"]',
    "Acme's customer support agents.",
  );
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// assertFree stops before driving someone else's browser or shooting another server.
async function assertFree(port) {
  const used = await fetch(`http://localhost:${port}/`).then(
    () => true,
    () => false,
  );
  if (used) throw new Error(`port ${port} is already in use`);
}

async function waitForDebugger() {
  for (let i = 0; i < 50; i++) {
    try {
      const targets = await (
        await fetch(`http://127.0.0.1:${PORT}/json/list`)
      ).json();
      const page = targets.find((target) => target.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error("Chrome did not expose a page target");
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    listeners.get(message.method)?.(message.params);
    if (!pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  };
  socket.onclose = () => {
    for (const { reject } of pending.values())
      reject(new Error("Chrome closed the connection"));
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN)
        return reject(new Error("Chrome closed the connection"));
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails)
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      );
    return result.value;
  };

  const page = {
    send,
    evaluate,
    close: () => socket.close(),
    on: (method, listener) => listeners.set(method, listener),
    // check throws what went wrong while answering the console.
    check: () => {
      if (page.failure) throw page.failure;
    },
    // answer changes one API answer while a shot is running.
    answer: (key, value) => {
      page.answers[key] = value;
    },
    goto: async (path) => {
      await send("Page.navigate", { url: page.origin + path });
      await sleep(500);
    },
    waitFor: async (text, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        page.check();
        if (
          await evaluate(
            `document.body?.innerText.includes(${JSON.stringify(text)})`,
          )
        )
          return;
        await sleep(200);
      }
      throw new Error(`"${text}" never showed up`);
    },
    click: (text) =>
      evaluate(`(() => {
        const button = [...document.querySelectorAll("button")].find((b) => b.innerText.trim() === ${JSON.stringify(text)});
        if (!button) throw new Error("no button " + ${JSON.stringify(text)});
        button.click();
      })()`),
    // press clicks with the mouse, for widgets that ignore element.click(); text and index narrow the match.
    press: async (selector, text = "", index = 0) => {
      const point = await evaluate(`(() => {
        const element = [...document.querySelectorAll(${JSON.stringify(selector)})]
          .filter((e) => e.innerText.includes(${JSON.stringify(text)}))[${index}];
        if (!element) throw new Error("nothing matches " + ${JSON.stringify(selector + " " + text)});
        element.scrollIntoView({ block: "nearest" });
        const box = element.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);
      for (const type of ["mousePressed", "mouseReleased"]) {
        await send("Input.dispatchMouseEvent", {
          type,
          ...point,
          button: "left",
          clickCount: 1,
        });
      }
      await sleep(300);
    },
    // Sets the value through the native setter so React sees the change.
    fill: (selector, value) =>
      evaluate(`(() => {
        const input = document.querySelector(${JSON.stringify(selector)});
        if (!input) throw new Error("no input " + ${JSON.stringify(selector)});
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event("input", { bubbles: true }));
      })()`),
    // sendMessage presses Enter in the playground.
    sendMessage: async () => {
      await evaluate(`document.querySelector("textarea[placeholder^='Type a message']").focus()`);
      for (const type of ["rawKeyDown", "keyUp"])
        await send("Input.dispatchKeyEvent", {
          type,
          key: "Enter",
          code: "Enter",
          windowsVirtualKeyCode: 13,
        });
    },
    scrollTo: (title) =>
      evaluate(`[...document.querySelectorAll("[data-slot=card-title]")]
        .find((e) => e.innerText === ${JSON.stringify(title)})
        .closest("[data-slot=card]").scrollIntoView({ block: "end" })`),
    screenshot: async (file) => {
      await evaluate("document.activeElement?.blur()");
      await sleep(400);
      page.check();
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(file, Buffer.from(data, "base64"));
    },
  };
  return page;
}

// intercept answers the console's requests from its fixtures and blocks everything else but the fonts.
async function intercept(page) {
  const respond = (requestId, status, type, body) =>
    page.send("Fetch.fulfillRequest", {
      requestId,
      responseCode: status,
      responseHeaders: [{ name: "content-type", value: type }],
      body: Buffer.from(body).toString("base64"),
    });
  const answer = async ({ requestId, request }) => {
    const { origin, pathname } = new URL(request.url);
    if (FONT_ORIGINS.includes(origin)) {
      await page.send("Fetch.continueRequest", { requestId });
    } else if (origin !== page.origin) {
      await page.send("Fetch.failRequest", {
        requestId,
        errorReason: "BlockedByClient",
      });
    } else if (pathname.startsWith("/api/")) {
      const key = `${request.method} ${pathname.slice("/api".length)}`;
      const known = key in page.answers;
      if (!known) page.failure ??= new Error(`no fixture for ${key}`);
      await respond(
        requestId,
        known ? 200 : 404,
        "application/json",
        JSON.stringify(known ? page.answers[key] : { code: "not_found" }),
      );
    } else if (pathname === "/src/contexts/wallet-provider-context.tsx") {
      await respond(requestId, 200, "text/javascript", WALLET_MODULE);
    } else if (page.reads && pathname in CHAIN_READS) {
      const [name, fallback] = CHAIN_READS[pathname];
      const source = await (await fetch(request.url)).text();
      const declaration = `export const ${name} = `;
      if (!source.includes(declaration))
        throw new Error(`${pathname} no longer exports ${name}`);
      const stub = `${declaration}async (...args) => (${page.reads[name] ?? fallback});\nconst ${name}OnChain = `;
      await respond(
        requestId,
        200,
        "text/javascript",
        source.replace(declaration, stub),
      );
    } else {
      await page.send("Fetch.continueRequest", { requestId });
    }
  };
  page.on("Fetch.requestPaused", (event) =>
    answer(event).catch((error) => {
      // Chrome drops the pending requests of a page it leaves.
      if (!error.message.includes("InterceptionId")) page.failure ??= error;
    }),
  );
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "http*" }] });
}

// startConsole serves a console's UI with its own Vite.
async function startConsole(name) {
  const { repo, port } = CONSOLES[name];
  const web = resolve(repo, "web");
  const vite = join(web, "node_modules/.bin/vite");
  if (!existsSync(vite))
    throw new Error(`run npm ci in ${web} first, or set its *_DIR variable`);
  await assertFree(port);
  const server = spawn(vite, ["--port", String(port), "--strictPort", "--logLevel", "silent"], {
    cwd: web,
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error(`${name} console stopped`);
    try {
      await fetch(`http://localhost:${port}/`);
      return server;
    } catch {
      await sleep(200);
    }
  }
  server.kill();
  throw new Error(`${name} console did not start`);
}

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(SHOTS);
for (const name of names)
  if (!SHOTS[name]) throw new Error(`unknown shot ${name}`);

if (!existsSync(CHROME))
  throw new Error(`no Chrome at ${CHROME}, set CHROME_PATH`);
await assertFree(PORT);

const profile = mkdtempSync(join(tmpdir(), "console-shots-"));
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    "--hide-scrollbars",
    "--no-first-run",
    "about:blank",
  ],
  { stdio: "ignore" },
);

const servers = [];
try {
  const used = new Set(names.map((name) => SHOTS[name].console ?? "agent"));
  for (const name of used) servers.push(await startConsole(name));

  const page = await connect(await waitForDebugger());
  await page.send("Page.enable");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.send("Emulation.setLocaleOverride", { locale: "en-US" });
  await intercept(page);
  for (const theme of ["light", "dark"]) {
    // Runs before the console's own code, on every page.
    const { identifier } = await page.send(
      "Page.addScriptToEvaluateOnNewDocument",
      {
        source: `localStorage.setItem("agentic-theme", "${theme}");
          localStorage.setItem("session", JSON.stringify({ address: "${OWNER}", refreshToken: "screenshot" }));`,
      },
    );
    for (const name of names) {
      const shot = SHOTS[name];
      const consoleName = shot.console ?? "agent";
      const { port, api } = CONSOLES[consoleName];
      page.origin = `http://localhost:${port}`;
      page.answers = { ...api, ...shot.api };
      page.reads = consoleName === "agent" ? (shot.reads ?? {}) : null;
      await page.goto(shot.path);
      await page.waitFor(shot.waitFor);
      await shot.act?.(page);
      const file = join(OUT_DIR, `${name}-${theme}.png`);
      await page.screenshot(file);
      console.log(`wrote ${file}`);
    }
    await page.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  }
  page.close();
} finally {
  for (const server of servers) server.kill();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill();
    await exited;
  }
  rmSync(profile, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  });
}

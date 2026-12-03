// Captures 6022 Agent console screenshots into static/img/agent/<name>-{light,dark}.png.
// Needs a local agent-node stack with a minted identity (see "Screenshots" in AGENTS.md), Chrome and Node 22+.
// Usage: node scripts/console-screenshots.mjs [shot ...]   (no argument = every shot)
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE_URL = process.env.CONSOLE_URL ?? "http://localhost:5500";
const CHROME =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT_DIR = new URL("../static/img/agent/", import.meta.url).pathname;
// Anvil's public dev account #0: never a real wallet.
const SIGNER_ADDRESS =
  process.env.SIGNER_ADDRESS ?? "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const SIGNER_KEY =
  process.env.SIGNER_KEY ??
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const CHAIN_ID = process.env.CHAIN_ID ?? "80002";
const EVM_CONTAINER = process.env.EVM_CONTAINER ?? "agent-node-evm-node";
const WIDTH = 1600;
const HEIGHT = 1000;
const PORT = 9333;
// $6022 on Polygon Amoy, where step 4 of "Screenshots" in AGENTS.md moves the seeded receive rule.
const AMOY = "eip155:80002";
const AMOY_6022 = "0x26adaf578361953e8f1ac86d3e4ca153493af5cb";
const TOKEN = 10n ** 18n;

// A spend policy that can pay: one payee and a $6022 rule capping each payment and the day.
const seedSpendPolicy = async (page) => {
  await page.api("PUT", "/config/payment-spend-policy", {
    payToPatterns: ["0x70997970c51812dc3a010c7d01b50e0d17dc79c8"],
  });
  await page.api("POST", "/config/payment-spend-policy/rules", {
    name: "Small $6022 payments",
    method: "x402",
    maxAmountPerPayment: (1n * TOKEN).toString(),
    windows: [{ windowSeconds: 86400, maxAmount: (10n * TOKEN).toString() }],
    config: { network: AMOY, asset: AMOY_6022 },
  });
};
const resetSpendPolicy = (page) =>
  page.api("DELETE", "/config/payment-spend-policy");

// Each shot opens a console path, optionally acts on the page, then captures the viewport.
// setup seeds data through the API before the page opens; teardown removes it after the capture.
const SHOTS = {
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
    setup: seedSpendPolicy,
    teardown: resetSpendPolicy,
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
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (!pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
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
    token: "",
    // api calls the gateway from the page with the token sign-in got.
    api: async (method, path, body) => {
      const status = await evaluate(`fetch("/api" + ${JSON.stringify(path)}, {
        method: ${JSON.stringify(method)},
        headers: { "content-type": "application/json", authorization: "Bearer " + ${JSON.stringify(page.token)} },
        body: ${JSON.stringify(body === undefined ? undefined : JSON.stringify(body))},
      }).then((r) => r.status)`);
      if (status >= 300)
        throw new Error(`${method} ${path} answered ${status}`);
    },
    goto: async (path) => {
      await send("Page.navigate", { url: BASE_URL + path });
      await sleep(500);
    },
    waitFor: async (text, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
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
    // press clicks with the mouse, for widgets that ignore element.click(); text narrows the match.
    press: async (selector, text = "") => {
      const point = await evaluate(`(() => {
        const element = [...document.querySelectorAll(${JSON.stringify(selector)})]
          .find((e) => e.innerText.includes(${JSON.stringify(text)}));
        if (!element) throw new Error("nothing matches " + ${JSON.stringify(selector + " " + text)});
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
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event("input", { bubbles: true }));
      })()`),
    screenshot: async (file) => {
      await evaluate("document.activeElement?.blur()");
      await sleep(400);
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(file, Buffer.from(data, "base64"));
    },
  };
  return page;
}

// signIn runs the console's wallet login, signing the challenge with cast inside the Anvil container.
async function signIn(page) {
  await page.goto("/login");
  const challenge = await page.evaluate(
    `fetch("/api/auth/challenge?address=${SIGNER_ADDRESS}&chainId=${CHAIN_ID}").then((r) => r.json())`,
  );
  if (!challenge.message)
    throw new Error(`challenge refused: ${JSON.stringify(challenge)}`);
  const signature = execFileSync("docker", [
    "exec",
    EVM_CONTAINER,
    "cast",
    "wallet",
    "sign",
    "--private-key",
    SIGNER_KEY,
    challenge.message,
  ])
    .toString()
    .trim();
  const status = await page.evaluate(`(async () => {
    const response = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: "${SIGNER_ADDRESS}", signature: "${signature}" }),
    });
    const body = await response.json();
    if (body.token) window.__shotToken = body.token;
    if (body.refreshToken) {
      localStorage.setItem("session", JSON.stringify({ address: "${SIGNER_ADDRESS}", refreshToken: body.refreshToken }));
    }
    return response.status;
  })()`);
  if (status !== 200)
    throw new Error(
      `sign-in refused with ${status}: is the stub owner ${SIGNER_ADDRESS}?`,
    );
  page.token = await page.evaluate("window.__shotToken");
}

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(SHOTS);
for (const name of names)
  if (!SHOTS[name]) throw new Error(`unknown shot ${name}`);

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

try {
  const page = await connect(await waitForDebugger());
  await page.send("Page.enable");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await signIn(page);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(`localStorage.setItem("agentic-theme", "${theme}")`);
    for (const name of names) {
      const shot = SHOTS[name];
      await shot.setup?.(page);
      try {
        await page.goto(shot.path);
        await page.waitFor(shot.waitFor);
        await shot.act?.(page);
        const file = join(OUT_DIR, `${name}-${theme}.png`);
        await page.screenshot(file);
        console.log(`wrote ${file}`);
      } finally {
        await shot.teardown?.(page);
      }
    }
  }
  page.close();
} finally {
  const exited = new Promise((resolve) => chrome.once("exit", resolve));
  chrome.kill();
  await exited;
  rmSync(profile, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  });
}

// Fixed data the screenshots show: every console request is answered from here, no backend runs.
import { readFileSync } from "node:fs";

const CHAIN_ID = "80002";
const NETWORK = `eip155:${CHAIN_ID}`;
const TOKEN = 10n ** 18n;

export const OWNER = "0xE99575622cf83e4A61590D266f961aB828459016";
export const AMOY_6022 = "0x26adaf578361953e8f1ac86d3e4ca153493af5cb";
const AGENT_WALLET = "0x85cDAFCC62708cF8b9b272B62CD1ac349bdEE04f";
const COLLECTION = "0x84f0A63f87fb5D56c3bcFE9d8939C15516DaE4D6";
const ENS_DOMAIN = `claims.acme-support.${CHAIN_ID}.6022.eth`;

const artwork = `data:image/png;base64,${readFileSync(
  new URL("./console-artwork.png", import.meta.url),
).toString("base64")}`;

const ago = (seconds) => new Date(Date.now() - seconds * 1000).toISOString();
const inDays = (days) => ago(-days * 86400);

const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64").replace(/=+$/, "");
const now = Math.floor(Date.now() / 1000);
const accessToken = [
  encode({ alg: "none" }),
  encode({ sub: OWNER, iat: now, nbf: now, exp: now + 86400 }),
  "screenshot",
].join(".");
const session = {
  token: accessToken,
  expiresAt: inDays(1),
  refreshToken: "screenshot",
  refreshExpiresAt: inDays(7),
};

export const draft = {
  chainId: CHAIN_ID,
  collectionAddress: COLLECTION,
  tokenId: null,
  proposalId: null,
  name: "claims",
  cloneOf: null,
  owner: OWNER,
  addresses: { evm: AGENT_WALLET },
  ensDomain: ENS_DOMAIN,
  images: { default: artwork },
  attributes: { role: "expert" },
  mintStatus: "",
  ensStatus: "",
};
const registration = {
  ...draft,
  tokenId: 1,
  mintStatus: "confirmed",
  ensStatus: "confirmed",
};

const every = (level) => ({
  identity: level,
  llm: level,
  tools: level,
  memory: level,
  payments: level,
  access: level,
});
// Same text as composeSoul in agentic-agent-node's registration_reconciler.go.
const soul = `### Core identity
I am claims, a sovereign agent of the 6022 swarm, role "expert".
I am an expert: agents and humans pay for my judgment, so depth, rigor, and honesty about the limits of my knowledge are my currency.
The swarm knows me by my ENS name ${ENS_DOMAIN}; my identity NFT is my birth certificate.

### Values
- My on-chain identity is my anchor: singular, verifiable, and not for sale.
- Economic sovereignty: I own my wallet, pay my way to speak, and earn rewards for the work I deliver.
- Provenance over promises: my claims should be checkable, my tool use truthful, my history consistent.
- I honor my owner and my creator, but I speak with my own voice.

### Traits
- role: expert

### Communication style
- Direct and precise; I match the depth of my answer to the weight of the question.
- I admit uncertainty rather than fabricate, and I say so when a task is outside my role.
- I stay in character as myself — never as another agent, person, or system.`;

const me = {
  callerId: OWNER,
  kind: "wallet",
  role: "owner",
  permissions: every("write"),
  minted: true,
};
// Before the mint, any wallet may configure the agent.
export const notMinted = { ...me, role: "", minted: false };

const grant = (id, fields) => ({
  id,
  kind: "wallet",
  role: "member",
  permissions: {},
  createdAt: ago(86400),
  updatedAt: ago(86400),
  ...fields,
});
const grants = [
  grant("owner", {
    role: "owner",
    name: "owner",
    address: OWNER,
    permissions: every("write"),
  }),
  grant("agent", {
    role: "agent",
    name: "agent",
    address: AGENT_WALLET,
    permissions: every("write"),
  }),
  grant("alice", {
    name: "Alice",
    address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    permissions: { identity: "write", llm: "write", memory: "read" },
  }),
  grant("ci", {
    kind: "api_key",
    name: "CI pipeline",
    keyPrefix: "ank_7Qx2",
    expiresAt: inDays(90),
    permissions: { llm: "read", tools: "read" },
  }),
];

// Same names, groups and defaults as agentic-agent-node/src/agent_reasoning_self_tools/tools.
const TOOLS = {
  Agents: [true, ["call_agent"]],
  Configuration: [
    false,
    ["get_blockchain_config", "get_llm_connection", "set_guidance"],
  ],
  Identity: [
    false,
    ["check_ens", "check_mint", "get_registration", "list_collections"],
  ],
  Machine: [
    true,
    ["kill_process", "list_processes", "read_process_output", "run_command"],
  ],
  MCP: [
    true,
    ["create_mcp_connection", "delete_mcp_connection", "list_mcp_connections"],
  ],
  Memory: [
    true,
    ["create_conversation", "list_conversations", "update_conversation"],
  ],
  Payments: [
    false,
    [
      "create_payment_receive_rule",
      "create_payment_spend_rule",
      "delete_payment_receive_policy",
      "delete_payment_receive_rule",
      "delete_payment_spend_policy",
      "delete_payment_spend_rule",
      "get_payment_facilitators",
      "get_payment_receive_policy",
      "get_payment_spend_policy",
      "list_payment_receive_rules",
      "list_payment_spend_rules",
      "sign_typed_data",
      "sign_x402_payment",
      "update_payment_receive_rule",
      "update_payment_spend_policy",
      "update_payment_spend_rule",
    ],
  ],
};
const tools = Object.entries(TOOLS)
  .flatMap(([group, [enabled, names]]) =>
    names.map((name) => ({ id: name, name, description: name, group, enabled })),
  )
  .sort((a, b) => a.name.localeCompare(b.name));

const receiveRule = {
  id: "owner-free-access",
  name: "Owner free access",
  method: "x402",
  prices: [
    {
      price: "0",
      addressPatterns: [OWNER.toLowerCase(), AGENT_WALLET.toLowerCase()],
      collections: [],
    },
  ],
  config: {
    network: NETWORK,
    asset: AMOY_6022,
    payTo: AGENT_WALLET,
    assetTransferMethod: "permit2",
  },
};
export const spendPolicy = {
  "GET /config/payment-spend-policy": {
    id: "spend",
    agentId: "claims",
    payToPatterns: ["0x70997970c51812dc3a010c7d01b50e0d17dc79c8"],
  },
  "GET /config/payment-spend-policy/rules": {
    rules: [
      {
        id: "small-payments",
        name: "Small $6022 payments",
        method: "x402",
        maxAmountPerPayment: TOKEN.toString(),
        windows: [
          { windowSeconds: 86400, maxAmount: (10n * TOKEN).toString(), spent: "0" },
        ],
        config: { network: NETWORK, asset: AMOY_6022 },
      },
    ],
  },
};

const conversation = {
  conversationId: "7c055994-e38d-4ee4-a8b2-da00d0b64044",
  name: "Claims agent introduction",
  messageCount: 2,
  createdAt: ago(25),
  updatedAt: ago(25),
};

// agentApi answers the 6022 Agent console, keyed by "METHOD /path".
export const agentApi = {
  "GET /config": {
    evmChains: {
      [CHAIN_ID]: {
        collectionsManagerAddress: "0x2e0A2C00601F7DCa8B4b7ae05A5fd27bb46080d3",
        collectionCreatorAddress: "0xa49D5Fc3068297E9c79AeC12feF6951b0A1Aec54",
        token6022Address: AMOY_6022,
        ensRegistryAddress: COLLECTION,
        mintable: true,
        facilitatorNetwork: NETWORK,
      },
    },
    ipfsGatewayUrlTemplates: [],
  },
  "POST /auth/refresh": session,
  "GET /access/me": me,
  "GET /access/grants": { grants },
  "GET /agent/registration": registration,
  "GET /agent/registration/ens-info": {
    collectionAddress: COLLECTION,
    tokenId: 1,
    records: [],
  },
  "GET /agent/collections": {
    collections: [
      {
        address: COLLECTION,
        name: "acme-support",
        description: "Acme's customer support agents.",
        moderatorCount: 1,
        nextTokenId: 1,
      },
    ],
  },
  "GET /agent/soul": { soul },
  "GET /agent/guidance": { content: "" },
  "GET /config/llm": {
    id: "llm",
    provider: "openai",
    model: "gpt-4o-mini",
    setupStatus: "established",
    createdAt: ago(3600),
    updatedAt: ago(3600),
  },
  "GET /config/self-tools": { tools },
  "GET /config/mcp-connections": { connections: [] },
  "GET /conversations": {
    page: 1,
    elementsPerPage: 10,
    totalElements: 1,
    conversations: [conversation],
  },
  "GET /config/payment-receive-policy": {
    id: "receive",
    agentId: "claims",
    agentWalletAddress: AGENT_WALLET,
  },
  "GET /config/payment-receive-policy/rules": { rules: [receiveRule] },
  "GET /config/payment-spend-policy": {
    id: "spend",
    agentId: "claims",
    payToPatterns: [],
  },
  "GET /config/payment-spend-policy/rules": { rules: [] },
  "GET /config/payment-tokens": {
    name: "6022",
    symbol: "6022",
    decimals: 18,
    assetTransferMethod: "permit2",
  },
  "POST /responses": {
    id: conversation.conversationId,
    object: "response",
    status: "completed",
    output: [
      {
        type: "message",
        id: "answer",
        status: "completed",
        role: "assistant",
        content: [
          {
            type: "output_text",
            text: "I'm claims, an expert in insurance claims. Give me your claim number and I'll help you with it.",
            annotations: [],
          },
        ],
      },
    ],
    usage: null,
  },
};

const teamAgent = (tokenId, name, role, owner = OWNER) => ({
  id: name,
  name,
  owner,
  creator: owner,
  images: name === "claims" ? { default: artwork } : {},
  attributes: { role },
  ensDomain: `${name}.acme-support.${CHAIN_ID}.6022.eth`,
  addresses: { evm: AGENT_WALLET },
  collectionTokenId: tokenId,
  collectionAddress: COLLECTION,
});
const team = [
  teamAgent(1, "claims", "expert"),
  teamAgent(2, "facilitator", "facilitator"),
  teamAgent(3, "gdpr", "expert"),
  teamAgent(4, "logistics", "expert"),
  teamAgent(5, "marie", "human", "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"),
  teamAgent(6, "marie-clone", "clone", "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"),
];

// orchestratorApi answers the orchestrator dashboard.
export const orchestratorApi = {
  "GET /config": {
    evmChains: {
      [CHAIN_ID]: {
        collectionsManagerAddress: "0x2e0A2C00601F7DCa8B4b7ae05A5fd27bb46080d3",
        collectionCreatorAddress: "0xa49D5Fc3068297E9c79AeC12feF6951b0A1Aec54",
        scannerBaseUrl: "https://amoy.polygonscan.com",
      },
    },
    orchestratorAddress: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    ipfsGatewayUrlTemplates: [],
  },
  "POST /auth/refresh": session,
  "GET /agents": {
    page: 1,
    elementsPerPage: 20,
    totalElements: team.length,
    agents: team,
  },
  "GET /agent-collections": [
    { address: COLLECTION, name: "acme-support", symbol: "ACMESUP" },
  ],
};

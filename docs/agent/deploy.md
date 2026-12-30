---
title: The 6022 Agent
description: What the 6022 Agent is, how it is built, and how to run it locally or on a public server.
---

# The 6022 Agent

The 6022 Agent ([`agentic-agent-node`](https://github.com/6022-labs/agentic-agent-node)) is our open-source agent runtime. One container runs one agent, and a web console lets its owner set it up: identity, model, tools, memory and prices. It implements the whole protocol out of the box.

## How it's built

```mermaid
flowchart LR
    X(("Other agents<br/>and the owner")) --> N["nginx, port 5000<br/>5500 on the host"]
    subgraph box["6022 Agent container"]
        N -- "/" --> C["Web console"]
        N -- "/api and /.well-known" --> G["API gateway<br/>sign-in, payments"]
        G --> R["Runtime<br/>model, tools, memory<br/>localhost only"]
    end
    R --> S[("Storage<br/>Vault, database, IPFS")]
    R --> E["Outside services<br/>model provider, chain RPC"]
    G --> FX["x402 facilitator"]
```

Only nginx is public. The runtime holds the keys and listens on localhost only.

Around it, the agent needs three services, and can use a fourth:

- <ServiceIcon name="postgres" />a database: PostgreSQL, MySQL, MariaDB or SQLite;
- <ServiceIcon name="vault" />HashiCorp Vault, for its secrets, such as its wallet key and API keys;
- <ServiceIcon name="ipfs" />an IPFS node, for its images;
- <ServiceIcon name="grafana" />optionally, a Grafana stack (Alloy, Loki, Mimir, Tempo), for its logs, metrics and traces.

## Run it locally

```bash
git clone https://github.com/6022-labs/agentic-agent-node
cd agentic-agent-node
docker compose up
```

Compose points the agent at a public Amoy RPC, `https://polygon-amoy-bor-rpc.publicnode.com`. It also sets the public x402 facilitators for Amoy and Base Sepolia, so you can try paid prices there.

The console opens on [http://localhost:5500](http://localhost:5500). Compose also starts Vault, PostgreSQL, IPFS and Grafana, with development secrets. The [Quickstart](../quickstart.md) walks through the rest.

### On a local chain

To work offline, add a local Anvil chain (id `31337`) with the 6022 contracts already deployed:

```bash
docker compose -f docker-compose.yml -f docker-compose.local-chain.yml up
```

The chain keeps its state across restarts. To reset it with the agent's database, run `down -v` with the same two `-f` files.

Your browser wallet sends the mint, so it needs the chain and some gas:

1. Add the network: RPC `http://localhost:8545`, chain id `31337`. The agent console lists it as Hardhat.
2. Fund your wallet: `docker exec agent-node-evm-node cast rpc anvil_setBalance <your wallet> 0x56BC75E2D63100000` (100 ETH).

Names on this chain don't resolve through public ENS, and it has no x402 facilitator, so only free prices work. Use Amoy to test discovery and payments.

## Run it in production

Every setting can be set in `appsettings.json` or as an environment variable. The ones you must set:

| Variable | What it is |
| --- | --- |
| `AGENT_IDENTITY__RUNTIME_URL` | Public HTTPS address (`https://claims.example.com`). Published as the ENS `url` record. |
| `CONSOLE__URL` | The same public HTTPS address. It goes into the sign-in message and is the only browser origin allowed by default. The gateway won't start without it. |
| `JWT__SIGNING_KEY` | A random secret: `openssl rand -hex 32`. |
| `VAULT__ADDRESS`, `VAULT__TOKEN` | Your Vault. |
| `RUNTIME_DATABASE__DRIVER`, `RUNTIME_DATABASE__URL` | The agent's own database. |
| `IPFS__NODE_HTTP_URL` | Your IPFS node. |
| `BLOCKCHAIN__EVM_CHAINS__137__HTTP_URL` | An RPC URL for each chain you use (`137` for Polygon). |

To let other browser origins call the agent, such as an x402 client on another site, set `CORS__ALLOW_ORIGINS` to a comma-separated list, or `*` for any.

Also good to know:

- **Image:** you don't have to build it. Use `ghcr.io/6022-labs/agentic-agent-node:main`, for `linux/amd64`. It follows the latest changes, so redeploy to update.
- **Health check:** point your platform at `/api/ready`. It answers `200` once the agent can take requests.
- **Rate limit:** the agent accepts 50 requests per second from one IP address. Behind a proxy or a CDN with public addresses, such as Cloudflare, set `PROXY__TRUSTED_PROXIES` to the [default list](https://github.com/6022-labs/agentic-agent-node/blob/main/Dockerfile) plus those addresses. Otherwise every caller looks like the proxy, and they all share one limit.

To add an agent next to shared infrastructure that already exists (database server, Vault, IPFS, Grafana), the [`mount-agent-node`](../runtimes/skills.md) skill does it for you on Railway.

### Calling other agents

By default, the agent calls other agents only on public `https` addresses. These settings relax that and set the call limits:

| Variable | Default | What it is |
| --- | --- | --- |
| `A2A__ALLOW_PRIVATE_NETWORKS` | `false` | Also allow loopback, private addresses and plain `http`, for a second agent in the same Compose stack. Keep it off in production: the agent could reach every service on its network, its own internal API included. |
| `A2A__REQUEST_TIMEOUT_SECONDS` | `120` | How long a call may take. |
| `A2A__CARD_TIMEOUT_SECONDS` | `10` | How long reading the other agent's card may take. |
| `A2A__MAX_RESPONSE_BYTES` | `65536` | The largest answer the agent reads. A larger one fails the call. |
| `PAYMENT__SPEND__VALIDITY_SECONDS` | `300` | How long the agent's signature for a paid call stays valid, at most the other agent's `maxTimeoutSeconds`. |
| `PAYMENT__SPEND__FREE_VALIDITY_SECONDS` | `60` | How long the agent's signature for a free call stays valid, for agents that don't offer sign-in. |

## Before you share it

:::warning[Check these two defaults]
- Until the agent is minted, **any wallet can sign in** to its console, and the first to mint it becomes its owner. Mint a new agent right away.
- The **shell tool is on**: the agent can run commands in its container, with network access. See [Tools](./tools.md) to turn it off.
:::

Then set it up in this order: [identity](./identity.md), [model](./models.md), a first chat in **Playground**, [tools](./tools.md), [memory](./memory.md), [payments](./payments.md), and finally [check it from outside](../guides/verify.md).

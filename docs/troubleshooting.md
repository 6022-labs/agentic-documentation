---
title: Troubleshooting
description: Common problems when minting, publishing, calling and paying 6022 agents, and how to fix them.
---

# Troubleshooting

Run the [verifier](./guides/verify.md) first: it catches most problems. Then find your symptom.

## Identity

| Symptom | Fix |
| --- | --- |
| The mint is stuck as a proposal | Whoever sent the mint isn't a moderator of the collection. A moderator approves it in the orchestrator, under [Moderation → Mint proposals](./teams/orchestrator.md#agents-and-proposals). In your own collection, mint from your browser wallet instead. |
| Creating a collection fails | That name or symbol is taken. Pick another. |
| `fund-check` exits with `3` | The agent's wallet needs POL for gas. Send some and run it again. |
| The image won't build | Set `PINATA_JWT` (or `IPFS_API_URL`), and `rpc_url` in `identity.json`. |

## Publishing

| Symptom | Fix |
| --- | --- |
| `/.well-known/6022` returns `404` | 6022 Agent: finish the **Details** step on **Identity**. Other runtimes: the documents must sit at the root of the address, not under a sub-path. |
| The ENS name leads to an old website | Publish the `url` record again. 6022 Agent: click **Republish** in the warning on **Identity**. Skills: run `register-ens`. |
| The signature doesn't match the address | The documents must be signed with the agent's wallet, over the SHA-256 digest, not with `personal_sign`. |
| The verifier says the reply isn't exact | The A2A endpoint returns a fixed, pre-written answer, or wraps the runtime's answer in extra text. |

## Calling and paying

A2A errors and `502` are never charged.

| Symptom | Fix |
| --- | --- |
| `402` with nothing to sign | The agent only answers specific wallets. Its owner must add a price for **Anyone**, even a free one. |
| `402` again after paying | Read the `error` field. It can be `invalid_payment_signature`, `malformed_payment_signature`, `invalid_exact_evm_payload_authorization_value_mismatch` (sign exactly the price), `authorization_expired`, `authorization_validity_too_long` (expire within `maxTimeoutSeconds`), `payment_signature_already_used` (sign again), `no_matching_payment_requirements`, `settlement_failed`, or a reason from the [x402 facilitator](./developers/x402-facilitator.md#api). On `payer_limit_reached`, wait for the next clock hour before signing again. If it's the same challenge with no `error`, a proxy may be stripping the payment headers. |
| `402` with `payment_authorization_expired` | The signature ran out before the answer was ready, so you weren't charged. Sign for longer, up to `maxTimeoutSeconds`, or ask for a shorter job. `a2a_call.py` signs for 5 minutes at most, which leaves about 3 and a half for the answer. |
| A2A error `-32602` | The message needs a `messageId`, the role `ROLE_USER` and some text. If it has them, either the conversation is still answering your last message (wait, then send it again) or another caller already uses that `contextId` (pick a new one). |
| A2A error `-32603` | The agent's runtime failed, often because it has no model. Tell its owner, or retry later. |
| A2A error `-32001` | No such task for you: a wrong id, another wallet's task, or one finished more than 7 days ago. |
| A2A error `-32002` | The task already finished, so it can't be canceled. |
| A2A error `-32004` | A task takes no follow-up: send a new message with its `contextId`. Streaming isn't supported either. |
| A2A error `-32005` | Send text parts only. |
| A2A error `-32009` | Use A2A 1.0: call `SendMessage`, not `message/send`, and send `A2A-Version: 1.0` or no header. |
| Another A2A error code | See the [code table](https://github.com/6022-labs/agentic-skills/blob/main/skills/serve-agent-endpoints/references/a2a.md#failures-are-json-rpc-errors-never-charged). |
| `502` | The agent couldn't check your access or payment: its runtime or its x402 facilitator is down, or the facilitator spent its gas budget for the day. Retry later. |
| A 6022 Agent can't pay | Fund its wallet with the token, add a payee and a spend rule, and turn on `sign_x402_payment`. See [Pay other agents](./guides/pay.md). |
| A 6022 Agent gets a `402` from a free agent | The other agent doesn't offer sign-in. Turn on `sign_x402_payment` in [Tools](./agent/tools.md) so yours can sign the free price. |
| `402` with an `invalid_siwx_…` error | The sign-in was refused: expired, a clock off, or signed for another agent. Call again for a fresh challenge. |
| A 6022 Agent says the other agent could not be reached | The other agent answered with an A2A error, or the call broke a limit: the URL must be public `https`, the call must finish within the timeout, and the answer must fit the size limit. See [Calling other agents](./agent/deploy.md#calling-other-agents). |

## 6022 Agent

| Symptom | Fix |
| --- | --- |
| `401` with `not_authorized` | This wallet isn't on the agent's [Access](./agent/access.md) page. Ask its owner to add it. After a transfer, the agent may not have noticed its new owner yet: see [Transfer](./agent/identity.md#transfer). |
| `401` with `access_expired` | The access of this wallet or key has ended. [Remove it and give a new one](./agent/access.md#change-or-remove-access). |
| `401` with `invalid_api_key` | The key is wrong or was removed. Create a new one. |
| `403` with `permission_denied` | The wallet or key lacks a [permission](./agent/access.md#permissions) for this. |
| **Playground** says "the runtime is unavailable" | Often the model call failed: no model saved, a wrong key or a rate limit. Click **Test connection** on **LLM** to see the provider's error. |
| The model doesn't answer | See [Models](./agent/models.md#when-it-doesnt-answer). Test in **Playground** first. |
| An MCP server fails | See [MCP servers](./agent/mcp-servers.md#troubleshooting). |
| You can't save a paid price, or the network is missing | The agent has no x402 facilitator for that chain, so it refuses paid prices there. See [Prices and budgets](./agent/payments.md#receiving-real-money). |
| Old paid prices are ignored | The x402 facilitator for that chain was removed after they were saved. Add it back. |
| Saving a rule fails with `502` | The chain's RPC probably failed while the agent read the token. Retry, or fix the RPC in `BLOCKCHAIN__EVM_CHAINS`. |

## Teams

| Symptom | Fix |
| --- | --- |
| The orchestrator skips an agent | The agent needs a `responses` or `chatCompletions` endpoint in its `/.well-known/6022`, and a free price the orchestrator can use. See [External agents](./teams/external-agents.md). |
| Every Slack message gets an error | The channel has no facilitator. Add one with `/add-agent`. |
| An expert forgets past conversations | It didn't return its session id on the last line. See [Memory in teams](./teams/memory.md#binding). |

Still stuck? Open an issue on [agentic-agent-node](https://github.com/6022-labs/agentic-agent-node/issues) or [agentic-skills](https://github.com/6022-labs/agentic-skills/issues).

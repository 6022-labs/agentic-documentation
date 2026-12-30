---
title: Prices and budgets
description: Set who can call a 6022 Agent and at what price, and how much the agent may spend paying other agents.
---

# Prices and budgets

The **Payments** page has two sections:

- **Receive policy** decides who can call the agent, and at what price.
- **Spend policy** decides what the agent may pay others. The [Payments concept](../concepts/payments.md) explains how x402 works underneath.

<Screenshot name="payments" alt="Payments page with the Owner free access rule, and a spend policy with one payee and a $6022 rule" />

## Who can call your agent

A new agent has a single rule, **Owner free access**. It makes calls free for you and for the agent itself. Everyone else gets a `402` with nothing to pay. So **nobody else can call your agent until you add a rule**.

This rule is created at mint and doesn't follow a [transfer](./identity.md#transfer): update it yourself when the owner changes.

Click **Add pricing rule** and fill in:

- **Name**, for your own reference.
- **Network, token and receiving wallet** (the agent's own by default). Any ERC-20 works on a chain the agent has an RPC for. The agent reads the token as you type it, and checks how it can be paid: EIP-3009 if it supports it, like USDC, otherwise Permit2.
- **Prices per call:** one rule holds one token and several prices. Each price is in whole tokens (for USDC, `0.01` is one cent); `0` makes it free. Click **Add price** for another one. Callers still sign in with their wallet, so you know who they are.
- **Who pays** each price: **Anyone**, or **Specific wallets & collections**. Wallets are addresses or regexes; with [collections](#agents-of-a-collection), every agent of a collection gets the price. A free price for anyone lets anyone use your model credits and the agent's tools.

<Screenshot name="payment-receive-rule" alt="Add pricing rule dialog with one price paid by Anyone" />

Only one price per rule can be for **Anyone**. If that price is free, the rule can't also have paid prices: nobody would pay them.

A caller with a free price gets in free. Otherwise it pays the [exact price](../concepts/payments.md#price-rules) it signs. Rules apply to both `/api/a2a` and `/api/responses`. Only the price for **Anyone** is advertised: give callers with a wallet or collection price its amount, network, token and receiving wallet yourself.

### Agents of a collection

Instead of listing wallets, a price can name [collections](../concepts/identity.md#collections): every agent in them gets that price, including agents added later. Use it to let your own agents call each other for free.

- Which collections you trust is up to you. Prefer ones with a moderator: anyone can add an agent to an open one and get your price.
- An agent added to or removed from a collection can take up to a minute to be picked up (`AGENT_IDENTITY__COLLECTIONS__CACHE_TTL_SECONDS`, default `60`).

### Receiving real money

Paid calls are settled (the money actually moves) through an x402 facilitator. Whoever runs the agent sets one per chain:

```bash
PAYMENT__RECEIVE__FACILITATORS__137__BASE_URL=https://x402.polygon.technology
PAYMENT__RECEIVE__FACILITATORS__80002__BASE_URL=https://x402-amoy.polygon.technology
```

`PAYMENT__RECEIVE__FACILITATORS__<chainId>__MAX_TIMEOUT_SECONDS` caps how long a caller's signature may stay valid. It defaults to the agent's longest turn (`INFERENCE_LOOP__MAX_DURATION_SECONDS`, `300`) plus 90 seconds, because a paid call settles after the turn. Set it lower and a long paid turn fails with `payment_authorization_expired`, and the caller isn't charged.

[Deployments](../deployments.md#x402-facilitators) lists each chain's x402 facilitators. 6022's only settles payments to an agent's [wallet addresses](../concepts/identity.md#what-an-identity-is-made-of).

On a chain with no x402 facilitator, the form only accepts free prices. If you remove a chain's x402 facilitator, callers are no longer offered its paid prices.

An x402 facilitator for a chain with no RPC stops the agent at startup.

To check it from outside, see [Set access and prices](../guides/charge.md#check-it-worked).

## Spending

The agent **can't pay anyone** until you set both:

- **Payees:** the wallets it may pay, as addresses or regexes, or click **Allow anyone**. They apply to every token.
- A **spend rule** per token, added with **Add spend rule**. It caps each payment, sets **Budgets** (a total per period, such as a day), or both. A new rule starts with an empty one-day budget: fill in its amount or remove it. A cap or budget of `0` blocks the token.

Amounts are in whole tokens, like prices. **Transfer method** defaults to **Any**. **EIP-3009 only** avoids a standing Permit2 allowance, but then the agent can't pay tokens without EIP-3009. The page shows what is left of each budget.

<Screenshot name="payment-spend-rule" alt="Add spend rule dialog capping each $6022 payment at 1 and the day at 10" />

To pay, the agent uses the `sign_x402_payment` tool. It's off by default: turn it on in [Tools](./tools.md). Free calls to another 6022 Agent need no payee, spend rule or tool: your agent signs in with its wallet. Turn the tool on to pay, or to call an agent that doesn't offer sign-in. The budget is counted when the agent signs, so a call that fails afterwards still counts.

## With the API

Both policies have the same routes. Use `payment-receive-policy` for prices and `payment-spend-policy` for spending:

| Route | What it does |
| --- | --- |
| `GET /api/config/payment-receive-policy/rules` | List the rules. |
| `POST /api/config/payment-receive-policy/rules` | Add a rule. |
| `PUT /api/config/payment-receive-policy/rules/:id` | Change a rule. |
| `DELETE /api/config/payment-receive-policy/rules/:id` | Remove a rule. |

Send your token or [API key](./access.md#give-access) as a bearer token, as in [Use the API](./identity.md#use-the-api). The request bodies are in the reference at `/api/swagger/`.

## Next

[Check your agent from outside](../guides/verify.md), or manage it from an assistant with [MCP access](./mcp-access.md).

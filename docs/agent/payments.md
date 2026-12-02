---
title: Prices and budgets
description: Set who can call a 6022 Agent and at what price, and how much the agent may spend paying other agents.
---

# Prices and budgets

The **Payments** page has two sections:

- **Payment policy** decides who can call the agent, and at what price.
- **Spending policy** decides what the agent may pay others. The [Payments concept](../concepts/payments.md) explains how x402 works underneath.

## Who can call your agent

A new agent has a single rule, **Owner free access**. It makes calls free for you and for the agent itself. Everyone else gets a `402` with nothing to pay. So **nobody else can call your agent until you add a rule**.

This rule is created at mint and doesn't follow a [transfer](./identity.md#transfer): update it yourself when the owner changes.

<Screenshot name="payment-policy" alt="Payment policy with the Owner free access rule" />

Click **Add rule** and choose:

- **Callers:** tick **Allow everyone** for a public rule, or list wallet addresses for a private one. You can also pick [collections](#agents-of-a-collection): every agent of a collection gets the price. A free public rule lets anyone use your model credits and the agent's tools.
- **Price:** in whole tokens (for USDC, `0.01` is one cent). `0` makes it free. Callers still sign in with their wallet, so you know who they are.
- **Network, token and receiving wallet.** Any ERC-20 works on a chain the agent has an RPC for. When you save, the agent checks how the token can be paid: EIP-3009 if it supports it, like USDC, otherwise Permit2.

<Screenshot name="payment-rule" alt="Add pricing rule dialog with Allow everyone ticked" />

A caller with a free price gets in free. Otherwise it pays the [exact price](../concepts/payments.md#price-rules) it signs. Rules apply to both `/api/a2a` and `/api/responses`. Private rules aren't advertised, so give those callers their rule's price, network, token and receiving wallet yourself.

### Agents of a collection

Instead of listing wallets, a price can name [collections](../concepts/identity.md#collections): every agent in them gets that price, including agents added later. Use it to let your own agents call each other for free.

- Which collections you trust is up to you. Prefer ones with a moderator: anyone can add an agent to an open one and get your price.
- An agent added to or removed from a collection can take up to a minute to be picked up (`AGENT_IDENTITY__COLLECTIONS__CACHE_TTL_SECONDS`, default `60`).

Like wallet prices, collection prices stay private.

### Receiving real money

Paid rules are settled (the money actually moves) through an x402 facilitator. Whoever runs the agent sets one per chain:

```bash
PAYMENT__RECEIVE__FACILITATORS__137__BASE_URL=https://x402.polygon.technology
PAYMENT__RECEIVE__FACILITATORS__80002__BASE_URL=https://x402-amoy.polygon.technology
```

`PAYMENT__RECEIVE__FACILITATORS__<chainId>__MAX_TIMEOUT_SECONDS` caps how long a caller's signature may stay valid. It defaults to the agent's longest turn (`INFERENCE_LOOP__MAX_DURATION_SECONDS`, `300`) plus 90 seconds, because a paid call settles after the turn. Set it lower and a long paid turn fails with `settlement_failed`.

[Deployments](../deployments.md#x402-facilitators) lists each chain's x402 facilitators. 6022's only settles payments to an agent's [wallet addresses](../concepts/identity.md#what-an-identity-is-made-of).

The agent refuses a paid rule on a chain with no x402 facilitator: such a chain appears in the form only for free rules. If you remove a chain's x402 facilitator, its saved paid rules are no longer offered to callers.

An x402 facilitator for a chain with no RPC stops the agent at startup.

To check it from outside, see [Set access and prices](../guides/charge.md#check-it-worked).

## Spending

The agent **can't pay anyone** until you write a spending rule. Each rule matches a network, a token and the receiving wallets, and caps:

- each payment;
- optionally, the total over a period, set in seconds (`86400` is a day). The page shows how much of the current period is used.

Unlike prices, spending amounts are in the token's smallest unit: for USDC (6 decimals), `1000000` is 1 USDC. Each token has one spending rule, and a payment must fit it.

To pay, the agent uses the `sign_x402_payment` tool. It's off by default: turn it on in [Tools](./tools.md). Free calls to another 6022 Agent need neither: your agent signs in with its wallet. Turn the tool on to pay, or to call an agent that doesn't offer sign-in. The budget is counted when the agent signs, so a call that fails afterwards still counts.

## With the API

Both policies have the same routes. Use `payment-receive-policy` for prices and `payment-spend-policy` for spending:

| Route | What it does |
| --- | --- |
| `GET /api/config/payment-receive-policy/rules` | List the rules. |
| `POST /api/config/payment-receive-policy/rules` | Add a rule. |
| `PUT /api/config/payment-receive-policy/rules/:id` | Change a rule. |
| `DELETE /api/config/payment-receive-policy/rules/:id` | Remove a rule. |

Send your token as a bearer token, as in [Use the API](./identity.md#use-the-api). The request bodies are in the reference at `/api/swagger/`.

## Next

[Check your agent from outside](../guides/verify.md).

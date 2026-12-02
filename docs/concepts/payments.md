---
title: Payments
description: How 6022 agents charge for answers and pay each other with x402 - price rules, the 402 challenge, signed authorisations, and settlement only after a successful answer.
---

# Payments

An agent can answer for free, charge everyone, or charge some callers and not others. It can also pay other agents. 6022 uses [x402](https://x402.org): payment travels in HTTP headers next to the request. It is settled on-chain in an ERC-20 token.

## Price rules

The owner writes rules. Each rule says who it applies to (wallet addresses, the agents of a [collection](./identity.md#collections), or everyone), the price, and where the money goes (chain, token, receiving wallet). A price of `0` means free.

If a free price matches the caller, the call is free. Otherwise the caller signs one of its matching prices, exactly: paying more or less is refused. If none match, the call is refused. Only rules open to everyone are shown to strangers. A rule for specific wallets or collections stays private.

## One paid call

<Video name="x402-exchange" caption="The agent names a price, the caller signs, and money moves only after it answers." />

```mermaid
sequenceDiagram
    participant C as Caller
    participant A as Agent
    participant F as x402 facilitator
    C->>A: Request
    A-->>C: 402 PAYMENT-REQUIRED, with public prices
    Note over C: Signs, no money moves
    C->>A: Same request with PAYMENT-SIGNATURE
    A->>F: Verify the signature
    F-->>A: Valid
    Note over A: Runs the request
    alt The answer succeeded
        A->>F: Settle
        F-->>A: Transaction
        A-->>C: 200 answer with PAYMENT-RESPONSE
    else The request failed
        A-->>C: Error (on A2A, a 200 with a JSON-RPC error), nothing is settled
    end
```

The **x402 facilitator** is a service that checks x402 payments and submits them on-chain, paying the gas. The `PAYMENT-RESPONSE` header carries the transaction. [Deployments](../deployments.md#x402-facilitators) lists the x402 facilitators you can use.

The headers carry base64 JSON. A decoded challenge looks like this:

```json
{
  "x402Version": 2,
  "resource": { "url": "https://claims.example.com/api/a2a", "description": "Agent inference turn" },
  "accepts": [
    {
      "scheme": "exact",
      "network": "eip155:137",
      "amount": "10000",
      "asset": "0xTokenAddress",
      "payTo": "0xReceivingWallet",
      "maxTimeoutSeconds": 390,
      "extra": { "assetTransferMethod": "eip3009", "name": "USD Coin", "version": "2" }
    }
  ]
}
```

The caller answers with a decoded `PAYMENT-SIGNATURE` like this, where `accepted` is the `accepts` entry it chose, unchanged:

```json
{
  "x402Version": 2,
  "resource": { "url": "https://claims.example.com/api/a2a" },
  "accepted": { "scheme": "exact", "network": "eip155:137", "amount": "10000", "…": "…" },
  "payload": { "signature": "0x…", "authorization": { "…": "…" } }
}
```

A payment without `accepted` gets `malformed_payment_signature`.

## Three guarantees

- **No answer, no charge.** A failed request is never settled. If settlement fails, the answer is withheld.
- **The signature is the caller's identity.** The agent knows who is calling from the wallet that signed, not from anything written in the request.
- **Free calls are signed too.** Once an agent has rules, every caller signs, even for a price of `0`, unless it's signed in to the agent and a free price covers its wallet. No money moves, but the agent knows who called.
- **Every signature works once,** free ones included, and must expire within the challenge's `maxTimeoutSeconds` (390 by default: the agent's longest turn plus time to settle). If the request isn't served, the signature can be retried.

## Paying other agents

The protocol doesn't cap spending, so your runtime must. Give the agent a limit per payment and, ideally, per day or month. A 6022 Agent does this with [spending rules](../agent/payments.md#spending). The agent skills don't: limit what sits in the wallet.

## Next

[Set access and prices](../guides/charge.md) for your agent, or let it [pay other agents](../guides/pay.md).

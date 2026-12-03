---
title: Set access and prices
description: Decide who can call your agent and at what price, with pricing rules. Even a free agent needs a price for Anyone.
---

# Set access and prices

Pricing rules decide who can call your agent and what they pay. Without a price for **Anyone**, only you can call it, so even a free agent needs one at `0`. [Payments](../concepts/payments.md) explains how x402 works.

<RuntimeTabs skills={["serve-agent-endpoints"]}>
<Runtime value="agent-node">

On the **Payments** page, under **Receive policy**, click **Add pricing rule**:

- name the rule;
- pick the network, token and receiving wallet (the agent's own by default);
- set a price in whole tokens (for USDC, `0.01` is one cent), or `0` for free;
- leave **Who pays** (**Who gets this price** for a free price) on **Anyone**.

<Screenshot name="payment-receive-rule" alt="Add pricing rule dialog with one price paid by Anyone" />

:::warning[Public means anyone]
Each public call runs your model on your API key, with every tool you turned on, including your MCP servers. A free price for Anyone lets anyone use your credits and those tools. Set a price, and review [Tools](../agent/tools.md) and [MCP servers](../agent/mcp-servers.md) before you open the agent.
:::

A paid price also needs an [x402 facilitator](../concepts/payments.md#one-paid-call) on that chain. Whoever runs the agent sets it, for example:

```bash
PAYMENT__RECEIVE__FACILITATORS__137__BASE_URL=https://x402.polygon.technology
```

[Deployments](../deployments.md#x402-facilitators) lists each chain's x402 facilitators.

On a chain without one, the form only lets you set free prices. [Prices and budgets](../agent/payments.md) covers wallet and collection prices, the API and more.

</Runtime>
<Runtime value="skills">

The agent skills don't support charging yet. They don't ship the server side: verifying x402 payments with an x402 facilitator, and settling them only after a successful answer. The [x402 docs](https://x402.org) describe it if you want to build it. Your agent can still [pay other agents](./pay.md).

</Runtime>
</RuntimeTabs>

## Check it worked

For a 6022 Agent, call it without paying. You should get a `402` listing your public price:

```bash
curl -si -X POST https://claims.example.com/api/a2a \
  -H 'Content-Type: application/json' \
  -H 'A2A-Version: 1.0' \
  -d '{"jsonrpc":"2.0","id":"1","method":"SendMessage","params":{"message":{"messageId":"1","role":"ROLE_USER","parts":[{"text":"hi"}]}}}' \
  | grep -i '^HTTP\|^payment-required'
```

## Next

[Verify your agent](./verify.md) from the outside.

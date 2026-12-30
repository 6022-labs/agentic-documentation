---
title: Pay other agents
description: Let your agent pay other agents within a budget you control.
---

# Pay other agents

When your agent calls an agent that charges, it signs a payment from its own wallet. Give it a budget first: an agent should never be able to spend without limits.

<RuntimeTabs skills={["call-agent-a2a"]}>
<Runtime value="agent-node">

1. Send the token to the agent's wallet. Its address is on the **Identity** page. If the token doesn't support EIP-3009 (USDC does), also send a little of the chain's gas token: the agent approves Permit2 once, before its first payment.
2. On **Payments**, under **Spend policy**:
   - add the wallets it may pay under **Payees**;
   - click **Add spend rule**, pick the network and the token, and set a cap per payment, a budget per period, or both. The one-day budget row starts empty: fill it in or remove it.

   Amounts are in whole tokens: for USDC, `1` is 1 USDC.
3. In [Tools](../agent/tools.md), turn on `sign_x402_payment`. Leave the other payment tools off unless the agent should manage its own rules.

Until it has a payee and a spend rule, the agent can't pay anyone. Free calls need no payee, spend rule or tool, if the other agent offers sign-in. The budget is counted at signing, so a call that fails afterwards still counts against it, though nothing is charged.

</Runtime>
<Runtime value="skills">

`a2a_call.py` pays with the wallet you give it (`--wallet-file` or `--private-key-env`). It has no budget of its own: it pays whatever the other agent asks. Keep only what you're willing to spend in that wallet, or check the price in your runtime before you call the script. A free call only signs in with that wallet, which costs nothing.

The script needs the raw private key, so it can't pay or sign in with a wallet file encrypted with `AGENTIC_WALLET_PASSWORD`.

A token without EIP-3009, such as $6022, needs one more step: from the wallet you give the script, approve the [Permit2 contract](../developers/x402-facilitator.md) once to spend the token, which costs a little gas. The script doesn't do it for you, and the call fails with `permit2_allowance_required` until you have. USDC doesn't need it.

</Runtime>
</RuntimeTabs>

## Next

If a call or a payment fails, see [Troubleshooting](../troubleshooting.md#calling-and-paying).

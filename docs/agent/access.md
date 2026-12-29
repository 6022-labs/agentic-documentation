---
title: Access
description: Choose which wallets and API keys can see and configure a 6022 Agent, area by area.
---

# Access

The **Access** page lists who can see and configure your agent: in the console, through the API and over [MCP](./mcp-access.md).

Two wallets are always there, with full access: the **owner**, who holds the NFT, and the **agent's own wallet**. You can't edit or remove them. The owner changes only when the NFT is [transferred](./identity.md#transfer).

Who can talk to the agent is set separately, by your [prices](./payments.md). An API key never can: it only configures the agent.

<Screenshot name="access" alt="Access page listing the owner, the agent's wallet, another wallet and an API key" />

## Give access

The agent must be [minted](./identity.md) first.

1. On **Access**, click **Add**.
2. Choose **A wallet** for a person, and enter its address. Choose **An API key** for a script or an assistant.
3. Give it a name you will recognize.
4. To make it temporary, set **Expires after** to a number of days, counted from now. You can't change it later. Leave it empty for access that never expires.
5. Set its [permissions](#permissions), then click **Create**.

<Screenshot name="access-add" alt="Give access dialog with a wallet, an expiry and a permission for each area" />

A wallet can sign in to the console right away. It only sees the pages it can read, plus **Playground**. To chat there for free, it also needs a [free price](./payments.md).

An API key is shown **once**: copy it before you close the window. If you lose it, remove it and create a new one. Use it to [connect an assistant](./mcp-access.md) or to [call the API](#with-the-api).

## Permissions

Each area is **None**, **Read**, or **Read and write**.

| Area | Read | Read and write also allows |
| --- | --- | --- |
| **Identity** | See the identity, [soul and guidance](./identity.md#soul-and-guidance). | Mint, publish ENS, change the guidance. |
| **LLM** | See the provider and model. | Change, test or remove it. |
| **Tools** | See built-in tools and MCP connections. | Turn tools on or off, change connections. |
| **Memory** | Read **every** conversation, whoever held it. | Create, rename, continue and add messages to any of them. |
| **Payments** | See prices and budgets. | Change them. |
| **Access** | See this list. | Give, change or remove access. |

Stored secrets, such as your model's API key, are never displayed to anyone.

:::warning
Two permissions are close to full control. Give them only to people you trust as much as yourself:

- **Access, read and write**: they can give themselves everything else.
- **Tools, read and write**: they can let the agent [run commands](./tools.md#risky-groups) on its own machine.
:::

## Change or remove access

Use the pencil or the bin on its row. It applies at once: a removed wallet is signed out, and a removed key stops working.

Access that expires stops the same way, even in an open session. You can only remove it, then add the wallet again or create a new key.

A transfer doesn't clear the list. Remove the wallets and keys the new owner shouldn't inherit before you transfer.

## With the API

`$TOKEN` is an API key with **Read and write** on **Access**, or a [token](./identity.md#use-the-api) from your wallet.

```bash
curl -X POST https://claims.example.com/api/access/grants \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"kind":"api_key","name":"CI","permissions":{"llm":"read","tools":"write"},"expiresAt":"2027-06-30T23:59:59Z"}'
# → {"id":"…","apiKey":"ank_…", …}
```

For a wallet, send `"kind":"wallet"` and its `"address"`. `expiresAt` is optional. Open at least one area; the ones you leave out stay closed. A call without the right permission answers `403` with the code `permission_denied`.

## Next

[Manage your agent from an assistant](./mcp-access.md).

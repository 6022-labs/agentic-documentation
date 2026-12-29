---
title: MCP access
description: Manage a 6022 Agent from an assistant such as Claude Code, over MCP.
---

# MCP access

Manage your agent by asking an assistant such as Claude Code, in plain words: *"Show me the last conversations"* or *"Make calls free for this wallet"*. It can do most of what you do in the console, except talk to the agent.

To give your agent tools of its own, see [MCP servers](./mcp-servers.md) instead.

## Connect

Your agent must be minted first. To mint it from your assistant, see [below](#mint-from-your-assistant).

1. On the **Access** page, [create an API key](./access.md#give-access) with only the areas your assistant needs.
2. In a terminal, add your agent to Claude Code, with your agent's address and your key:

   ```bash
   claude mcp add --transport http my-agent https://claims.example.com/api/mcp \
     --header "Authorization: Bearer YOUR_API_KEY"
   ```

3. Start Claude Code and ask: *"What can I do on my agent?"* You should get the permissions of your key. A `401` means the key is wrong, expired or removed.

Other assistants work too, if they support MCP over streamable HTTP with a custom header.

### Mint from your assistant

Keys don't exist before the mint, so use a [token](./identity.md#use-the-api) from your wallet in place of the key. It can do everything your wallet can, so switch to a key after the mint.

The token lasts 30 minutes by default. When it expires, get a new one, run `claude mcp remove my-agent`, and add the agent again.

## What you can ask for

Each row needs that [permission](./access.md#permissions) on your key: **Read** to look, **Read and write** to change.

| Permission | Your assistant can |
| --- | --- |
| **Identity** | Save the draft, mint, publish ENS, check their status, and change the guidance. |
| **LLM** | Read, change or delete the model connection. |
| **Tools** | Turn built-in tools on or off, and add, change or remove MCP connections. |
| **Memory** | List, create, rename and read conversations, or add messages. |
| **Payments** | Change your prices and what the agent may spend. |
| **Access** | List, add, change or remove wallets and API keys. |

## Stay safe

:::warning
Your assistant's model sees everything you give it, including your model provider's key and any access key you ask it to create. Handle keys and passwords in the console instead.
:::

- **The key acts for you.** Don't share it, give it few permissions, and read each action before you approve it.
- **Minting can't be undone**, and the agent's wallet pays for it.

## Next

[Check your agent from outside](../guides/verify.md).

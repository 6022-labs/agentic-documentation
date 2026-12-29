---
title: MCP access
description: Manage a 6022 Agent from an assistant such as Claude Code, over MCP.
---

# MCP access

Manage your agent by asking an assistant such as Claude Code, in plain words: *"Show me the last conversations"* or *"Make calls free for this wallet"*. It can do most of what you do in the console, except talk to the agent.

To give your agent tools of its own, see [MCP servers](./mcp-servers.md) instead.

## Connect

1. [Get a token](./identity.md#use-the-api) with the wallet you use for the console. You need a terminal and a tool that can sign a message with that wallet.
2. In a terminal, add your agent to Claude Code, with your agent's address and your token:

   ```bash
   claude mcp add --transport http my-agent https://claims.example.com/api/mcp \
     --header "Authorization: Bearer YOUR_TOKEN"
   ```

3. Start Claude Code and ask: *"What is my agent's guidance?"* You should get the text from the **Identity** page. A `401` means the token is wrong or expired.

The token lasts 30 minutes by default. After that, get a new one, run `claude mcp remove my-agent`, and add the agent again.

Other assistants work too, if they support MCP over streamable HTTP with a custom header.

## What you can ask for

| Area | Your assistant can |
| --- | --- |
| **Identity** | Save the draft, mint, publish ENS, and check their status. |
| **Model** | Read, change or delete the model connection. |
| **Behavior** | Change the guidance, and turn built-in tools on or off. |
| **MCP servers** | Add, change or remove connections. |
| **Payments** | Change your prices and what the agent may spend. |
| **Conversations** | List, create, rename and read them, or add messages. |

## Stay safe

:::warning
Your assistant's model sees everything you give it, including API keys. Enter keys and passwords in the console instead.
:::

- **The token gives control of your agent.** Don't share it, and read each action before you approve it.
- **Minting can't be undone**, and the agent's wallet pays for it.

## Next

[Check your agent from outside](../guides/verify.md).

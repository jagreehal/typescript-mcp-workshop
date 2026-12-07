---
title: 'Exercise 1: Agents and MCP servers'
---

# Exercise 1: Agents and MCP servers

You'll connect a coding agent to a public MCP server, then to a server running
on your own machine from this repo, and see that the two are the same thing to
the agent. A bonus step signs in to a server that needs OAuth.

## Step 1: Open the repo

Follow one of the [set-up options](README.md#set-up). In a terminal:

```bash
pnpm install
pnpm doctor
```

## Step 2: Check your agent works

**GitHub Copilot in VS Code (or Codespaces).** Open the Chat view, switch the
mode to **Agent**, and send `Hello`. First time? Accept the Copilot terms.

**Claude Code.** In a terminal at the repo root, run `claude` and send
`Hello`. In Claude Code Desktop (a paid Claude plan), choose **Code**, pick
this folder (not a Codespace: Desktop works on local folders), and trust the
workspace.

## Step 3: Connect a public server

Both agents read servers from `.mcp.json` at the repo root. Replace its
contents with:

```json
{
  "mcpServers": {
    "mslearn": { "type": "http", "url": "https://learn.microsoft.com/api/mcp" }
  }
}
```

Or from the Claude Code CLI: `claude mcp add --scope project --transport http mslearn https://learn.microsoft.com/api/mcp`.

- **VS Code**: select **Start** above `mslearn` in `.mcp.json`.
- **Claude Code**: start a new session, and approve the project server when asked. `/mcp` lists what's connected. Desktop can't edit `.mcp.json` in its file pane, so use another editor; after an answer, **Loaded tools** shows which tools it called.

Ask:

```text
What tools do you have from the mslearn MCP server?
```

```text
What kinds of GPU are available for Azure Container Apps?
```

Watch for the tool call in the answer. When asked to approve it, allow it for
the session. Other public servers to try, all without sign-in:

| Server                                                              | URL                                   |
| ------------------------------------------------------------------- | ------------------------------------- |
| [DeepWiki](https://docs.devin.ai/work-with-devin/deepwiki-mcp)      | `https://mcp.deepwiki.com/mcp`        |
| [Microsoft Learn](https://learn.microsoft.com/training/support/mcp) | `https://learn.microsoft.com/api/mcp` |
| [data.gouv.fr](https://github.com/datagouv/datagouv-mcp)            | `https://mcp.data.gouv.fr/mcp`        |

> **Adding a server is a trust decision.** Its tool descriptions go straight
> into your agent's context, and its tools act with whatever access you give
> them. [Tool poisoning](../docs/security.md) starts here.

## Step 4: Connect a server running on your machine

A remote server and a local one look identical to the agent. Start module 01,
a calculator with four tools:

```bash
pnpm example:server:01
```

Add it to `.mcp.json` beside `mslearn`:

```json
"calculator": { "type": "http", "url": "http://localhost:8087/mcp" }
```

Restart or start it in your agent, then ask `What is 1234 divided by 0?`.

The agent calls `divide`, gets a result marked `isError` with a readable
message, and recovers by telling you. That is the difference between a tool
that _failed_ and a call that was _broken_, and it's the first thing
[module 01](../src/01-tools-only) proves. Open
[`src/01-tools-only/server.ts`](../src/01-tools-only/server.ts): the whole
server is about a hundred lines. You'll write one like it next.

Stop the server with Ctrl+C when you're done.

## What happened

```mermaid
flowchart LR
    subgraph Host ["Your agent (the host)"]
        M[Model]
        C1[MCP client]
        C2[MCP client]
    end
    C1 -->|HTTPS| L[mslearn server]
    C2 -->|localhost| K[calculator server]
    M <--> C1
    M <--> C2
```

The **host** is your agent. It runs one **client** per **server**, shows the
model each server's tools, and decides which calls need your approval. The
servers never talk to each other. [Module 05](../src/05-multi-server) shows
the model chaining two of them.

## Bonus: a server that needs sign-in

Many servers (GitHub's, for one) act on your behalf, so they need OAuth. The
[Hugging Face server](https://huggingface.co/mcp) is a quick one to try:

```json
"huggingface": { "type": "http", "url": "https://huggingface.co/mcp?login" }
```

- **VS Code**: **Start** it, allow the authentication, sign in and authorise in the browser, then return to VS Code.
- **Claude Code**: `/mcp`, select `huggingface`, **Authenticate**. Desktop: **Connectors** in the session sidebar, **Connect**.

Then ask `What recent research papers are there about MCP?`

Your agent did the client half of an OAuth 2.1 flow: discovered the
authorisation server from the MCP server's metadata, registered itself, and
sent you to sign in. [Module 09](../src/09-oauth-authentication) builds the
server half.

## Related reading

- [The specification](https://modelcontextprotocol.io/specification/2026-07-28)
- [MCP servers in VS Code](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)
- [MCP in Claude Code](https://code.claude.com/docs/en/mcp)

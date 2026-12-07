---
title: 'Exercise 2: Build a store server'
---

# Exercise 2: Build a store server

You'll build a small shop as an MCP server: a tool to list products and a tool
to buy them. Then you'll test it three ways: with `pnpm check:2`, with your
agent, and with the developer tools that skip the model entirely.

Your file is [`workshop/store-server.ts`](store-server.ts). It already runs:

```bash
pnpm store
```

It serves nothing yet. Leave that terminal open; restart it (Ctrl+C, `pnpm
store`) whenever you change the file. Once your agent is connected, reconnect
it too: **Restart** above the server in `.mcp.json` in VS Code, a new session
in Claude Code. The stock lives in memory, so a restart also refills it.

## Step 1: Read what's there

```ts
export function buildServer(): McpServer {
  const server = new McpServer(
    { name: 'my-store', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );
  // ...
  return server;
}
```

`buildServer` is a **factory**, and the HTTP layer calls it once per request.
On the 2026-07-28 revision there's no handshake and no session, so a server
instance has nothing to remember between requests. That's why your
`INVENTORY` lives outside the factory, at module level: it's the one thing
that must outlive a request. [Module 08](../src/08-stateless-core) shows what
that buys you: two instances behind a round-robin balancer.

## Step 2: Stock the shop

Pick a theme (bakery, bookshop, record store, plants) and add three to five
products, with prices **in pence**:

```ts
const INVENTORY = new Map<string, { pricePence: number; quantity: number }>([
  ['Croissant', { pricePence: 350, quantity: 40 }],
  ['Sourdough Loaf', { pricePence: 800, quantity: 12 }],
  ['Cinnamon Roll', { pricePence: 425, quantity: 20 }],
]);
```

Whole pence, because `0.1 + 0.2` is `0.30000000000000004` and nobody wants
to be charged that. Rename the server too: `{ name: 'bake-and-take', ... }`.

## Step 3: List the products

A tool is a name, a description, an input schema and a handler. The model
reads the description to decide _when_ to call it, and the schema to decide
_how_. Add this inside `buildServer`, and fill in the handler:

```ts
import { z } from 'zod';

server.registerTool(
  'list_products',
  {
    title: 'List products',
    description:
      'List every product in the store with its price in pence and how many are in stock.',
    inputSchema: z.object({}),
    outputSchema: z.object({
      products: z.array(
        z.object({
          name: z.string(),
          pricePence: z.number(),
          quantity: z.number(),
        }),
      ),
    }),
    annotations: { readOnlyHint: true },
  },
  () => {
    const products = [...INVENTORY].map(([name, product]) => ({
      name,
      ...product,
    }));
    // TODO: return { content: [...], structuredContent: { products } }
  },
);
```

Two audiences, one result. `content` is text for the model to read.
`structuredContent` is data for code: the check reads it, and in exercise 3
a chart will. Because you declared an `outputSchema`, the SDK refuses to send
`structuredContent` that doesn't match it.

`readOnlyHint` tells the host this tool changes nothing, so it may skip
asking you before calling it.

Restart the store and run the check:

```bash
pnpm check:2
```

The first check should pass. The other two need step 4.

## Step 4: Buy a product

```ts
server.registerTool(
  'buy_product',
  {
    title: 'Buy product',
    description:
      'Buy a quantity of one product, reducing its stock. Use the exact name from list_products.',
    inputSchema: z.object({
      // TODO: name, a string, and quantity, a whole number of at least 1.
      // Give each a .describe(): it's what the model reads.
    }),
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  ({ name, quantity }) => {
    // TODO:
    // 1. Unknown product?   return an error the model can act on
    // 2. Not enough stock?  same
    // 3. Otherwise take the stock off and say what it cost
  },
);
```

Don't trust the model to send sensible arguments. Two kinds of protection:

- **Put the rules in the schema.** `z.number().int().min(1)` means a quantity
  of 0 or 2.5 never reaches your handler. The SDK answers with a validation
  error that names the field, and the model can fix it and retry.
- **Return failures, don't throw them.** For an unknown product, return
  `{ isError: true, content: [{ type: 'text', text: "'Unicorn cupcake' is not sold here. Call list_products for the names." }] }`.
  The model reads that and recovers. Say what to do next, not only what went
  wrong.

Run `pnpm check:2` until all three checks pass. Stuck? Compare with
[the solution](solutions/exercise2/store-server.ts).

## Step 5: Use it from your agent

Add the store to `.mcp.json`, beside your exercise 1 servers:

```json
"store": { "type": "http", "url": "http://localhost:8101/mcp" }
```

Start it in VS Code, or start a new Claude Code session. Then:

```text
What's in the store?
```

Make sure the answer came from a **tool call**, not from the agent reading
`store-server.ts`. If it read the file, close the file and start a new chat.

```text
Buy 2 croissants
```

Then try to break it:

```text
Buy 3 unicorn cupcakes
```

```text
Buy 1000 croissants
```

Watch how the agent handles each error. A good message gets a sensible
recovery; a vague one gets a guess.

## Step 6: Test without a model

An agent decides what to call, so it's a poor debugger: when something's
wrong you can't tell whether it's your server or the model's judgment. These
tools call your server directly. Debug in this order: the server's terminal,
then one of these tools, then the agent.

**Inspector CLI.** Fast, scriptable, works the same in Codespaces:

```bash
npx @modelcontextprotocol/inspector --cli http://localhost:8101/mcp --transport http --method tools/list
npx @modelcontextprotocol/inspector --cli http://localhost:8101/mcp --transport http \
  --method tools/call --tool-name buy_product --tool-arg name=Croissant quantity=0
```

The second shows the validation error the model would get.

**Inspector UI.** `pnpm inspect`, open the printed link, and connect to
`http://localhost:8101/mcp` with the Streamable HTTP transport. The
**Tools** tab runs a tool from a form; the history shows the raw JSON-RPC.

**MCPJam.** A playground that chats with your tools using different models:

```bash
npx @mcpjam/inspector@latest
```

Open the printed link (in Codespaces, open forwarded port 6274 and paste the
link when asked), connect to `http://localhost:8101/mcp`, and open the
**Playground**. MCPJam and the Inspector both use port 6274, so run one at a
time.

> **Codespaces.** The Inspector and MCPJam connect from inside the container,
> so `localhost:8101` works and you don't need to make the port public. Keep
> it private: a public port lets anyone with the URL call your tools, and the
> server's `Host` check rejects other hostnames anyway.

## Take it further

- A `search_products` tool that filters by keyword or maximum price.
- A `restock_product` tool. Which [annotations](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#tool-annotations) should it carry?
- A resource, `store://products/{name}`, for one product. [Module 02](../src/02-resources) has templates and cache hints.
- Run your server over stdio instead, so the agent starts it as a subprocess. [Module 04](../src/04-stdio-filesystem) shows how, and why stdout becomes off limits.
- Write a test that doesn't need a port. [Module 16](../src/16-testing) uses an in-memory transport and `node:test`.

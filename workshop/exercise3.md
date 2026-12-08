---
title: 'Exercise 3: An MCP App and a confirmation'
---

# Exercise 3: An MCP App and a confirmation

Two additions to your store. A tool that returns a **chart rendered inside the
chat** (an MCP App), and a `buy_product` that **asks the user before it
spends anything** (multi round-trip input).

> **Agent support.** Both are recent. GitHub Copilot in VS Code and MCPJam
> render Apps and show confirmation forms. Terminal agents can't draw an App,
> so they show the tool's text instead, which is why the tool always returns
> text too. Check the [client matrix](https://modelcontextprotocol.io/clients).

> **Behind?** `cp workshop/solutions/exercise2/store-server.ts workshop/`

## Step 1: Draw the chart

An MCP App is two registrations joined by a URI:

1. a **resource** at a `ui://` URI whose body is an HTML page, and
2. a **tool** whose `_meta.ui.resourceUri` points at it.

When an App-capable host calls the tool, it fetches the page, renders it in a
sandboxed iframe, and hands it the tool's result.

Copy the page into place:

```bash
cp workshop/solutions/exercise3/inventory-chart.html workshop/
```

Open [it](solutions/exercise3/inventory-chart.html). No framework: it
says `ui/initialize` to the host over `postMessage`, waits for
`ui/notifications/tool-result`, and draws a bar per product from
`structuredContent.products`. Low stock is red.

In `store-server.ts`, declare the extension, then register the resource and
the tool:

```ts
import { readFile } from 'node:fs/promises';

const CHART_URI = 'ui://my-store/inventory-chart.html';
const APP_MIME_TYPE = 'text/html;profile=mcp-app';

// in buildServer: capabilities: { tools: {}, resources: {},
//   extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [APP_MIME_TYPE] } } }

server.registerResource(
  'inventory-chart',
  CHART_URI,
  { title: 'Inventory chart', mimeType: APP_MIME_TYPE },
  async () => ({
    contents: [
      {
        uri: CHART_URI,
        mimeType: APP_MIME_TYPE,
        text: await readFile(
          new URL('inventory-chart.html', import.meta.url),
          'utf8',
        ),
      },
    ],
  }),
);

server.registerTool(
  'show_inventory_chart',
  {
    title: 'Show inventory chart',
    description: 'Show stock levels as a bar chart.',
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true },
    _meta: { ui: { resourceUri: CHART_URI } },
  },
  () => {
    // TODO: the same products as list_products, as text AND structuredContent
  },
);
```

Restart the store, reconnect your agent, and ask `Show me the inventory
chart`. Buy something, and ask again.

Why a resource rather than HTML inside the result? Because the host can fetch
and review a declared template before anything renders, and cache it. A host
being handed fresh markup mid-conversation can do neither.
[Module 15](../src/15-mcp-apps) goes further: app-only tools the model never
sees, the CSP a host builds from what the server declares, and a tiny host
you can run in a browser.

## Step 2: Ask before buying

Right now the agent can spend your money without asking. Make the server ask.

On 2026-07-28 there's no stream for the server to ask down. The exchange is
inside out instead:

1. The agent calls `buy_product`. Your handler **returns** `input_required`, describing a form. That exchange is over.
2. The host shows the form to the user.
3. The agent calls `buy_product` **again**, with the answer attached. Your handler runs from the top, finds the answer, and buys or doesn't.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Agent
    participant S as Your server
    A->>S: tools/call buy_product
    S-->>A: input_required: confirm?
    A->>U: Buy 2 × Croissant for £7.00?
    U-->>A: yes
    A->>S: tools/call buy_product + inputResponses
    S-->>A: Bought 2 × Croissant
```

Because the handler runs twice, write it as "do I have the answer yet?":

```ts
import {
  acceptedContent,
  inputRequired,
  inputResponse,
} from '@modelcontextprotocol/server';

// the handler takes ctx as its second argument: ({ name, quantity }, ctx) => { ... }

// ...after the unknown-product and stock checks, which run again on round two,
// so they catch a purchase made while the user was deciding:
const total = gbp(product.pricePence * quantity);

if (inputResponse(ctx.mcpReq.inputResponses, 'confirm').kind === 'missing') {
  return inputRequired({
    inputRequests: {
      confirm: inputRequired.elicit({
        message: `Buy ${quantity} × ${name} for ${total}?`,
        requestedSchema: {
          type: 'object',
          properties: {
            confirm: { type: 'boolean', title: 'Confirm purchase' },
          },
          required: ['confirm'],
        },
      }),
    },
  });
}

// Decline, cancel, or an unticked box all mean no.
if (
  acceptedContent<{ confirm: boolean }>(ctx.mcpReq.inputResponses, 'confirm')
    ?.confirm !== true
) {
  return { content: [{ type: 'text', text: 'Purchase cancelled.' }] };
}

// ...take the stock off, as before
```

(`gbp` formats pence as pounds. If you don't have one, copy it from [the solution](solutions/exercise3/store-server.ts).)

Restart, reconnect, and buy something. Accept once, decline once. The server
terminal shows two requests per purchase.

```bash
pnpm check:3
```

The check plays the user: it declines and checks nothing was bought.

The question of _where the server keeps state between the two rounds_ has an
answer too: in the request itself, sealed so the client can't tamper with it.
[Module 10](../src/10-mrtr) carries an address across two rounds with
`requestState`, and proves the second round can land on a different server
instance.

## Take it further

- **Quantity adjustment.** Not enough stock? Ask for a smaller quantity instead of failing.
- **Delivery details.** Ask for an address with several fields in one form.
- **Checkout in steps.** Confirm, then gift wrap, then date. Carry earlier answers in `requestState`, as module 10 does, and seal it with `createRequestStateCodec`.
- **A restock button.** A `restock_product` tool with `_meta.ui.visibility: ['app']`, so only the chart can call it, never the model. [Exercise 5](exercise5.md) builds it.

## Related reading

- [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview)
- [Multi round-trip requests, SEP-2322](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Module 10](../src/10-mrtr) and [module 15](../src/15-mcp-apps)

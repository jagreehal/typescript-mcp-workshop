---
title: 'Exercise 5: A React View with mountly-mcp'
---

# Exercise 5: A React View with mountly-mcp

Optional, about 30 minutes. Your exercise 3 chart is hand-written DOM code
speaking `postMessage` by hand. That's fine for one bar chart. Once a View has
state, buttons and calls back to the server, you want a framework.

You'll rebuild the chart in React with [mountly-mcp](https://www.npmjs.com/package/mountly-mcp)
and give it a **+5** button per product. The button calls `restock_product`,
a tool only the View can call: the model never gets it.

> **Behind?** `cp workshop/solutions/exercise3/* workshop/`, then copy
> `workshop/solutions/exercise4/skills` into `workshop/` and add the two
> `loadSkills` lines from [exercise 4, step 5](exercise4.md#step-5-serve-the-skill-from-your-server).

## Step 1: Write the View

Create `workshop/inventory-chart.tsx`. mountly-mcp hands your component the
tool result and a client for calling the server:

```tsx
import { useState } from 'react';
import * as z from 'zod/mini';
import type { CallToolResult } from '@modelcontextprotocol/client';
import {
  createMcpView,
  useHostStyles,
  useMcpApp,
  useToolResult,
} from 'mountly-mcp/react';

const Product = z.object({
  name: z.string(),
  pricePence: z.number(),
  quantity: z.number(),
});

// Tool results come from outside the View, so parse them before drawing.
const StockResult = z.object({
  structuredContent: z.object({ products: z.array(Product) }),
});

const productsIn = (result: CallToolResult | undefined) =>
  StockResult.safeParse(result).data?.structuredContent.products ?? [];

function InventoryChart() {
  useHostStyles(); // the host's theme, fonts and colours
  const app = useMcpApp();
  const result = useToolResult<CallToolResult>();
  const [restocked, setRestocked] = useState<Array<z.infer<typeof Product>>>();
  const products = restocked ?? productsIn(result);

  async function restock(name: string) {
    const next = await app.callServerTool({
      name: 'restock_product',
      arguments: { name, quantity: 5 },
    });
    setRestocked(productsIn(next));
  }

  // TODO: a row per product: name, a bar, the quantity, and a +5 button
}

createMcpView(InventoryChart, { shadow: true, styles: '/* your CSS */' });
```

Fill in the rows. [The solution](solutions/exercise5/inventory-chart.tsx) has
them, with styles that fall back when the host sends no theme.

## Step 2: Build it

Create `workshop/vite.config.ts`:

```ts
import react from '@vitejs/plugin-react';
import { mountlyMcpViews } from 'mountly-mcp/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  plugins: [
    react(),
    mountlyMcpViews({
      apps: [
        {
          entry: 'inventory-chart.tsx',
          uri: 'ui://my-store/inventory-chart',
          name: 'inventory_chart',
          description: 'Stock levels as a bar chart, with restock buttons.',
          awaitToolResult: true,
        },
      ],
    }),
  ],
});
```

```bash
pnpm view:build
```

You get `workshop/dist/inventory_chart.html`: React, your component and the
MCP Apps bridge, inlined into one file a host can sandbox. The bridge is about
9 KB; React is most of the rest. `dist/mountly-mcp.manifest.json` lists every
View you built.

Check that it mounts in a real browser:

```bash
npx playwright install chromium   # once
pnpm view:verify
```

## Step 3: Register it

In `store-server.ts`, delete the `show_inventory_chart` tool and the
`inventory-chart` resource. `registerMcpApps` registers both from the
manifest, links each tool to the View, and declares the MCP Apps extension:

```ts
import { readMcpAppManifest } from 'mountly-mcp/artifact';
import { registerMcpApps } from 'mountly-mcp/server';

const CHART_URI = 'ui://my-store/inventory-chart';

const { artifacts } = await readMcpAppManifest(
  fileURLToPath(new URL('dist/mountly-mcp.manifest.json', import.meta.url)),
);

const Restock = z.object({
  name: z.string(),
  quantity: z.number().int().min(1).max(50),
});

// buildServer becomes async; serveHttp accepts that
export async function buildServer(): Promise<McpServer> {
  // ...list_products, buy_product and skills.attach as before...

  await registerMcpApps(server, {
    views: artifacts.map((artifact) => ({ artifact })),
    tools: [
      {
        name: 'show_inventory_chart',
        resourceUri: CHART_URI,
        config: {
          description: 'Show stock levels as a bar chart.',
          inputSchema: z.object({}),
        },
        handler: async () => {
          // TODO: text AND structuredContent: { products }, as in exercise 3
        },
      },
      {
        name: 'restock_product',
        resourceUri: CHART_URI,
        visibility: 'app', // the View can call it; the model can't
        config: {
          description: 'Add stock to one product.',
          inputSchema: Restock,
        },
        handler: async (args) => {
          const { name, quantity } = Restock.parse(args);
          // TODO: add the stock, then return the same shape as show_inventory_chart
        },
      },
    ],
  });

  return server;
}
```

Return the stock from `restock_product` in the same shape as the chart tool.
The View redraws from the result, with no second call.

## Step 4: Preview it without an agent

Add a default export to `store-server.ts`, so mountly-mcp's dev host can load
your server:

```ts
export default buildServer;
```

```bash
pnpm view:dev
```

Open the host URL it prints. It plays the part of a chat that renders Apps:
it calls `show_inventory_chart` on your server, renders the View in a
sandboxed iframe, and passes the View's tool calls back to your server. Click
**+5** and the bar grows. Edit `inventory-chart.tsx` and the host rebuilds.
**Protocol debug** at the bottom shows every message.

## Step 5: Try it in your agent

Restart the store, reconnect your agent, and ask `Show me the inventory
chart`. Click **+5** on a red bar and watch it grow.

Then ask the agent to restock something. A host that renders Apps keeps
`restock_product` away from the model. On 2026-07-28 your server also checks
each call: a client that doesn't render MCP Apps gets an error instead of a
restock.

```bash
pnpm check:5
```

The check builds your View, reads it back through MCP, and calls
`restock_product` twice: once as an agent with no UI, which must be refused,
and once as a host that renders Apps, which must add five.

## Take it further

- **Another framework.** `npx mountly-mcp create my-view --framework vue`
  scaffolds a Vue View (also `svelte` and `vanilla`).
- **Buy from the chart.** Add a **Buy** button that calls `buy_product`. The
  confirmation from exercise 3 still runs, because the server asks, not the
  View.
- **Tell the model.** After a restock, call `app.updateModelContext(...)` so
  the agent knows what changed without you saying it.

## Related reading

- [mountly-mcp on npm](https://www.npmjs.com/package/mountly-mcp)
- [MCP Apps](https://apps.extensions.modelcontextprotocol.io)
- [Module 15](../src/15-mcp-apps): the same protocol with no library

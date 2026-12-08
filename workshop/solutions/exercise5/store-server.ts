import { fileURLToPath } from 'node:url';
import { readMcpAppManifest } from 'mountly-mcp/artifact';
import { registerMcpApps } from 'mountly-mcp/server';
import { z } from 'zod';
import { isEntrypoint } from '#shared/entrypoint';
import { banner, serveHttp } from '#shared/serve';
import {
  buildShop,
  INVENTORY,
  listProducts,
  PORT,
} from '../exercise3/store-server';
import { skills } from '../exercise4/store-server';
import type { McpServer } from '@modelcontextprotocol/server';

/** Exercise 5 solution: the exercise 4 store, with the chart as a React View that can restock. */
export { PORT };

const CHART_URI = 'ui://leaf-and-pot/inventory-chart';

// `pnpm solution:5` builds the View first. The manifest lists each built View and its HTML.
const { artifacts } = await readMcpAppManifest(
  fileURLToPath(new URL('dist/mountly-mcp.manifest.json', import.meta.url)),
);

const Restock = z.object({
  name: z.string().describe('Exact product name, as list_products returns it'),
  quantity: z.number().int().min(1).max(50).describe('How many to add'),
});

/** What both tools return: text for the model, structuredContent for the View. */
type StockReport = {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent: { products: ReturnType<typeof listProducts> };
};

function stockReport(): StockReport {
  const products = listProducts();
  const lines = products.map((p) => `${p.name}: ${p.quantity}`);

  return {
    content: [{ type: 'text', text: lines.join('\n') }],
    structuredContent: { products },
  };
}

export async function buildServer(): Promise<McpServer> {
  const server = buildShop();

  skills.attach(server);

  // registerMcpApps adds the ui:// resource, links each tool to it, and declares the extension.
  await registerMcpApps(server, {
    views: artifacts.map((artifact) => ({ artifact })),
    tools: [
      {
        name: 'show_inventory_chart',
        resourceUri: CHART_URI,
        config: {
          title: 'Show inventory chart',
          description:
            'Show stock levels as a bar chart. Hosts without MCP Apps get the same data as text.',
          inputSchema: z.object({}),
          annotations: { readOnlyHint: true },
        },
        handler: () => Promise.resolve(stockReport()),
      },
      {
        // App-only: the model never calls it. The View's restock button does.
        name: 'restock_product',
        resourceUri: CHART_URI,
        visibility: 'app',
        config: {
          title: 'Restock product',
          description: 'Add stock to one product.',
          inputSchema: Restock,
        },
        handler: (args) => {
          const { name, quantity } = Restock.parse(args);
          const product = INVENTORY.get(name);

          if (!product) {
            return Promise.resolve({
              isError: true,
              content: [{ type: 'text', text: `'${name}' is not sold here.` }],
            });
          }

          product.quantity += quantity;

          return Promise.resolve(stockReport());
        },
      },
    ],
  });

  return server;
}

// `pnpm view:dev` loads the server from its default export.
export default buildServer;

if (isEntrypoint(import.meta.url)) {
  await serveHttp(buildServer, PORT);
  banner('🪴 Leaf & Pot store (exercise 5 solution)', PORT, [
    'tools     list_products, buy_product, show_inventory_chart (React View)',
    'app-only  restock_product, called by the View',
    `resource  ${CHART_URI}`,
  ]);
}

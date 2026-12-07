import { readFile } from 'node:fs/promises';
import {
  acceptedContent,
  inputRequired,
  inputResponse,
  McpServer,
} from '@modelcontextprotocol/server';
import { z } from 'zod';
import { isEntrypoint } from '#shared/entrypoint';
import { banner, serveHttp } from '#shared/serve';

/** Exercise 3 solution: exercise 2, plus an inventory chart (MCP App) and a confirmation before every purchase. */
export const PORT = 8101;

/** The App's HTML lives at a ui:// resource; the tool points at it by URI. */
const CHART_URI = 'ui://leaf-and-pot/inventory-chart.html';
const APP_MIME_TYPE = 'text/html;profile=mcp-app';
const CHART_HTML = new URL('inventory-chart.html', import.meta.url);

export const INVENTORY = new Map([
  ['Monstera', { pricePence: 2400, quantity: 6 }],
  ['Snake Plant', { pricePence: 1500, quantity: 10 }],
  ['Pothos', { pricePence: 900, quantity: 18 }],
  ['Terracotta Pot', { pricePence: 650, quantity: 25 }],
]);

const gbp = (pence: number): string => `£${(pence / 100).toFixed(2)}`;

const text = (value: string) => ({
  content: [{ type: 'text' as const, text: value }],
});

// A failure the model can act on is a result with isError, not a thrown error.
const failure = (value: string) => ({ isError: true, ...text(value) });

/** The shop on its own: list_products, and buy_product, which asks first. Exercise 5 builds on it. */
export function buildShop(): McpServer {
  const server = new McpServer(
    { name: 'leaf-and-pot', version: '1.0.0' },
    {
      capabilities: {
        tools: {},
        resources: {},
        extensions: {
          'io.modelcontextprotocol/ui': { mimeTypes: [APP_MIME_TYPE] },
        },
      },
    },
  );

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
      const products = listProducts();

      const lines = products.map(
        (p) => `${p.name}: ${gbp(p.pricePence)}, ${p.quantity} in stock`,
      );

      return { ...text(lines.join('\n')), structuredContent: { products } };
    },
  );

  server.registerTool(
    'buy_product',
    {
      title: 'Buy product',
      description:
        'Buy a quantity of one product, after the user confirms. Use the exact name from list_products.',
      inputSchema: z.object({
        name: z
          .string()
          .describe('Exact product name, as list_products returns it'),
        quantity: z
          .number()
          .int()
          .min(1)
          .describe('How many to buy, at least 1'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    ({ name, quantity }, ctx) => {
      const product = INVENTORY.get(name);

      if (!product) {
        return failure(
          `'${name}' is not sold here. Call list_products for the names.`,
        );
      }

      if (product.quantity < quantity) {
        return failure(`Only ${product.quantity} of '${name}' in stock.`);
      }

      const total = gbp(product.pricePence * quantity);

      // Round 1: no answer yet, so return a form for the user instead of a result.
      // The client calls again with the answer attached, and this handler runs from the top,
      // so the stock checks above see any purchase made while the user was deciding.
      if (
        inputResponse(ctx.mcpReq.inputResponses, 'confirm').kind === 'missing'
      ) {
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

      // Round 2: decline, cancel, or an unticked box all mean no.
      if (
        acceptedContent<{ confirm: boolean }>(
          ctx.mcpReq.inputResponses,
          'confirm',
        )?.confirm !== true
      ) {
        return text('Purchase cancelled.');
      }

      product.quantity -= quantity;

      return text(
        `Bought ${quantity} × ${name} for ${total}. ${product.quantity} left.`,
      );
    },
  );

  return server;
}

export function buildServer(): McpServer {
  const server = buildShop();

  server.registerTool(
    'show_inventory_chart',
    {
      title: 'Show inventory chart',
      description:
        'Show stock levels as a bar chart. Hosts without MCP Apps get the same data as text.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: CHART_URI } },
    },
    () => {
      const products = listProducts();
      const lines = products.map((p) => `${p.name}: ${p.quantity}`);

      // Text for the model and for hosts with no UI; structuredContent for the chart.
      return { ...text(lines.join('\n')), structuredContent: { products } };
    },
  );

  server.registerResource(
    'inventory-chart',
    CHART_URI,
    { title: 'Inventory chart', mimeType: APP_MIME_TYPE },
    async () => ({
      contents: [
        {
          uri: CHART_URI,
          mimeType: APP_MIME_TYPE,
          text: await readFile(CHART_HTML, 'utf8'),
        },
      ],
    }),
  );

  return server;
}

export function listProducts(): Array<{
  name: string;
  pricePence: number;
  quantity: number;
}> {
  return [...INVENTORY].map(([name, product]) => ({ name, ...product }));
}

if (isEntrypoint(import.meta.url)) {
  await serveHttp(buildServer, PORT);
  banner('🪴 Leaf & Pot store (exercise 3 solution)', PORT, [
    'tools     list_products, buy_product (asks first), show_inventory_chart (MCP App)',
    `resource  ${CHART_URI}`,
  ]);
}

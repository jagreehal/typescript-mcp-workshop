import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { isEntrypoint } from '#shared/entrypoint';
import { banner, serveHttp } from '#shared/serve';

/** Exercise 2 solution: a store with two tools. Prices are pence, so totals never pick up float error. */
export const PORT = 8101;

const INVENTORY = new Map([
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

export function buildServer(): McpServer {
  const server = new McpServer(
    { name: 'leaf-and-pot', version: '1.0.0' },
    { capabilities: { tools: {} } },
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
      const products = [...INVENTORY].map(([name, product]) => ({
        name,
        ...product,
      }));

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
        'Buy a quantity of one product, reducing its stock. Use the exact name from list_products.',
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
    ({ name, quantity }) => {
      const product = INVENTORY.get(name);

      if (!product) {
        return failure(
          `'${name}' is not sold here. Call list_products for the names.`,
        );
      }

      if (product.quantity < quantity) {
        return failure(`Only ${product.quantity} of '${name}' in stock.`);
      }

      product.quantity -= quantity;

      return text(
        `Bought ${quantity} × ${name} for ${gbp(product.pricePence * quantity)}. ${product.quantity} left.`,
      );
    },
  );

  return server;
}

if (isEntrypoint(import.meta.url)) {
  await serveHttp(buildServer, PORT);
  banner('🪴 Leaf & Pot store (exercise 2 solution)', PORT, [
    'tools     list_products, buy_product',
  ]);
}

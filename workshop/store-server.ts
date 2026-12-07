import { McpServer } from '@modelcontextprotocol/server';
import { isEntrypoint } from '#shared/entrypoint';
import { banner, serveHttp } from '#shared/serve';

/**
 * Your store. Exercise 2 walks you through filling this in.
 *
 *   pnpm store       run it at http://localhost:8101/mcp
 *   pnpm check:2     check it against the exercise 2 contract
 */
export const PORT = 8101;

// Step 2: your products. Prices in pence, so a total never comes out as 10.499999.
// Example: ['Croissant', { pricePence: 350, quantity: 40 }],
const INVENTORY = new Map<string, { pricePence: number; quantity: number }>([]);

export function buildServer(): McpServer {
  // Step 2: name your store.
  const server = new McpServer(
    { name: 'my-store', version: '1.0.0' },
    { capabilities: { tools: {} } },
  );

  // Step 3: server.registerTool('list_products', ...)
  // Step 4: server.registerTool('buy_product', ...)

  return server;
}

if (isEntrypoint(import.meta.url)) {
  await serveHttp(buildServer, PORT);
  banner('🛒 Your store', PORT, [`products  ${INVENTORY.size}`]);
}

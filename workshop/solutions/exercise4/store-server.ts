import { fileURLToPath } from 'node:url';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';
import { isEntrypoint } from '#shared/entrypoint';
import { banner, serveHttp } from '#shared/serve';
import { buildServer as buildStore, PORT } from '../exercise3/store-server';
import type { McpServer } from '@modelcontextprotocol/server';

/** Exercise 4 solution: the exercise 3 store, also serving its skills over MCP (SEP-2640). */
export { PORT };

// Read once at start-up. Each skill is a folder with a SKILL.md; files are served as skill:// resources.
export const skills = await loadSkills(
  fileURLToPath(new URL('skills', import.meta.url)),
);

export function buildServer(): McpServer {
  const server = buildStore();

  skills.attach(server);

  return server;
}

if (isEntrypoint(import.meta.url)) {
  await serveHttp(buildServer, PORT);
  banner('🪴 Leaf & Pot store (exercise 4 solution)', PORT, [
    'tools     list_products, buy_product, show_inventory_chart',
    `skills    ${skills.entries.map((entry) => entry.frontmatter.name).join(', ')}`,
  ]);
}

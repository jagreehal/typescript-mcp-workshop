/**
 * The workshop's store server, checked from the outside.
 *
 * With no environment it proves the four solutions. Point STORE at your own
 * server to check your work: `pnpm check:2` runs the exercise 2 checks
 * against workshop/store-server.ts, `pnpm check:3` adds exercise 3, and so on.
 * Product names are yours, so every check reads them from list_products.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { story } from 'executable-stories-vitest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { serveHttp } from '../src/shared/serve';
import type { McpHttpServer } from '../src/shared/serve';
import type { McpServerFactory } from '@modelcontextprotocol/server';

/** The contract exercise 2 asks for: list_products returns this as structuredContent. */
const Listing = z.object({
  products: z.array(
    z.object({
      name: z.string(),
      pricePence: z.number().int(),
      quantity: z.number().int(),
    }),
  ),
});

type Product = z.infer<typeof Listing>['products'][number];

const AppMeta = z.object({ ui: z.object({ resourceUri: z.string() }) });

const StoreModule = z.object({
  buildServer: z.custom<McpServerFactory>(
    (value) => value !== undefined,
    'export buildServer()',
  ),
});

const ToolOutcome = z.object({ isError: z.boolean().optional() });

/** `view` is the Vite config of a React View to build before the server loads (exercise 5). */
type Target = {
  label: string;
  path: string;
  upTo: number;
  port: number;
  view?: string;
};

const APP_MIME_TYPE = 'text/html;profile=mcp-app';

const run = promisify(execFile);

const mine = process.env.STORE;

const TARGETS: Array<Target> =
  mine !== undefined && mine !== ''
    ? [
        {
          label: 'your server',
          path: `../${mine}`,
          upTo: Number(process.env.EXERCISE ?? 4),
          port: 8401,
          view:
            Number(process.env.EXERCISE ?? 4) >= 5
              ? 'workshop/vite.config.ts'
              : undefined,
        },
      ]
    : [
        {
          label: 'exercise 2 solution',
          path: './solutions/exercise2/store-server.ts',
          upTo: 2,
          port: 8402,
        },
        {
          label: 'exercise 3 solution',
          path: './solutions/exercise3/store-server.ts',
          upTo: 3,
          port: 8403,
        },
        {
          label: 'exercise 4 solution',
          path: './solutions/exercise4/store-server.ts',
          upTo: 4,
          port: 8404,
        },
        {
          label: 'exercise 5 solution',
          path: './solutions/exercise5/store-server.ts',
          upTo: 5,
          port: 8405,
          view: 'workshop/solutions/exercise5/vite.config.ts',
        },
      ];

/** What the fake user answers when the server asks for confirmation. */
let answer: 'accept' | 'decline' = 'accept';

const prompts: Array<string> = [];

/** A checking agent. With `rendersApps`, it declares the MCP Apps extension, as a host with UI does. */
async function agent(
  port: number,
  era: { pin: '2026-07-28' },
  rendersApps = false,
): Promise<Client> {
  const client = new Client(
    { name: 'workshop-check', version: '1.0.0' },
    {
      versionNegotiation: { mode: era },
      capabilities: {
        elicitation: { form: {} },
        ...(rendersApps && {
          extensions: {
            'io.modelcontextprotocol/ui': { mimeTypes: [APP_MIME_TYPE] },
          },
        }),
      },
    },
  );

  client.setRequestHandler('elicitation/create', (request) => {
    prompts.push(request.params.message);

    return answer === 'accept'
      ? { action: 'accept', content: { confirm: true } }
      : { action: 'decline' };
  });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)),
  );

  return client;
}

async function products(client: Client): Promise<Array<Product>> {
  const result = await client.callTool({
    name: 'list_products',
    arguments: {},
  });

  return Listing.parse(result.structuredContent).products;
}

async function stockOf(
  client: Client,
  name: string,
): Promise<number | undefined> {
  return (await products(client)).find((product) => product.name === name)
    ?.quantity;
}

async function inStock(client: Client): Promise<Product> {
  const product = (await products(client)).find(
    (candidate) => candidate.quantity > 0,
  );

  if (!product) {
    throw new Error(
      'Nothing in stock: restart the server to reset the inventory.',
    );
  }

  return product;
}

const isError = (result: z.infer<typeof ToolOutcome>): boolean =>
  result.isError === true;

describe.each(TARGETS)('$label', ({ path, upTo, port, view }) => {
  let server: McpHttpServer;
  let client: Client;

  beforeAll(async () => {
    // The server reads the built View's manifest as it loads, so build first.
    // vitest sets NODE_ENV=test, which would compile React's dev JSX; build as `pnpm view:build` does.
    if (view !== undefined) {
      await run('pnpm', ['exec', 'mountly-mcp', 'build', '-c', view], {
        env: { ...process.env, NODE_ENV: 'production' },
      });
    }

    // Fails with the missing export named if the file has no buildServer().
    const { buildServer } = StoreModule.parse(await import(path));

    server = await serveHttp(buildServer, port);
    client = await agent(port, { pin: '2026-07-28' });
  });
  afterAll(async () => {
    await client.close();
    await server.close();
  });

  describe('exercise 2', () => {
    it('lists products as data, with whole-pence prices', async ({ task }) => {
      story.init(task);
      story.given('a store server');
      story.when('list_products is called');
      const listed = await products(client);

      story.then('structuredContent.products has at least three products');
      expect(listed.length).toBeGreaterThanOrEqual(3);

      story.and('every price and quantity is a whole number');

      for (const product of listed) {
        expect(
          Number.isInteger(product.pricePence) &&
            Number.isInteger(product.quantity),
        ).toBe(true);
      }

      story.table({
        label: 'Inventory',
        columns: ['Product', 'Price (p)', 'Stock'],
        rows: listed.map((p) => [
          p.name,
          String(p.pricePence),
          String(p.quantity),
        ]),
      });
    });

    it('takes stock off when something is bought', async ({ task }) => {
      story.init(task);
      answer = 'accept';
      const product = await inStock(client);

      story.given(`${product.name}, ${product.quantity} in stock`);
      story.when('the agent buys one');

      const result = await client.callTool({
        name: 'buy_product',
        arguments: { name: product.name, quantity: 1 },
      });

      story.then('the call succeeds and the stock drops by one');
      expect(isError(result)).toBe(false);
      expect(await stockOf(client, product.name)).toBe(product.quantity - 1);
    });

    it('refuses bad purchases with an error the model can read', async ({
      task,
    }) => {
      story.init(task);
      const product = await inStock(client);

      story.given(
        'a product, a name that is not sold, and more than the stock',
      );

      const results = await Promise.all([
        client.callTool({
          name: 'buy_product',
          arguments: { name: product.name, quantity: 0 },
        }),
        client.callTool({
          name: 'buy_product',
          arguments: { name: 'Unicorn cupcake', quantity: 1 },
        }),
        client.callTool({
          name: 'buy_product',
          arguments: { name: product.name, quantity: product.quantity + 1 },
        }),
      ]);

      story.then('each comes back as isError, not a crash');
      expect(results.map((result) => isError(result))).toEqual([
        true,
        true,
        true,
      ]);

      story.and('the stock is untouched');
      expect(await stockOf(client, product.name)).toBe(product.quantity);
    });
  });

  describe.runIf(upTo >= 3)('exercise 3', () => {
    it('asks before it spends, and a "no" buys nothing', async ({ task }) => {
      story.init(task);
      const product = await inStock(client);
      const before = prompts.length;

      story.given('a user who will decline');
      answer = 'decline';
      story.when(`the agent tries to buy one ${product.name}`);
      await client.callTool({
        name: 'buy_product',
        arguments: { name: product.name, quantity: 1 },
      });

      story.then('the server asked the user');
      expect(prompts.length).toBe(before + 1);

      story.and('nothing was bought');
      expect(await stockOf(client, product.name)).toBe(product.quantity);
      story.note(`The question: ${prompts.at(-1)}`);
    });

    it('ships a chart as an MCP App, with text for hosts that have no UI', async ({
      task,
    }) => {
      story.init(task);
      const { tools } = await client.listTools();
      const chart = tools.find((tool) => tool.name === 'show_inventory_chart');
      const uri = AppMeta.safeParse(chart?._meta).data?.ui.resourceUri;

      story.given('a show_inventory_chart tool');
      story.then('it names a ui:// resource');
      expect(uri).toMatch(/^ui:\/\//);

      story.and('that resource is HTML marked as an MCP App');
      const page = await client.readResource({ uri: uri ?? '' });

      expect(page.contents[0]?.mimeType).toBe(APP_MIME_TYPE);

      story.and('the tool still returns text and data');

      const result = await client.callTool({
        name: 'show_inventory_chart',
        arguments: {},
      });

      expect(result.content.length).toBeGreaterThan(0);
      expect(result.structuredContent).toHaveProperty('products');
    });
  });

  describe.runIf(upTo >= 4)('exercise 4', () => {
    it('serves its skill to anyone who connects', async ({ task }) => {
      story.init(task);
      const skills = new SkillsClient(client);

      story.given('a server with a skills folder attached');
      story.when('a host lists its skills');
      const { skills: entries } = await skills.list();

      story.then('there is at least one, and its SKILL.md has instructions');
      expect(entries.length).toBeGreaterThan(0);
      const [first] = entries;

      if (!first) {
        throw new Error('no skills listed');
      }

      const file = await skills.read(first);

      expect(file.verified).toBe(true);

      story.and(
        'its name matches its folder, as the Agent Skills spec requires',
      );
      expect(first.uri).toContain(`/${first.frontmatter.name}/SKILL.md`);
      expect(file.body?.trim().length).toBeGreaterThan(0);

      story.table({
        label: 'Skills served',
        columns: ['Skill', 'Description'],
        rows: entries.map((entry) => [
          entry.frontmatter.name,
          entry.frontmatter.description,
        ]),
      });
    });
  });

  describe.runIf(upTo >= 5)('exercise 5', () => {
    it('serves the chart as a built View', async ({ task }) => {
      story.init(task);
      const { tools } = await client.listTools();
      const chart = tools.find((tool) => tool.name === 'show_inventory_chart');
      const uri = AppMeta.safeParse(chart?._meta).data?.ui.resourceUri ?? '';

      story.given('the chart tool, registered through registerMcpApps');
      story.when('a host reads the View it links to');
      const page = await client.readResource({ uri });
      const html = JSON.stringify(page.contents[0]);

      story.then('the page is the mountly build, bridge included');
      expect(html).toContain('mountly-mcp-root');
      story.note(`${uri}: ${Math.round(html.length / 1024)} KB`);
    });

    it('lets the View restock, and keeps restocking away from the model', async ({
      task,
    }) => {
      story.init(task);
      const product = await inStock(client);

      const call = {
        name: 'restock_product',
        arguments: { name: product.name, quantity: 5 },
      };

      story.given('an app-only restock_product tool');
      story.when('an agent with no UI calls it');
      const refused = ToolOutcome.parse(await client.callTool(call));

      story.then('the call is refused');
      expect(isError(refused)).toBe(true);

      story.when('a host that renders MCP Apps calls it, as the View does');
      const host = await agent(port, { pin: '2026-07-28' }, true);

      try {
        const restocked = ToolOutcome.parse(await host.callTool(call));

        story.then('the stock goes up by five');
        expect(isError(restocked)).toBe(false);
        expect(await stockOf(client, product.name)).toBe(product.quantity + 5);
      } finally {
        await host.close();
      }
    });
  });
});

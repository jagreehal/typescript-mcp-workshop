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

type Product = z.infer<typeof Product>;

// Tool results come from outside the View, so parse them before drawing.
const StockResult = z.object({
  structuredContent: z.object({ products: z.array(Product) }),
});

const LOW_STOCK = 5;

const productsIn = (result: CallToolResult | undefined): Array<Product> =>
  StockResult.safeParse(result).data?.structuredContent.products ?? [];

function InventoryChart(): React.JSX.Element {
  useHostStyles();
  const app = useMcpApp();
  const result = useToolResult<CallToolResult>();
  // After a restock the View shows the newer stock it got back, not the original result.
  const [restocked, setRestocked] = useState<Array<Product>>();
  const [busy, setBusy] = useState<string>();
  const products = restocked ?? productsIn(result);
  const peak = Math.max(1, ...products.map((product) => product.quantity));

  async function restock(name: string): Promise<void> {
    setBusy(name);

    try {
      const next = await app.callServerTool({
        name: 'restock_product',
        arguments: { name, quantity: 5 },
      });

      setRestocked(productsIn(next));
    } finally {
      setBusy(undefined);
    }
  }

  if (products.length === 0) {
    return <p>Waiting for the tool result…</p>;
  }

  return (
    <section>
      <h1>Stock levels</h1>
      <ul className="chart">
        {products.map((product) => (
          <li key={product.name} className="row">
            <span>{product.name}</span>
            <span
              className={product.quantity <= LOW_STOCK ? 'bar low' : 'bar'}
              style={{
                width: `${Math.round((product.quantity / peak) * 100)}%`,
              }}
            />
            <span className="value">{product.quantity}</span>
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => void restock(product.name)}
              aria-label={`Restock ${product.name}`}
            >
              +5
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Host theme variables, with fallbacks: the View can render before the theme arrives.
const styles = `
  :host, body {
    font: 14px/1.5 var(--font-family-base, system-ui, sans-serif);
    color: var(--color-text-primary, #111);
    background: var(--color-background-primary, #fff);
  }
  section { padding: 16px; }
  h1 { font-size: 15px; font-weight: 600; margin: 0 0 12px; }
  .chart { list-style: none; margin: 0; padding: 0; }
  .row {
    display: grid;
    grid-template-columns: 7rem minmax(4rem, 1fr) 2rem auto;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }
  .bar { height: 14px; border-radius: 3px; background: var(--color-accent-primary, #16a34a); }
  .low { background: #dc2626; }
  .value { text-align: right; font-variant-numeric: tabular-nums; }
`;

createMcpView(InventoryChart, { shadow: true, styles });

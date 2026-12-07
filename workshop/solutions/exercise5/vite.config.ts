import react from '@vitejs/plugin-react';
import { mountlyMcpViews } from 'mountly-mcp/vite';
import { defineConfig } from 'vite';

// Builds inventory-chart.tsx into one self-contained HTML file, plus a manifest the server reads.
export default defineConfig({
  root: import.meta.dirname,
  plugins: [
    react(),
    mountlyMcpViews({
      apps: [
        {
          entry: 'inventory-chart.tsx',
          uri: 'ui://leaf-and-pot/inventory-chart',
          name: 'inventory_chart',
          description: 'Stock levels as a bar chart, with restock buttons.',
          awaitToolResult: true,
        },
      ],
    }),
  ],
});

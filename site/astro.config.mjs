import starlight from '@astrojs/starlight';
import { readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkOndine from './src/remark-ondine.mjs';
import remarkReadme from './src/remark-readme.mjs';

// One sidebar entry per folder or file, in order, labelled from its frontmatter
// title, so adding src/NN-name/README.md or docs/name.md adds a page and a link.
const MODULES = readdirSync(new URL('../src', import.meta.url))
  .filter((name) => /^\d\d-/.test(name))
  .toSorted();

const REFERENCE = readdirSync(new URL('../docs', import.meta.url))
  .filter((name) => name.endsWith('.md') && name !== 'README.md')
  .toSorted()
  .map((name) => `reference/${name.slice(0, -3)}`);

const EXERCISES = readdirSync(new URL('../workshop', import.meta.url))
  .filter((name) => /^exercise\d+\.md$/.test(name))
  .toSorted()
  .map((name) => `workshop/${name.slice(0, -3)}`);

const REPO = 'https://github.com/jagreehal/typescript-mcp-workshop';

export default defineConfig({
  // The Pages workflow passes both from actions/configure-pages, so a fork
  // deploys to its own URL without editing this file.
  site: process.env.SITE ?? 'https://jagreehal.github.io',
  base: process.env.BASE ?? '/typescript-mcp-workshop',
  trailingSlash: 'always',
  markdown: {
    processor: unified({ remarkPlugins: [remarkReadme, remarkOndine] }),
  },
  integrations: [
    starlight({
      title: 'TypeScript MCP Workshop',
      description:
        'The MCP specification 2026-07-28, one runnable module at a time.',
      social: [{ icon: 'github', label: 'GitHub', href: REPO }],
      customCss: ['./src/site.css'],
      components: { Head: './src/Head.astro' },
      sidebar: [
        { label: 'Start here', link: '/' },
        { label: 'Workshop', items: ['workshop', ...EXERCISES] },
        { label: 'Modules', items: MODULES },
        { label: 'Reference', items: ['reference', ...REFERENCE] },
        { label: 'Story report', link: '/report/', attrs: { target: '_self' } },
      ],
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
    }),
  ],
});

import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { defineCollection } from 'astro:content';
import { slugOf } from './repo-page.mjs';

/**
 * The pages are the markdown files themselves, read in place, so GitHub and the
 * site show the same file. README.md becomes the index, src/NN-name/README.md
 * becomes /NN-name/, and docs/name.md becomes /reference/name/.
 */
export const collections = {
  docs: defineCollection({
    loader: glob({
      base: '..',
      pattern: [
        'README.md',
        'src/[0-9][0-9]-*/README.md',
        'docs/*.md',
        'workshop/*.md',
      ],
      generateId: ({ entry }) =>
        entry === 'README.md' ? 'index' : (slugOf(entry) ?? entry),
    }),
    schema: docsSchema(),
  }),
};

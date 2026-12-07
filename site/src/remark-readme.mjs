/**
 * Makes a README work as a site page: drops its H1 (Starlight prints the
 * frontmatter title), and points relative links at the page they become.
 * Repo files that aren't pages open on GitHub, and a link to a file that
 * isn't there fails the build.
 */
import { posix } from 'node:path';
import { repoPath, slugOf, target } from './repo-page.mjs';

const REPO = 'https://github.com/jagreehal/typescript-mcp-workshop';

export default function remarkReadme() {
  return (tree, file) => {
    const from = repoPath(file);
    const first = tree.children.findIndex((node) => node.type === 'heading');

    if (first !== -1 && tree.children[first].depth === 1) {
      tree.children.splice(first, 1);
    }

    visitLinks(tree, (node) => {
      if (/^(?:[a-z]+:|#)/i.test(node.url)) {
        return;
      }

      const [url, hash] = node.url.split('#');
      const path = target(url, from);
      const slug = slugOf(path);

      node.url =
        slug === undefined
          ? `${REPO}/blob/main/${path}`
          : `${relative(slugOf(from) ?? '', slug)}${hash ? `#${hash}` : ''}`;
    });
  };
}

function relative(from, to) {
  return `${posix.relative(`/${from}`, `/${to}`) || '.'}/`;
}

function visitLinks(node, fn) {
  if (node.type === 'link') {
    fn(node);
  }

  for (const child of node.children ?? []) {
    visitLinks(child, fn);
  }
}

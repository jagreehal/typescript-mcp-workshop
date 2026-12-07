/** Maps files in the repo to pages on the site, so one link works in both places. */
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * The page a repo path becomes ('' is the home page), or undefined if it isn't one.
 * A module folder and its README are the same page, so are docs/ and docs/README.md.
 */
export function slugOf(path) {
  const clean = path.replace(/\/$/, '');

  if (clean === 'README.md') {
    return '';
  }

  const module = /^src\/(\d\d-[^/]+)(?:\/README\.md)?$/.exec(clean);

  if (module) {
    return module[1];
  }

  if (clean === 'docs' || clean === 'docs/README.md') {
    return 'reference';
  }

  if (clean === 'workshop' || clean === 'workshop/README.md') {
    return 'workshop';
  }

  const exercise = /^workshop\/([^/]+)\.md$/.exec(clean);

  if (exercise) {
    return `workshop/${exercise[1]}`;
  }

  const reference = /^docs\/([^/]+)\.md$/.exec(clean);

  return reference ? `reference/${reference[1]}` : undefined;
}

/** A link's target as a path from the repo root; throws if nothing is there. */
export function target(url, from) {
  const path = posix.join(posix.dirname(from), url);

  if (!existsSync(ROOT + path)) {
    throw new Error(`${from} links to ${url}, which doesn't exist`);
  }

  return path;
}

export function readTarget(url, from) {
  return readFileSync(ROOT + target(url, from), 'utf8');
}

export function repoPath(file) {
  return posix.relative(ROOT, file.path.replaceAll('\\', '/'));
}

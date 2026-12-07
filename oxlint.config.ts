import autoAntiSlop from 'auto-anti-slop';
import { defineConfig } from 'oxlint';

export default defineConfig({
  ...autoAntiSlop,
  ignorePatterns: [
    ...autoAntiSlop.ignorePatterns,
    'dist/**',
    'reports/**',
    '___temp/**',
    'site/dist/**',
    'site/.astro/**',
  ],
  overrides: [
    ...autoAntiSlop.overrides,
    // JSON-RPC error codes read as written in the spec (-32602), not -32_602.
    { files: ['**/*.ts'], rules: { 'unicorn/numeric-separators-style': 'off' } },
    // The terminal is the workshop's interface: servers and clients narrate what they do.
    { files: ['scripts/**', 'src/**'], rules: { 'no-console': 'off' } },
  ],
});

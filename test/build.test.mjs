// The production bundle must be hashed, self-consistent and free of the QA bridge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from '../scripts/build.mjs';

const outDir = resolve(import.meta.dirname, '..', 'build', 'prod-test');

test('production build references hashed files and ships no QA bridge', async () => {
  await build({ outDir });
  const html = readFileSync(join(outDir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /%[A-Z_]+%/, 'unfilled placeholder');
  const files = readdirSync(outDir);
  const script = files.find(f => /^main-[A-Z0-9]+\.js$/.test(f));
  assert.ok(script && html.includes(script));
  assert.ok(files.some(f => /^styles-[A-Z0-9]+\.css$/.test(f) && html.includes(f)));
  for (const [, path] of html.matchAll(/(?:href|src)="\.\/([^"]+)"/g)) assert.ok(existsSync(join(outDir, path)), path);
  assert.doesNotMatch(readFileSync(join(outDir, script), 'utf8'), /__airborne|getTelemetry/);
});

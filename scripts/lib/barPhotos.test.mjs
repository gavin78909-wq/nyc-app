// Every photo kept in the app belongs to a bar in the deals, and has its files and credit.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('src/data/barPhotos.ts', root), 'utf8');
const feed = JSON.parse(readFileSync(new URL('data/deals.json', root), 'utf8'));
const bars = new Set(feed.places.map((p) => p.id));
const entries = [...source.matchAll(/^  '([^']+)': \{([\s\S]*?)^  \},/gm)];

test('there are photos to check', () => assert.ok(entries.length > 0));

for (const [, id, body] of entries) {
  test(`${id} is a bar with its three pictures and a credit`, () => {
    assert.ok(bars.has(id));
    const files = [...body.matchAll(/require\('\.\.\/\.\.\/([^']+)'\)/g)].map((m) => m[1]);
    assert.equal(files.length, 3);
    for (const f of files) assert.ok(existsSync(new URL(f, root)), f);
    assert.match(body, /author: '.+'/);
    assert.match(body, /license: 'CC /);
    assert.match(body, /url: 'https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  });
}

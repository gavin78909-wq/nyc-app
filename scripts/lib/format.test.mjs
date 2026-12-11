import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { formatFeed } from './format.mjs';

test('round-trip: data/deals.json is written exactly as it is', () => {
  const file = fs.readFileSync(new URL('../../data/deals.json', import.meta.url), 'utf8');
  assert.equal(formatFeed(JSON.parse(file)), file);
});

test('number lists go on one line, text is untouched', () => {
  const out = formatFeed({ days: [1, 2, 3], price: [1.5, -2], label: 'Two for [1,2]', empty: [], words: ['a'] });
  assert.equal(
    out,
    '{\n  "days": [1, 2, 3],\n  "price": [1.5, -2],\n  "label": "Two for [1,2]",\n  "empty": [],\n  "words": [\n    "a"\n  ]\n}\n',
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mainCommit, nextFeed } from '../../supabase/functions/publish-deals/feed.mjs';

const NOW = new Date('2026-12-30T12:00:00Z');
const feed = (updatedAt, ...ids) => JSON.stringify({ version: 1, updatedAt, places: ids.map((id) => ({ id })) });

test('publishes when nothing is live, or the live copy is broken', () => {
  for (const live of [undefined, 'oops', '{}']) {
    const r = nextFeed(feed('2026-12-29T00:00:00Z', 'a'), live, NOW);
    assert.equal(r.changed, true);
    assert.equal(r.updatedAt, '2026-12-29T00:00:00Z');
  }
});

test('does nothing when the deals are the same', () => {
  assert.equal(nextFeed(feed('2026-12-29T00:00:00Z', 'a'), feed('2026-12-29T00:00:00Z', 'a'), NOW).changed, false);
});

test('an edit that kept the old date gets a new one, or phones would skip it', () => {
  const r = nextFeed(feed('2026-12-29T00:00:00Z', 'a', 'b'), feed('2026-12-29T00:00:00Z', 'a'), NOW);
  assert.equal(JSON.parse(r.body).updatedAt, NOW.toISOString());
});

test('a broken or half-empty file never replaces a good feed', () => {
  const live = feed('2026-12-29T00:00:00Z', 'a', 'b', 'c');
  assert.throws(() => nextFeed('{', live, NOW));
  assert.throws(() => nextFeed(feed('2026-12-30T00:00:00Z'), live, NOW));
  assert.throws(() => nextFeed(feed('2026-12-30T00:00:00Z', 'a'), live, NOW), /not publishing/);
});

test('finds the commit main is on, not another branch', () => {
  const [a, b] = ['a'.repeat(40), 'b'.repeat(40)];
  assert.equal(mainCommit(`003d${a} refs/heads/fix/main\n003d${b} refs/heads/main\n0000`), b);
  assert.throws(() => mainCommit(`003d${a} refs/heads/main-2\n`));
});

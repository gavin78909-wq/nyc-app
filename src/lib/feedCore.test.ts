// Run with: npm run test:app
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { DealsFeed, Place } from '../data/deals';
import {
  chooseNewer,
  formatUpdatedAgo,
  needsCheck,
  resolveFeedUrl,
  validateFeed,
  visiblePlaces,
} from './feedCore.ts';

const NOW = new Date('2026-12-11T12:00:00Z');

function place(id: string, extra: Partial<Place> = {}): Place {
  return {
    id,
    name: `Bar ${id}`,
    area: 'williamsburg',
    address: '1 Bedford Ave',
    latitude: 40.71,
    longitude: -73.96,
    windows: [{ days: [1, 2, 3, 4, 5], start: '16:00', end: '19:00' }],
    items: [{ label: 'Draft beer', kind: 'beer', price: 5 }],
    sourceName: 'Bar site',
    sourceUrl: 'https://example.com/menu',
    lastChecked: '2026-12-01',
    ...extra,
  };
}

const feed = (updatedAt: string, places: unknown[]) => ({ version: 1, updatedAt, places });

test('valid feed passes', () => {
  const f = validateFeed(feed('2026-12-11T00:00:00Z', [place('a'), place('b')]));
  assert.equal(f?.places.length, 2);
});

test('bundled data/deals.json is fully valid', () => {
  const raw = JSON.parse(readFileSync(new URL('../../data/deals.json', import.meta.url), 'utf8'));
  assert.equal(validateFeed(raw)?.places.length, raw.places.length);
});

test('a bad place is dropped, the rest kept', () => {
  const bad = { ...place('c'), latitude: 'north' };
  const f = validateFeed(feed('2026-12-11T00:00:00Z', [place('a'), place('b'), bad]));
  assert.deepEqual(f?.places.map((p) => p.id), ['a', 'b']);
});

test('places missing sourceUrl, with unknown kinds or areas are dropped', () => {
  const { sourceUrl: _, ...noSource } = place('x');
  const f = validateFeed(
    feed('2026-12-11T00:00:00Z', [
      place('a'),
      place('b'),
      place('c'),
      noSource,
      place('y', { items: [{ label: 'Mead', kind: 'mead' as never }] }),
      place('z', { area: 'mars' as never }),
    ]),
  );
  assert.deepEqual(f?.places.map((p) => p.id), ['a', 'b', 'c']);
});

test('duplicate ids keep the first', () => {
  const f = validateFeed(feed('2026-12-11T00:00:00Z', [place('a'), place('a', { name: 'Dup' })]));
  assert.equal(f?.places.length, 1);
  assert.equal(f?.places[0].name, 'Bar a');
});

test('bad freshness is stripped, place kept', () => {
  const f = validateFeed(
    feed('2026-12-11T00:00:00Z', [place('a', { freshness: { status: 'weird', checkedAt: 'x' } as never })]),
  );
  assert.equal(f?.places[0].freshness, undefined);
});

test('mostly-bad feed is rejected', () => {
  assert.equal(validateFeed(feed('2026-12-11T00:00:00Z', [place('a'), { id: 1 }, { id: 2 }])), undefined);
});

test('empty feed is rejected', () => {
  assert.equal(validateFeed(feed('2026-12-11T00:00:00Z', [])), undefined);
});

test('wrong version or shape is rejected', () => {
  assert.equal(validateFeed({ ...feed('2026-12-11T00:00:00Z', [place('a')]), version: 2 }), undefined);
  assert.equal(validateFeed({ version: 1, updatedAt: '2026-12-11T00:00:00Z' }), undefined);
  assert.equal(validateFeed(feed('not a date', [place('a')])), undefined);
  assert.equal(validateFeed(null), undefined);
  assert.equal(validateFeed('[]'), undefined);
});

test('chooseNewer never goes back to older data', () => {
  const old = validateFeed(feed('2026-12-10T00:00:00Z', [place('a')])) as DealsFeed;
  const neu = validateFeed(feed('2026-12-11T00:00:00Z', [place('b')])) as DealsFeed;
  assert.equal(chooseNewer(old, neu), neu);
  assert.equal(chooseNewer(neu, old), neu);
  const same = validateFeed(feed('2026-12-10T00:00:00Z', [place('c')])) as DealsFeed;
  assert.equal(chooseNewer(old, same), old);
});

test('visiblePlaces hides gone', () => {
  const ps = [
    place('a'),
    place('b', { freshness: { status: 'gone', checkedAt: '2026-12-10T00:00:00Z' } }),
    place('c', { freshness: { status: 'reported', checkedAt: '2026-12-10T00:00:00Z' } }),
  ];
  assert.deepEqual(visiblePlaces(ps).map((p) => p.id), ['a', 'c']);
});

test('needsCheck', () => {
  const at = '2026-12-10T00:00:00Z';
  assert.equal(needsCheck(place('a'), NOW), false);
  assert.equal(needsCheck(place('a', { freshness: { status: 'reported', checkedAt: at } }), NOW), true);
  assert.equal(needsCheck(place('a', { freshness: { status: 'changed', checkedAt: at } }), NOW), true);
  assert.equal(needsCheck(place('a', { freshness: { status: 'ok', checkedAt: at } }), NOW), false);
  assert.equal(needsCheck(place('a', { freshness: { status: 'unreachable', checkedAt: at } }), NOW), false);
  // 90-day rule: 91 days old needs a check, 89 doesn't.
  assert.equal(needsCheck(place('a', { lastChecked: '2026-09-11' }), NOW), true);
  assert.equal(needsCheck(place('a', { lastChecked: '2026-09-13' }), NOW), false);
  // ...unless someone confirmed it this week.
  const confirmed = { status: 'ok' as const, checkedAt: at, yes7d: 2 };
  assert.equal(needsCheck(place('a', { lastChecked: '2026-01-01', freshness: confirmed }), NOW), false);
});

test('formatUpdatedAgo', () => {
  const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
  assert.equal(formatUpdatedAgo(ago(20 * 1000), NOW), 'just now');
  assert.equal(formatUpdatedAgo(ago(-60 * 1000), NOW), 'just now'); // clock skew
  assert.equal(formatUpdatedAgo(ago(12 * 60000), NOW), '12 min ago');
  assert.equal(formatUpdatedAgo(ago(3 * 3600000 + 5 * 60000), NOW), '3h ago');
  assert.equal(formatUpdatedAgo(ago(30 * 3600000), NOW), '1 day ago');
  assert.equal(formatUpdatedAgo(ago(2 * 86400000 + 3600000), NOW), '2 days ago');
  assert.equal(formatUpdatedAgo('nope', NOW), '');
});

test('resolveFeedUrl', () => {
  assert.equal(resolveFeedUrl(undefined, undefined), undefined);
  assert.equal(resolveFeedUrl('', ''), undefined);
  assert.equal(resolveFeedUrl('https://x.test/f.json', 'https://s.supabase.co'), 'https://x.test/f.json');
  assert.equal(
    resolveFeedUrl(undefined, 'https://s.supabase.co/'),
    'https://s.supabase.co/storage/v1/object/public/feeds/deals.json',
  );
});

// ── Categories and admission (TEST FIXTURES only; real places live in data/deals.json) ──

const freeMuseum = place('test-free-museum', {
  name: 'Test Museum (free Friday nights)',
  category: 'free',
  windows: [{ days: [5], start: '17:00', end: '21:00' }],
  items: [{ label: 'Free admission', kind: 'admission', price: 0 }],
});
const cheapEats = place('test-cheap-eats', {
  name: 'Test Dumpling Shop',
  category: 'cheap-eats',
  windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '11:00', end: '22:00' }],
  items: [
    { label: '4 pork dumplings', kind: 'food', price: 3 },
    { label: 'Noodle soup', kind: 'food', price: 8.5 },
  ],
});

test('free and cheap-eats places are accepted with their category', () => {
  const f = validateFeed(feed('2026-12-11T00:00:00Z', [place('a'), freeMuseum, cheapEats]));
  assert.deepEqual(
    f?.places.map((p) => [p.id, p.category]),
    [
      ['a', undefined],
      ['test-free-museum', 'free'],
      ['test-cheap-eats', 'cheap-eats'],
    ],
  );
});

test('admission with price 0 or no price (pay what you wish) is valid', () => {
  const pwyw = place('pwyw', {
    category: 'free',
    items: [{ label: 'Pay what you wish', kind: 'admission' }],
  });
  const f = validateFeed(feed('2026-12-11T00:00:00Z', [freeMuseum, pwyw]));
  assert.deepEqual(f?.places.map((p) => p.id), ['test-free-museum', 'pwyw']);
});

test('unknown category is dropped, like unknown kinds', () => {
  const f = validateFeed(
    feed('2026-12-11T00:00:00Z', [
      place('a'),
      place('b'),
      place('c'),
      place('x', { category: 'nightclub' as never }),
      place('y', { category: 'toString' as never }),
      place('z', { category: 3 as never }),
    ]),
  );
  assert.deepEqual(f?.places.map((p) => p.id), ['a', 'b', 'c']);
});

test('prototype keys are not valid kinds or areas', () => {
  const f = validateFeed(
    feed('2026-12-11T00:00:00Z', [
      place('a'),
      place('b'),
      place('c'),
      place('x', { items: [{ label: 'Hmm', kind: 'constructor' as never }] }),
      place('y', { area: 'toString' as never }),
    ]),
  );
  assert.deepEqual(f?.places.map((p) => p.id), ['a', 'b', 'c']);
});

test('negative prices are dropped', () => {
  const f = validateFeed(
    feed('2026-12-11T00:00:00Z', [place('a'), place('b'), place('x', { items: [{ label: 'Odd', kind: 'admission', price: -1 }] })]),
  );
  assert.deepEqual(f?.places.map((p) => p.id), ['a', 'b']);
});

test('a drink needs both of its own hours, or neither', () => {
  const beer = { label: 'Lager', kind: 'beer' as const, price: 5 };
  const f = validateFeed(
    feed('2026-12-11T00:00:00Z', [
      place('a'),
      place('b', { items: [{ ...beer, start: '22:00', end: '02:00' }] }),
      place('x', { items: [{ ...beer, start: '22:00' }] }),
      place('y', { items: [{ ...beer, start: '10pm', end: '02:00' }] }),
    ]),
  );
  assert.deepEqual(f?.places.map((p) => p.id), ['a', 'b']);
});

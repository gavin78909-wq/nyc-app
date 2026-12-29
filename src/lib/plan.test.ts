import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DealWindow, Place } from '../data/deals.ts';
import { type NightPlan, betterOrder, buildNight, defaultTime, insertStop, optionsAfter, schedule, startFor, withStart } from './plan.ts';
import { readState } from './userState.ts';

const EVERY = [0, 1, 2, 3, 4, 5, 6];
/** `blocks` is how far up the avenue it is, about 80 m each. */
const bar = (id: string, blocks: number, hours: [string, string][], price = 4, more: Partial<Place> = {}): Place => ({
  id,
  name: id,
  area: 'east-village',
  address: '1 First Ave, New York, NY',
  latitude: 40.725 + blocks * 0.00072,
  longitude: -73.985,
  windows: hours.map(([start, end]): DealWindow => ({ days: EVERY, start, end })),
  items: [{ label: 'Draft beer', kind: 'beer', price }],
  sourceName: 'test',
  sourceUrl: 'https://example.com',
  lastChecked: '2026-12-20',
  ...more,
});
const map = (...places: Place[]) => new Map(places.map((p) => [p.id, p]));
const plan = (ids: string[], start = 18): NightPlan => ({ night: '2026-12-29', ids, start: start * 60 });
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

test('each stop starts an hour and a walk after the one before', () => {
  const stops = schedule(plan([]), [bar('a', 0, [['16:00', '20:00']]), bar('b', 5, [['16:00', '20:00']])]);
  assert.equal(hm(stops[0].arrive), '18:00');
  assert.equal(stops[0].hop, undefined);
  assert.equal(stops[1].hop?.walk, true);
  assert.equal(hm(stops[1].arrive), '19:10');
  assert.equal(hm(stops[1].until!), '20:00');
});

test('waits for a deal that starts later, and says when one is over', () => {
  const late = schedule(plan([]), [bar('a', 0, [['20:00', '23:00']])])[0];
  assert.equal(hm(late.arrive), '20:00');
  assert.equal(late.wait, 120);
  const over = schedule(plan([]), [bar('a', 0, [['15:00', '17:00']])])[0];
  assert.equal(over.best, undefined);
  assert.equal(hm(over.ended!), '17:00');
});

test('a second happy hour the same night counts, and so does one after midnight', () => {
  const two = bar('a', 0, [['16:00', '18:00'], ['22:00', '02:00']]);
  assert.equal(hm(schedule(plan([], 21.5), [two])[0].arrive), '22:00');
  const stop = schedule(plan([], 25), [two])[0];
  assert.equal(hm(stop.arrive), '1:00');
  assert.equal(hm(stop.until!), '2:00');
});

test('a bar you add goes where it catches its deal', () => {
  const early = bar('early', 1, [['16:00', '19:00']]);
  const long = bar('long', 0, [['16:00', '23:00']]);
  assert.deepEqual(insertStop(plan(['long']), early, map(early, long)), ['early', 'long']);
  assert.deepEqual(insertStop(plan(['early']), long, map(early, long)), ['early', 'long']);
});

test('offers a better order only when it catches more deals', () => {
  const early = bar('early', 1, [['16:00', '19:00']]);
  const long = bar('long', 0, [['16:00', '23:00']]);
  assert.deepEqual(betterOrder(plan(['long', 'early']), map(early, long)), ['early', 'long']);
  assert.equal(betterOrder(plan(['early', 'long']), map(early, long)), undefined);
  assert.equal(betterOrder(plan(['long', 'early'], 21), map(early, long)), undefined);
});

test('builds a night of cheap bars close together, all still on', () => {
  const all = [
    bar('first', 0, [['16:00', '20:00']]),
    bar('ends', 1, [['16:00', '19:00']], 2),
    bar('next', 3, [['16:00', '21:00']]),
    bar('pricey', 2, [['16:00', '23:00']], 5),
    bar('far', 90, [['16:00', '23:00']], 2),
    bar('last', 5, [['19:00', '23:00']]),
  ];
  const ids = buildNight(plan([]), all.slice(0, 1), all, 3, { drink: 'best' });
  assert.equal(ids[0], 'first');
  assert.equal(new Set(ids).size, 3);
  assert.ok(!ids.includes('ends') && !ids.includes('far'));
  assert.ok(schedule(plan([]), ids.map((id) => map(...all).get(id)!)).every((s) => s.best && s.until! > s.arrive));
});

test('different bars the second time, and a short night when there are too few', () => {
  const all = ['a', 'b', 'c', 'd'].map((id, i) => bar(id, i, [['16:00', '23:00']]));
  const once = buildNight(plan([]), all, all, 2, { drink: 'best' });
  const twice = buildNight(plan([]), all, all, 2, { drink: 'best', seen: new Set(once) });
  assert.equal(new Set([...once, ...twice]).size, 4);
  assert.equal(buildNight(plan([]), all, all, 9, { drink: 'best' }).length, 4);
  assert.deepEqual(buildNight(plan([], 12), all, all, 2, { drink: 'best' }), []);
});

test('only bars with the drink you asked for', () => {
  const beer = bar('beer', 0, [['16:00', '23:00']]);
  const mixed = bar('mixed', 1, [['16:00', '23:00']], 2, {
    items: [
      { label: 'Can', kind: 'beer', price: 2 },
      { label: 'Margarita', kind: 'cocktail', price: 9 },
    ],
  });
  const got = optionsAfter(undefined, plan([]), [beer, mixed], { drink: 'cocktails' });
  assert.deepEqual(got.map((o) => [o.place.id, o.best!.label]), [['mixed', 'Margarita']]);
});

test('a plan starts when its first deal is on', () => {
  const at = new Date(2026, 11, 29, 14, 10);
  assert.deepEqual(startFor(bar('a', 0, [['16:00', '20:00']]), at, false), { night: '2026-12-29', start: 18 * 60 });
  assert.deepEqual(startFor(bar('a', 0, [['16:00', '18:00']]), at, false), { night: '2026-12-29', start: 17 * 60 });
  assert.deepEqual(startFor(bar('a', 0, [['21:00', '23:00']]), at, false), { night: '2026-12-29', start: 21 * 60 });
  assert.deepEqual(startFor(bar('a', 0, [['16:00', '20:00']]), new Date(2026, 11, 29, 19, 10), false).start, 19.5 * 60);
  assert.deepEqual(startFor(bar('a', 0, [['16:00', '20:00']]), new Date(2026, 11, 30, 1, 0), true), { night: '2026-12-29', start: 25 * 60 });
});

test('a new plan is for 6 PM, or now when it is later', () => {
  const t = (day: number, h: number, m = 0) => defaultTime(new Date(2026, 11, day, h, m));
  assert.equal(t(29, 10).getTime(), new Date(2026, 11, 29, 18).getTime());
  assert.equal(t(29, 20, 10).getTime(), new Date(2026, 11, 29, 20, 30).getTime());
  assert.equal(t(30, 2, 0).getTime(), new Date(2026, 11, 30, 18).getTime());
});

test('the time and drink are kept with the plan', () => {
  const kept = { night: '2026-12-29', ids: ['a'], start: 1140, drink: 'beer' };
  assert.deepEqual(readState({ plan: kept }).plan, kept);
  assert.deepEqual(readState({ plan: { night: '2026-12-29', ids: ['a'] } }).plan, { night: '2026-12-29', ids: ['a'] });
});

test('the route does not double back', () => {
  // Cheapest in the middle, so picking by price alone would start there.
  const all = [bar('middle', 5, [['16:00', '23:00']], 2), bar('south', 0, [['16:00', '23:00']]), bar('north', 10, [['16:00', '23:00']])];
  const ids = buildNight(plan([]), all, all, 3, { drink: 'best' });
  assert.equal(ids[1], 'middle');
  // Unless the walk would cost you a deal.
  const early = [bar('middle', 5, [['16:00', '19:00']], 2), all[1], all[2]];
  assert.equal(buildNight(plan([]), early, early, 3, { drink: 'best' })[0], 'middle');
});

test('a plan saved without a time gets one that means the least waiting', () => {
  const late = bar('late', 0, [['21:00', '23:30']]);
  const early = bar('early', 3, [['16:00', '20:00']]);
  const old = withStart({ night: '2026-12-29', ids: ['late', 'early'] }, map(late, early));
  assert.deepEqual(old.ids, ['early', 'late']);
  assert.ok(schedule(old, [early, late]).every((s) => s.best && s.wait <= 30));
  const kept = plan(['late', 'early']);
  assert.equal(withStart(kept, map(late, early)), kept);
});

test('offers a better order when this one has a long wait', () => {
  const late = bar('late', 0, [['21:00', '23:30']]);
  const long = bar('long', 1, [['16:00', '23:30']]);
  assert.deepEqual(betterOrder(plan(['late', 'long']), map(late, long)), ['long', 'late']);
});

test('goes on to the next bar over a cheaper one back the way you came', () => {
  const first = bar('first', 0, [['16:00', '20:00']]);
  const second = bar('second', 4, [['16:00', '23:00']], 2);
  const back = bar('back', -6, [['16:00', '23:00']], 3);
  const on = bar('on', 10, [['16:00', '23:00']], 4);
  assert.deepEqual(buildNight(plan([], 19), [first], [first, second, back, on], 3, { drink: 'best' }), ['first', 'second', 'on']);
});

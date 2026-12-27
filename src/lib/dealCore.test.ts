// Run with: npm run test:app
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DealItem, Place } from '../data/deals';
import {
  abesFor,
  activeDeal,
  nextStart,
  categoryOf,
  formatDuration,
  formatPrice,
  isOnMap,
  itemScore,
  itemsNamed,
  bestMatch,
  dealOnNight,
  itemEndsAt,
  shareLeft,
  matchesFilter,
  offText,
  searchable,
  pinLabel,
  tierFor,
  TIER_LABEL,
  untilText,
} from './dealCore.ts';

const admission = (price?: number): DealItem => ({ label: 'Admission', kind: 'admission', price });
const food = (price: number): DealItem => ({ label: 'Dish', kind: 'food', price });

function place(id: string, extra: Partial<Place> = {}): Place {
  return {
    id,
    name: id,
    area: 'ues',
    address: '1 5th Ave',
    latitude: 40.78,
    longitude: -73.96,
    windows: [{ days: [1, 2, 3, 4, 5], start: '16:00', end: '19:00' }],
    items: [
      { label: 'Draft beer', kind: 'beer', price: 5 },
      { label: 'Wings', kind: 'food', price: 6 },
    ],
    sourceName: 'Source',
    sourceUrl: 'https://example.com',
    lastChecked: '2026-12-01',
    ...extra,
  };
}

const freeMuseum = place('museum', {
  category: 'free',
  windows: [{ days: [5], start: '17:00', end: '21:00' }],
  items: [{ label: 'Free admission', kind: 'admission', price: 0 }],
});
const cheapEats = place('dumplings', {
  category: 'cheap-eats',
  windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '11:00', end: '22:00' }],
  items: [
    { label: 'Dumplings', kind: 'food', price: 3 },
    { label: 'Noodles', kind: 'food', price: 9 },
  ],
});
const happyHour = place('bar');

// Fri 11 Dec 2026, local time.
const fri = (h: number, m = 0) => new Date(2026, 11, 11, h, m);

test('admission tiers: free = steal, PWYW = great, ≤ $10 = good', () => {
  assert.equal(tierFor(admission(0)), 'steal');
  assert.equal(tierFor(admission(undefined)), 'great');
  assert.equal(tierFor(admission(5)), 'good');
  assert.equal(tierFor(admission(10)), 'good');
  assert.equal(tierFor(admission(12)), 'deal');
  assert.ok(itemScore(admission(0)) < itemScore(admission(undefined)));
  assert.ok(itemScore(admission(undefined)) < itemScore(admission(5)));
});

test('cheap-eats food uses the meal scale; happy-hour food keeps the bar scale', () => {
  assert.equal(tierFor(food(5), 'cheap-eats'), 'steal');
  assert.equal(tierFor(food(6), 'cheap-eats'), 'great');
  assert.equal(tierFor(food(8), 'cheap-eats'), 'great');
  assert.equal(tierFor(food(10), 'cheap-eats'), 'good');
  assert.equal(tierFor(food(11), 'cheap-eats'), 'deal');
  // Bar food: $6 steal, $10 great, $15 good (unchanged).
  assert.equal(tierFor(food(6)), 'steal');
  assert.equal(tierFor(food(10)), 'great');
  assert.equal(tierFor(food(10), 'happy-hour'), 'great');
});

test('existing drink tiers unchanged', () => {
  assert.equal(tierFor({ label: 'Beer', kind: 'beer', price: 4 }), 'steal');
  assert.equal(tierFor({ label: 'Beer', kind: 'beer', price: 5 }), 'great');
  assert.equal(tierFor({ label: 'Cocktail', kind: 'cocktail', price: 7.5 }), 'steal');
  assert.equal(tierFor({ label: '$2 off', kind: 'cocktail' }), 'deal');
});

test('labels: Free / PWYW', () => {
  assert.equal(formatPrice(admission(0)), 'Free');
  assert.equal(formatPrice(admission(undefined)), 'PWYW');
  assert.equal(formatPrice({ label: '$2 off beer', kind: 'beer' }), '');
  assert.equal(pinLabel(admission(0)), 'Free entry');
  assert.equal(pinLabel(admission(undefined)), 'PWYW entry');
  assert.equal(pinLabel(admission(8)), '$8 entry');
  assert.equal(pinLabel(food(3)), '$3 food');
  assert.equal(pinLabel({ label: 'Beer', kind: 'beer', price: 5 }), '$5 beer');
});

test('category defaults to happy hour', () => {
  assert.equal(categoryOf({}), 'happy-hour');
  assert.equal(categoryOf({ category: 'free' }), 'free');
});

test('chips: drinks only at happy hours, food covers cheap eats, free/cheap-eats by category', () => {
  const beer: DealItem = { label: 'Beer', kind: 'beer', price: 5 };
  assert.equal(matchesFilter(beer, 'beer', 'happy-hour'), true);
  assert.equal(matchesFilter(beer, 'beer', 'cheap-eats'), false);
  assert.equal(matchesFilter(food(3), 'food', 'cheap-eats'), true);
  assert.equal(matchesFilter(food(6), 'food', 'happy-hour'), true);
  assert.equal(matchesFilter(admission(0), 'food', 'free'), false);
  assert.equal(matchesFilter(admission(0), 'free', 'free'), true);
  assert.equal(matchesFilter(food(6), 'free', 'happy-hour'), false);
  assert.equal(matchesFilter(food(3), 'cheap-eats', 'cheap-eats'), true);
  assert.equal(matchesFilter(food(6), 'cheap-eats', 'happy-hour'), false);
  for (const c of ['happy-hour', 'free', 'cheap-eats'] as const) assert.equal(matchesFilter(food(1), 'best', c), true);
});

test('activeDeal: windows work for every category and chip', () => {
  // 7 PM Friday: museum free night on, dumplings open, happy hour just ended.
  const at = fri(19);
  assert.equal(activeDeal(freeMuseum, at)?.tier, 'steal');
  assert.equal(activeDeal(freeMuseum, at, 'free')?.best.label, 'Free admission');
  assert.equal(activeDeal(freeMuseum, at, 'food'), undefined);
  assert.equal(activeDeal(cheapEats, at, 'cheap-eats')?.best.label, 'Dumplings');
  assert.equal(activeDeal(cheapEats, at, 'cheap-eats')?.tier, 'steal');
  assert.equal(activeDeal(cheapEats, at, 'food')?.best.label, 'Dumplings');
  assert.equal(activeDeal(cheapEats, at, 'beer'), undefined);
  assert.equal(activeDeal(happyHour, at), undefined);
  // 5 PM: happy hour on; its food matches Food, not Free.
  assert.equal(activeDeal(happyHour, fri(17), 'food')?.best.label, 'Wings');
  assert.equal(activeDeal(happyHour, fri(17), 'free'), undefined);
  // 10:30 PM: dumplings closed, museum done.
  assert.equal(activeDeal(cheapEats, fri(22, 30)), undefined);
  assert.equal(activeDeal(freeMuseum, fri(22, 30)), undefined);
  // Thursday: museum is only free on Fridays.
  assert.equal(activeDeal(freeMuseum, new Date(2026, 11, 10, 18)), undefined);
});

test('wording per category', () => {
  const end = fri(19);
  assert.equal(untilText('happy-hour', end), 'Happy hour until 7 PM');
  assert.equal(untilText('free', fri(21)), 'Free until 9 PM');
  assert.equal(untilText('cheap-eats', fri(22)), 'Open until 10 PM');
  assert.equal(offText('cheap-eats', fri(23)), 'Closed at 11 PM');
  assert.equal(offText('happy-hour', fri(23)), 'Not on at 11 PM');
});

test('monthly windows: first Friday only', () => {
  const neue: Place = {
    id: 'neue', name: 'Neue', category: 'free', area: 'ues', address: 'x', latitude: 0, longitude: 0,
    windows: [{ days: [5], start: '17:00', end: '20:00', weeks: [1] }],
    items: [admission(0)], sourceName: 's', sourceUrl: 'https://x', lastChecked: '2026-12-11',
  };
  // Dec 2026: Fridays are the 4th (first), 11th, 18th.
  assert.ok(activeDeal(neue, new Date(2026, 11, 4, 18, 0)));
  assert.equal(activeDeal(neue, new Date(2026, 11, 11, 18, 0)), undefined);
  // From Dec 5, the next one is Friday Jan 1, 2027 (first Friday of January).
  const next = nextStart(neue, new Date(2026, 11, 5, 12, 0));
  assert.equal(next?.toDateString(), new Date(2027, 0, 1).toDateString());
});

test('Super deal = beer under $5; $5 beer is Great', () => {
  assert.equal(tierFor({ label: 'Beer', kind: 'beer', price: 4.99 }), 'steal');
  assert.equal(tierFor({ label: 'Beer', kind: 'beer', price: 5 }), 'great');
  assert.equal(TIER_LABEL.steal, 'Super deal');
});

test('premise: only beer ≤ $5 and cocktails/wells ≤ $10 put a place on the map', () => {
  const pricey = place('pricey', {
    items: [
      { label: 'Draft beer', kind: 'beer', price: 6 },
      { label: 'Cocktail', kind: 'cocktail', price: 11 },
      { label: 'Fries', kind: 'food', price: 4 },
    ],
  });
  assert.equal(isOnMap(happyHour), true); // $5 beer
  assert.equal(isOnMap(pricey), false);
  assert.equal(isOnMap(place('well', { items: [{ label: 'Well', kind: 'well', price: 10 }] })), true);
  assert.equal(isOnMap(place('allday', { category: 'all-day' })), true);
  // Free nights and cheap eats stay in the data but are off the map.
  assert.equal(isOnMap(freeMuseum), false);
  assert.equal(isOnMap(cheapEats), false);
});

test("premise: the map's best item is the cheap drink, never food", () => {
  const a = activeDeal(happyHour, fri(17), 'best', true);
  assert.equal(a?.best.label, 'Draft beer');
  assert.equal(a?.items.length, 2); // details still list the wings
  assert.equal(activeDeal(happyHour, fri(17), 'cocktails', true), undefined);
  assert.equal(activeDeal(happyHour, fri(17), 'beer', true)?.best.label, 'Draft beer');
});

test('all-day bars read as opening hours', () => {
  assert.equal(untilText('all-day', fri(23)), 'Open until 11 PM');
  assert.equal(offText('all-day', fri(9)), 'Closed at 9 AM');
});

test('knows how much of the deal is left, also past midnight', () => {
  const late: Place = { ...happyHour, windows: [{ days: [5], start: '22:00', end: '02:00' }] };
  const at = new Date(2026, 11, 12, 1, 0); // Sat 1 AM, still Friday's window
  const a = activeDeal(late, at)!;
  assert.equal(a.startsAt.getHours(), 22);
  assert.equal(a.endsAt.getHours(), 2);
  assert.equal(shareLeft(a, at), 0.25);
});

test('filters pick the drink to show', () => {
  const items: DealItem[] = [
    { label: 'Tecate', kind: 'beer', price: 4 },
    { label: 'Margarita', kind: 'cocktail', price: 9 },
    { label: 'Fries', kind: 'food', price: 3 },
  ];
  const f = { drink: 'best' as const, superOnly: false };
  assert.equal(bestMatch(items, f)?.label, 'Tecate');
  assert.equal(bestMatch(items, { ...f, drink: 'cocktails' })?.label, 'Margarita');
  assert.equal(bestMatch(items, { drink: 'cocktails', superOnly: true }), undefined);
  assert.equal(bestMatch(items, f, 'marg')?.price, 9);
  assert.equal(bestMatch(items, { ...f, drink: 'beer' }, 'marg'), undefined);
});

test('a drink search finds that drink, cheapest first', () => {
  const items: DealItem[] = [
    { label: 'Tecate', kind: 'beer', price: 4 },
    { label: 'Frozen margarita', kind: 'cocktail', price: 9 },
    { label: 'Margarita', kind: 'cocktail', price: 7 },
    { label: '$2 off margaritas', kind: 'cocktail' },
  ];
  assert.deepEqual(itemsNamed(items, ' MARG ').map((i) => i.price), [7, 9]);
  assert.deepEqual(itemsNamed(items, ''), []);
});

test('the deal on a night: 2 AM belongs to the night before', () => {
  const bar = place('late', {
    windows: [
      { days: [2], start: '02:00', end: '04:00' },
      { days: [1], start: '15:00', end: '19:00' },
    ],
  });
  const monday = new Date(2026, 11, 21, 12);
  const start = (now: Date) => dealOnNight(bar, monday, now)?.startsAt;
  assert.deepEqual(start(new Date(2026, 11, 21, 17)), new Date(2026, 11, 21, 15));
  // Once the first is over, the late one is next.
  assert.deepEqual(start(new Date(2026, 11, 21, 20)), new Date(2026, 11, 22, 2));
  assert.equal(dealOnNight(place('weekdays'), new Date(2026, 11, 26, 12), monday), undefined);
});

test('after midnight, the drinks are still the ones from the night it started', () => {
  const bar = place('late', {
    windows: [{ days: [4, 5], start: '19:00', end: '02:00' }],
    items: [
      { label: 'Thursday drafts', kind: 'beer', price: 2, days: [4] },
      { label: 'Friday cans', kind: 'beer', price: 5, days: [5] },
    ],
  });
  // Fri Dec 11 2026, 1 AM: Thursday night.
  assert.equal(activeDeal(bar, new Date(2026, 11, 11, 1), 'best', true)?.best.label, 'Thursday drafts');
  // Sat 1 AM: Friday night. It used to say nothing was on.
  assert.equal(activeDeal(bar, new Date(2026, 11, 12, 1), 'best', true)?.best.label, 'Friday cans');
  assert.equal(activeDeal(bar, new Date(2026, 11, 11, 20), 'best', true)?.best.label, 'Friday cans');
});

test('search: iPhone apostrophes, accents and "and" do not matter', () => {
  for (const typed of ['Rudy’s', "Rudy's", 'rudys', ' RUDYS ']) assert.equal(searchable(typed), 'rudys');
  assert.equal(searchable('Café Habana'), 'cafe habana');
  assert.equal(searchable('Dog & Bone'), searchable('dog and bone'));
  assert.equal(searchable('Bed-Stuy'), searchable('bed stuy'));
  assert.equal(searchable('St. Mazie'), 'st mazie');
  assert.equal(searchable('$4.50'), '$4.50');
  assert.equal(searchable(' ’ '), '');
});

test('search: a plural finds the drink', () => {
  const items: DealItem[] = [
    { label: 'Classic margarita', kind: 'cocktail', price: 9 },
    { label: 'Draft', kind: 'beer', price: 4 },
  ];
  assert.deepEqual(itemsNamed(items, 'margaritas').map((i) => i.price), [9]);
  assert.deepEqual(itemsNamed(items, 'cocktails').map((i) => i.price), [9]);
  assert.deepEqual(itemsNamed(items, 'Beers').map((i) => i.price), [4]);
  assert.deepEqual(itemsNamed(items, 'wine'), []);
  // The word as typed wins, and "fries" is not "fried".
  const pizza: DealItem[] = [
    { label: 'Margaritas', kind: 'cocktail', price: 9 },
    { label: 'Margarita pizza', kind: 'cocktail', price: 5 },
    { label: 'Fried pickles', kind: 'food', price: 4 },
  ];
  assert.deepEqual(itemsNamed(pizza, 'margaritas').map((i) => i.price), [9]);
  assert.deepEqual(itemsNamed(pizza, 'fries'), []);
});

test('a drink with its own hours only shows during them', () => {
  const bar = place('power', {
    windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '15:00', end: '20:00' }],
    items: [
      { label: 'Cocktails', kind: 'cocktail', price: 10 },
      { label: 'Martini', kind: 'cocktail', price: 7, start: '16:00', end: '18:00' },
    ],
  });
  const at = (h: number, m = 0) => new Date(2026, 11, 21, h, m);
  const best = (h: number, m = 0) => activeDeal(bar, at(h, m), 'best', true)?.best.label;
  assert.deepEqual([best(15), best(16), best(17, 59), best(18)], ['Cocktails', 'Martini', 'Martini', 'Cocktails']);
  assert.deepEqual(itemEndsAt(bar.items[1], at(20), at(17)), at(18));
  assert.deepEqual(itemEndsAt(bar.items[0], at(20), at(17)), at(20));
  // The martini is a start of its own, after the window's.
  assert.deepEqual(nextStart(bar, at(12)), at(15));
  assert.deepEqual(nextStart(bar, at(15)), at(16));
  assert.equal(dealOnNight(bar, at(12), at(12))?.best.label, 'Cocktails');
});

test('a late-night drink runs past midnight and starts its own night', () => {
  const bar = place('late', {
    windows: [
      { days: [1], start: '17:00', end: '18:00' },
      { days: [1], start: '22:00', end: '02:00' },
    ],
    items: [
      { label: 'Frozen', kind: 'cocktail', price: 12 },
      { label: 'Lager', kind: 'beer', price: 5, start: '22:00', end: '02:00' },
    ],
  });
  assert.equal(activeDeal(bar, new Date(2026, 11, 21, 17, 30), 'best', true), undefined);
  assert.equal(activeDeal(bar, new Date(2026, 11, 22, 1), 'best', true)?.best.label, 'Lager');
  const night = dealOnNight(bar, new Date(2026, 11, 21, 12), new Date(2026, 11, 21, 12));
  assert.deepEqual([night?.startsAt, night?.endsAt], [new Date(2026, 11, 21, 22), new Date(2026, 11, 22, 2)]);
});

test('durations never read "60 min" or "1 h 60 min"', () => {
  assert.equal(formatDuration(59.7), '1 h');
  assert.equal(formatDuration(119.7), '2 h');
  assert.equal(formatDuration(90), '1 h 30 min');
  assert.equal(formatDuration(0.2), '1 min');
});

test('prices in $5 bills', () => {
  const drink = (kind: DealItem['kind'], price?: number): DealItem => ({ label: 'x', kind, price });
  assert.equal(abesFor(drink('beer', 5))?.title, 'One Abe');
  assert.equal(abesFor(drink('beer', 4))?.title, 'One Abe, $1 back');
  assert.equal(abesFor(drink('beer', 3.5))?.title, 'One Abe, $1.50 back');
  assert.equal(abesFor(drink('cocktail', 8))?.title, 'Two Abes, $2 back');
  assert.equal(abesFor(drink('cocktail', 10))?.text, 'Two $5 bills cover a cocktail before tip.');
  // Not a cheap drink, or no price to go on.
  assert.equal(abesFor(drink('beer', 7)), undefined);
  assert.equal(abesFor(drink('beer')), undefined);
  assert.equal(abesFor(food(5)), undefined);
});

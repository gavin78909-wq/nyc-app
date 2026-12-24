import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchDeal, parseTimes, normalizeText, priceRegex, timeLabel, looksLikeOwnSite } from './match.mjs';

const hole = {
  name: 'Hole In The Wall',
  windows: [{ days: [1, 2, 3, 4, 5], start: '15:00', end: '18:00' }],
  items: [
    { label: 'Draft beer', kind: 'beer', price: 5 },
    { label: 'Cocktails', kind: 'cocktail', price: 10 },
    { label: 'Sliders', kind: 'food', price: 6 },
  ],
};

const guide = `
Williamsburg happy hours
Mugs Ale House
Mon-Fri 12-6pm. $2 off beer, $2 off draft wine, $2 off well drinks. Also $7 burgers.
Hole in the Wall
Monday to Friday, 3 PM – 6 PM. $5 draft beer, $10 cocktails, $6 sliders.
The Bedford
4-7, $7 Pacifico, $10 mini martinis
`;

const times = (s) => [...parseTimes(normalizeText(s)).times].sort((a, b) => a - b);

test('times in several formats', () => {
  assert.deepEqual(times('3pm'), [900]);
  assert.deepEqual(times('3 PM'), [900]);
  assert.deepEqual(times('3 p.m.'), [900]);
  assert.deepEqual(times('3-6pm'), [180, 900, 1080]); // start may be 3am or 3pm
  assert.deepEqual(times('15:00 - 18:00'), [900, 1080]);
  assert.deepEqual(times('4-7'), [240, 420, 960, 1140]);
  assert.deepEqual(times('4 to 7'), [240, 420, 960, 1140]);
  assert.deepEqual(times('4:20pm till 6:20pm'), [980, 1100]);
  assert.deepEqual(times('noon - 6pm'), [720, 1080]);
  assert.ok(parseTimes(normalizeText('10pm-close')).close);
});

test('prices and lone numbers are not times', () => {
  assert.deepEqual(times('$5 beer, $5-7 wine, 292 Bedford Ave, 718-555-1234, 12/10'), []);
});

test('prices match exactly', () => {
  assert.ok(priceRegex(5).test('$5 beer'));
  assert.ok(priceRegex(5).test('$5.00 beer'));
  assert.ok(!priceRegex(5).test('$50 beer'));
  assert.ok(!priceRegex(5).test('$5.50 beer'));
  assert.ok(priceRegex(1.5).test('oysters $1.50'));
  assert.ok(priceRegex(8.5).test('drafts $8.5'));
});

test('multi-place guide: finds the deal near the right name', () => {
  const r = matchDeal(hole, guide);
  assert.equal(r.status, 'ok');
  assert.equal(r.missing.length, 0);
  assert.equal(r.note, undefined);
});

test('"The" and apostrophes do not matter', () => {
  assert.equal(matchDeal({ ...hole, name: 'The Hole In The Wall' }, guide).status, 'ok');
  const blinkys = { name: "Blinky's Bar", windows: [{ days: [1], start: '17:00', end: '20:00' }], items: [{ label: 'Beer and a shot', kind: 'combo', price: 6 }] };
  assert.equal(matchDeal(blinkys, 'BLINKY’S — 5-8pm, $6 beer and a shot').status, 'ok');
});

test('missing price → changed, says which', () => {
  const page = guide.replace('$5 draft beer', '$6 draft beer').replace('$10 cocktails', '$12 cocktails');
  const r = matchDeal(hole, page, { otherNames: ['Mugs Ale House', 'The Bedford'] });
  assert.equal(r.status, 'changed');
  assert.deepEqual(r.missing, ['Draft beer $5', 'Cocktails $10']);
  assert.equal(r.note, 'Not found on source: Draft beer $5, Cocktails $10');
});

test('one missing detail out of five is still ok', () => {
  const r = matchDeal(hole, guide.replace('$6 sliders', 'sliders'));
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.missing, ['Sliders $6']);
});

test('the next place on a guide page is cut off', () => {
  const page = guide.replace('$10 cocktails', '$12 cocktails');
  // Without otherNames the Bedford's "$10 mini martinis" would count for us.
  assert.deepEqual(matchDeal(hole, page).missing, []);
  assert.deepEqual(matchDeal(hole, page, { otherNames: ['The Bedford'] }).missing, ['Cocktails $10']);
});

test('prices far after the name do not count', () => {
  // Our prices only appear >1500 chars after the name.
  const page = `Hole In The Wall ${'x '.repeat(800)} 3-6pm $5 $10 $6`;
  assert.equal(matchDeal(hole, page).status, 'changed');
});

test('name not found → changed', () => {
  const r = matchDeal(hole, 'Some other bar 3-6pm $5 $10 $6');
  assert.equal(r.status, 'changed');
  assert.equal(r.nameFound, false);
  assert.equal(r.note, 'Name not found on source page');
});

test('"$2 off" items and late windows ending at close', () => {
  const mugs = {
    name: 'Mugs Ale House',
    windows: [{ days: [1], start: '12:00', end: '18:00' }, { days: [5], start: '22:00', end: '02:00' }],
    items: [{ label: '$2 off beer', kind: 'beer' }],
  };
  const r = matchDeal(mugs, 'Mugs Ale House: noon to 6pm and 10pm-close, $2 off beer');
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.missing, []);
});

test('helpers', () => {
  assert.equal(timeLabel(900), '3 PM');
  assert.equal(timeLabel(980), '4:20 PM');
  assert.equal(timeLabel(0), 'midnight');
  assert.ok(looksLikeOwnSite('https://www.lavenderlake.com/menu', 'Lavender Lake'));
  assert.ok(!looksLikeOwnSite('https://happy-hour.nyc/brooklyn/williamsburg-happy-hour', 'Layla'));
});

const museum = {
  name: 'Example Museum',
  category: 'free',
  windows: [{ days: [5], start: '17:00', end: '21:00' }],
  items: [{ label: 'Free admission', kind: 'admission', price: 0 }],
};
const pwyw = {
  name: 'Example Museum',
  category: 'free',
  windows: [{ days: [4], start: '18:00', end: '20:00' }],
  items: [{ label: 'Pay what you wish (NY residents)', kind: 'admission' }],
};

test('price 0 matches "free", "free admission" and "no charge", not ticket prices', () => {
  for (const text of [
    'Example Museum. Fridays 5-9pm: free admission.',
    'Example Museum. Admission is FREE Fridays 5 PM to 9 PM.',
    'Example Museum. Fridays from 5 to 9 pm there is no charge for entry.',
  ]) {
    const r = matchDeal(museum, text, { scope: 'page' });
    assert.equal(r.status, 'ok', text);
    assert.equal(r.missing.length, 0, text);
  }
  const r = matchDeal(museum, 'Example Museum. Fridays 5-9pm: tickets $30.', { scope: 'page' });
  assert.deepEqual(r.missing, ['Free admission']);
  assert.ok(!matchDeal(museum, 'Example Museum. Fridays 5-9pm: freedom tickets $30.', { scope: 'page' }).found.includes('Free admission'));
});

test('pay-what-you-wish items match PWYW and "suggested" wording', () => {
  for (const text of [
    'Example Museum. Thursdays 6-8pm, pay what you wish.',
    'Example Museum. Pay-What-You-Wish Thursdays, 6 PM - 8 PM',
    'Example Museum. Suggested admission for NY residents, Thursdays 6 to 8pm',
    'Example Museum is a Pay-What-You-Can museum. Thursdays 6pm-8pm.',
  ]) {
    const r = matchDeal(pwyw, text, { scope: 'page' });
    assert.equal(r.status, 'ok', text);
    assert.equal(r.missing.length, 0, text);
  }
  const r = matchDeal(pwyw, 'Example Museum. Thursdays 6-8pm, $25 adults.', { scope: 'page' });
  assert.deepEqual(r.missing, ['Pay what you wish (NY residents)']);
});

test('other unpriced items still add no price check', () => {
  const place = { ...pwyw, items: [{ label: 'Draft beer', kind: 'beer' }] };
  const r = matchDeal(place, 'Example Museum 6-8pm', { scope: 'page' });
  assert.deepEqual(r.missing, []);
});

test('a branch named after its neighborhood is found by the chain name', () => {
  const place = { name: 'Tacombi Upper East Side', windows: [{ days: [1], start: '16:00', end: '18:00' }], items: [{ label: 'Beers', kind: 'beer', price: 5 }] };
  assert.equal(matchDeal(place, 'Tacombi. Mon-Fri 4-6pm, $5 beers').status, 'ok');
  assert.equal(matchDeal(place, 'Tacombi. Mon-Fri 4-6pm, $9 beers').missing.length, 1);
});

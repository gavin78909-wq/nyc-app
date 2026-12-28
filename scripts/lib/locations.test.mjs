import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchAddress, parseAddress, streetKey } from './address.mjs';
import { lookupAddresses } from './city-addresses.mjs';
import { formatPoints, MAX_OFF_M, pinProblems, planMoves } from './locations.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../../data/${path}`, import.meta.url), 'utf8'));

// ── The real data ──

test('every pin is at its address (if not: npm run locations)', (t) => {
  const { places } = read('deals.json');
  const { points } = read('address-points.json');
  const waiting = places.filter((p) => points[p.id]?.how === 'waiting');
  if (waiting.length) t.diagnostic(`Waiting for a person to look: ${waiting.map((p) => p.id).join(', ')}`);
  assert.deepEqual(pinProblems(places, points), [], `Pins more than ${MAX_OFF_M} m from their address. Run: npm run locations`);
});

// ── Catching bad pins ──

const bar = (extra = {}) => ({ id: 'a', name: 'Bar A', area: 'inwood', address: '4740 Broadway, New York, NY 10040', latitude: 40.86503, longitude: -73.92787, windows: [], ...extra });
const saved = { a: { address: bar().address, latitude: 40.86503, longitude: -73.92787, how: 'exact' } };

test('a guessed pin, a changed address and a new bar are all caught', () => {
  assert.deepEqual(pinProblems([bar()], saved), []);
  assert.match(pinProblems([bar({ latitude: 40.8628, longitude: -73.9254 })], saved)[0], /32\d m from 4740 Broadway/);
  assert.match(pinProblems([bar({ address: '1 Broadway, New York, NY 10004' })], saved)[0], /address changed/);
  assert.match(pinProblems([bar({ id: 'new' })], saved)[0], /never looked up/);
  assert.equal(pinProblems([bar({ latitude: undefined })], saved).length, 1);
});

// ── Reading addresses ──

test('street names match however they are written', () => {
  for (const s of ['East 70th Street', 'E 70th St', 'E  70 ST', 'EAST 70 STREET']) assert.equal(streetKey(s, '1'), 'E70ST');
  assert.equal(streetKey('MacDougal St', '1'), streetKey('MAC DOUGAL ST', '1'));
  assert.equal(streetKey('Fifth Avenue', '1'), streetKey('5 AVE', '1'));
  assert.equal(streetKey('Malcolm X Blvd', '1'), streetKey('LENOX AVE', '1'));
  assert.notEqual(streetKey('Malcolm X Blvd', '3'), streetKey('LENOX AVE', '3')); // Brooklyn has its own
  assert.notEqual(streetKey('30th Ave', '4'), streetKey('30th St', '4'));
});

test('addresses are read with their floors, letters and dashes', () => {
  const read = (a) => { const p = parseAddress(a); return p && [p.number, p.suffix, p.key, p.borough]; };
  assert.deepEqual(read('675B 9th Ave, New York, NY 10036'), [675, 'B', '9AVE', '1']);
  assert.deepEqual(read('Pier 57, 25 11th Ave, New York, NY 10011'), [25, undefined, '11AVE', '1']);
  assert.deepEqual(read('80 Wythe Ave, 6th floor, Brooklyn, NY 11249, USA'), [80, undefined, 'WYTHEAVE', '3']);
  assert.deepEqual(read('42-20 30th Ave, Astoria, NY 11103'), [4220, undefined, '30AVE', '4']);
  assert.deepEqual(read('79-81 MacDougal St, New York, NY'), [79, undefined, 'MACDOUGALST', '1']);
  assert.equal(read('Prospect Park, Brooklyn, NY 11215'), undefined);
});

// ── Finding them in the city's list ──

const row = (house_number, lat, lon, extra = {}) => ({
  house_number, full_street_name: 'BEDFORD AVE', boroughcode: '3', zipcode: '11249',
  the_geom: { type: 'Point', coordinates: [lon, lat] }, ...extra,
});
const at = (address, rows) => matchAddress(parseAddress(`${address}, Brooklyn, NY 11249`), rows);

test('only the right number counts, never the closest guess', () => {
  const rows = [row('292', 40.71438, -73.96152), row('391', 40.70996, -73.96369), row('79', 40.72, -73.95, { house_number_range: '83' })];
  assert.deepEqual(at('292 Bedford Ave', rows), { how: 'exact', point: { latitude: 40.71438, longitude: -73.96152 } });
  assert.equal(at('81 Bedford Ave', rows).how, 'range');
  assert.equal(at('82 Bedford Ave', rows).how, 'none'); // the other side of the street
  const miss = at('296 Bedford Ave', rows);
  assert.equal(miss.how, 'none');
  assert.equal(miss.nextDoor.address, '292 BEDFORD AVE');
  assert.equal(at('5 Bedford Ave', rows).nextDoor, undefined);
  assert.equal(at('292 Bedford Ave', []).how, 'none');
});

test('one number in two far apart spots is left for a person', () => {
  const twice = [row('10', 40.71, -73.96), row('10', 40.73, -73.95)];
  assert.match(at('10 Bedford Ave', twice).reason, /more than one spot/);
  const letters = [row('10', 40.71, -73.96), row('10', 40.73, -73.95, { house_number_suffix: 'B' })];
  assert.equal(at('10B Bedford Ave', letters).point.latitude, 40.73);
  assert.equal(at('10 Bedford Ave', letters).point.latitude, 40.71);
});

test('GeoSearch is only believed when it found the same address', async () => {
  const answer = (housenumber, borough) => ({ geometry: { coordinates: [-73.95672, 40.7124] }, properties: { housenumber, street: 'HAVEMEYER STREET', borough } });
  const city = (features) => async (url) => ({
    ok: true,
    json: async () =>
      url.includes('geosearch') ? { features }
      : url.includes('group') ? [{ boroughcode: '3', full_street_name: 'HAVEMEYER ST', n: '1' }]
      : [row('125', 40.71229, -73.95696, { full_street_name: 'HAVEMEYER ST' })],
  });
  const ask = async (...features) => (await lookupAddresses(['123 Havemeyer St, Brooklyn, NY 11211'], city(features)))[0];
  assert.deepEqual(await ask(answer('123', 'Brooklyn')), { how: 'geosearch', point: { latitude: 40.7124, longitude: -73.95672 } });
  assert.equal((await ask(answer('235', 'Brooklyn'), answer('123', 'Queens'))).how, 'none');
});

// ── Deciding what moves ──

const found = (latitude, longitude) => ({ how: 'exact', point: { latitude, longitude } });

test('short moves happen, long ones wait for a yes', () => {
  const guessed = bar({ latitude: 40.8628, longitude: -73.9254 });
  assert.equal(planMoves([guessed], [found(40.86503, -73.92787)]).places[0].latitude, 40.86503);

  const far = [found(40.87, -73.92787)];
  const wait = planMoves([guessed], far);
  assert.deepEqual([wait.moved.length, wait.held.length, wait.places[0]], [0, 1, guessed]);
  assert.equal(wait.points.a.how, 'waiting');
  assert.equal(planMoves([guessed], far, {}, new Set(['a'])).places[0].latitude, 40.87);
});

test('a bar added without a pin gets one, next to its address', () => {
  const { latitude, longitude, ...noPin } = bar();
  const { places, moved } = planMoves([noPin], [found(40.86503, -73.92787)]);
  assert.equal(moved.length, 1);
  assert.deepEqual(Object.keys(places[0]), ['id', 'name', 'area', 'address', 'latitude', 'longitude', 'windows']);
});

test('next door is used only after a yes, and pins set by hand stay', () => {
  const miss = [{ how: 'none', reason: 'not that number', nextDoor: { address: '4738 BROADWAY', latitude: 40.86487, longitude: -73.92815 } }];
  assert.equal(planMoves([bar()], miss).held.length, 1);
  const yes = planMoves([bar()], miss, {}, new Set(['a']));
  assert.equal(yes.points.a.how, 'next door');
  const later = planMoves(yes.places, miss, yes.points); // the yes is remembered
  assert.deepEqual([later.kept.length, later.held.length], [1, 0]);
  assert.equal(planMoves([bar({ address: '9 Broadway, New York, NY 10004' })], miss, yes.points).held.length, 1);

  const byHand = { a: { ...saved.a, how: 'by hand', why: 'front doors' } };
  assert.equal(planMoves([bar()], [found(40.86, -73.92)], byHand).kept.length, 1);
  assert.equal(planMoves([bar({ address: '4738 Broadway, New York, NY 10040' })], [found(40.86487, -73.92815)], byHand).moved.length, 1);
});

test('the saved points keep one bar on each line', () => {
  const text = formatPoints({ source: 'x', points: saved });
  assert.deepEqual(JSON.parse(text), { source: 'x', points: saved });
  assert.equal(text.split('\n').filter((l) => l.includes('Broadway')).length, 1);
});

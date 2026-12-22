import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPlace } from './place-match.mjs';

const bar = (name) => ({ name, latitude: 40.7265, longitude: -73.9815 });
const result = (id, text, north = 0, extra = {}) => ({
  id,
  displayName: { text },
  location: { latitude: 40.7265 + north / 111000, longitude: -73.9815 },
  ...extra,
});

test('takes the closest result with the same name', () => {
  const found = pickPlace(bar('The Wayland'), [result('far', 'The Wayland', 300), result('near', 'Wayland', 20), result('other', 'Niagara', 5)]);
  assert.equal(found.id, 'near');
});

test('names can be longer or shorter, with or without punctuation', () => {
  assert.equal(pickPlace(bar("Rudy's Bar & Grill"), [result('a', 'Rudy’s')]).id, 'a');
  assert.equal(pickPlace(bar('Niagara'), [result('a', 'Niagara Bar NYC')]).id, 'a');
});

test('never settles for a different, distant or closed bar', () => {
  assert.equal(pickPlace(bar('Niagara'), [result('a', 'Viagra Falls')]), undefined);
  assert.equal(pickPlace(bar('Niagara'), [result('a', 'Niagara', 900)]), undefined);
  assert.equal(pickPlace(bar('Niagara'), [result('a', 'Niagara', 0, { businessStatus: 'CLOSED_PERMANENTLY' })]), undefined);
  assert.equal(pickPlace(bar('Bar Lula'), [result('a', 'The Bar')]), undefined);
});

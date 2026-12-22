import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levelFor, toNextLevel } from './levels.ts';

const visits = (...spots: string[]) =>
  spots.map((spotId) => ({
    spotId,
    neighborhoodCode: 'BK0101',
    category: 'happy-hour' as const,
    pricePaid: 5,
    at: '2026-12-21T22:00:00Z',
  }));

test('levels go Spark, Regular, Local with drink spots alone', () => {
  assert.equal(levelFor([]), 'unvisited');
  assert.equal(levelFor(visits('a')), 'spark');
  assert.equal(levelFor(visits('a', 'a', 'a', 'a', 'a', 'a')), 'spark');
  assert.equal(levelFor(visits('a', 'b', 'c')), 'regular');
  assert.equal(levelFor(visits('a', 'b', 'c', 'a', 'b', 'c')), 'regular');
  assert.equal(levelFor(visits('a', 'b', 'c', 'd', 'e', 'f')), 'local');
});

test('says what the next level takes', () => {
  assert.equal(toNextLevel(visits('a')), '2 more bars to Regular');
  assert.equal(toNextLevel(visits('a', 'b')), '1 more bar to Regular');
  assert.equal(toNextLevel(visits('a', 'b', 'c')), '3 more bars to Local');
  assert.equal(toNextLevel(visits('a', 'b', 'c', 'd', 'e', 'f')), undefined);
});

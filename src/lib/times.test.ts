import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TIMES, dayFor, minutesFor, slotFor, timeOnDay } from './times.ts';

test('1 AM belongs to the night before', () => {
  const late = new Date(2026, 11, 29, 1, 0);
  assert.equal(dayFor(late).getDate(), 28);
  assert.equal(minutesFor(late), 25 * 60);
  assert.equal(timeOnDay(dayFor(late), minutesFor(late)).getTime(), late.getTime());
});

test('every time on the slider comes back as itself', () => {
  const day = new Date(2026, 11, 31);
  TIMES.forEach((m, i) => assert.equal(slotFor(timeOnDay(day, m)), i));
});

test('morning is not on the slider', () => {
  assert.equal(slotFor(new Date(2026, 11, 28, 9, 0)), undefined);
  assert.equal(slotFor(new Date(2026, 11, 28, 3, 30)), undefined);
  assert.equal(slotFor(new Date(2026, 11, 28, 17, 40)), 13);
});

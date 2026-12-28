import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDaylight } from './sun.ts';

// Sunrise and sunset in New York, as published.
const DAYS = [
  ['2026-06-21', '05:25-04:00', '20:31-04:00'],
  ['2026-12-28', '07:19-05:00', '16:35-05:00'],
  ['2027-03-20', '06:59-04:00', '19:08-04:00'],
];
const MARGIN = 4 * 60_000;

for (const [day, rise, set] of DAYS) {
  test(`the sun comes up and goes down on time on ${day}`, () => {
    const up = Date.parse(`${day}T${rise}`);
    const down = Date.parse(`${day}T${set}`);
    assert.equal(isDaylight(new Date(up - MARGIN)), false);
    assert.equal(isDaylight(new Date(up + MARGIN)), true);
    assert.equal(isDaylight(new Date(down - MARGIN)), true);
    assert.equal(isDaylight(new Date(down + MARGIN)), false);
  });
}

test('noon is day and 1 AM is night, all year', () => {
  for (let i = 0; i < 365; i++) {
    const noon = Date.UTC(2027, 0, 1 + i, 17);
    assert.equal(isDaylight(new Date(noon)), true);
    assert.equal(isDaylight(new Date(noon + 13 * 3_600_000)), false);
  }
});

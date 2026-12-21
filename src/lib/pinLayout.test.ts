import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIN_H, PIN_W, nearView, pricePins } from './pinLayout.ts';

const at = (id: string, latitude: number, longitude: number) => ({ id, latitude, longitude });

test('the best deal wins the space when two pins would touch', () => {
  const got = pricePins([at('best', 40.73, -73.99), at('next', 40.7301, -73.9901)], 8000);
  assert.deepEqual([...got], ['best']);
});

test('zooming in gives both a price', () => {
  const spots = [at('a', 40.73, -73.99), at('b', 40.7301, -73.9901)];
  assert.equal(pricePins(spots, 800000).size, 2);
});

test('no two price pins ever overlap', () => {
  const spots = Array.from({ length: 400 }, (_, i) =>
    at(String(i), 40.7 + ((i * 37) % 100) / 1000, -74 + ((i * 61) % 97) / 1000),
  );
  const scale = 9000;
  const got = pricePins(spots, scale);
  const k = Math.cos((40.73 * Math.PI) / 180) * scale;
  const on = spots.filter((s) => got.has(s.id));
  assert.ok(on.length > 10 && on.length < 400);
  for (const a of on)
    for (const b of on)
      if (a !== b)
        assert.ok(
          Math.abs(a.longitude - b.longitude) * k >= PIN_W - 1e-6 ||
            Math.abs(a.latitude - b.latitude) * scale >= PIN_H - 1e-6,
        );
});

test('spots far off screen are left out', () => {
  const r = { latitude: 40.73, longitude: -73.99, latitudeDelta: 0.02, longitudeDelta: 0.01 };
  assert.ok(nearView(at('a', 40.735, -73.99), r));
  assert.ok(!nearView(at('b', 40.8, -73.99), r));
});

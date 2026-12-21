// Which bars get a price pin and which get a small dot, so pins never cover
// each other. The best deals win the space; zoom in and more prices appear.
//
// No React Native imports, so `npm run test:app` can run this in plain Node.

export type PinSpot = { id: string; latitude: number; longitude: number };

export const PIN_W = 38;
export const PIN_H = 30;

/**
 * Ids that get a price pin. `spots` must be sorted best first.
 *
 * Works from the zoom only, not from what's on screen, so prices don't swap
 * around while you drag the map.
 */
export function pricePins(spots: PinSpot[], pointsPerDegreeLat: number): Set<string> {
  const out = new Set<string>();
  // Buckets one pin wide and tall: only the 9 around a pin can touch it.
  const buckets = new Map<string, { x: number; y: number }[]>();
  for (const s of spots) {
    const x = s.longitude * Math.cos((40.73 * Math.PI) / 180) * pointsPerDegreeLat;
    const y = s.latitude * pointsPerDegreeLat;
    const bx = Math.floor(x / PIN_W);
    const by = Math.floor(y / PIN_H);
    let free = true;
    for (let i = -1; i <= 1 && free; i++) {
      for (let j = -1; j <= 1 && free; j++) {
        for (const p of buckets.get(`${bx + i},${by + j}`) ?? []) {
          if (Math.abs(p.x - x) < PIN_W && Math.abs(p.y - y) < PIN_H) free = false;
        }
      }
    }
    if (!free) continue;
    out.add(s.id);
    const key = `${bx},${by}`;
    buckets.set(key, [...(buckets.get(key) ?? []), { x, y }]);
  }
  return out;
}

export type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };

/** On screen, or within half a screen of it. */
export function nearView(s: PinSpot, r: Region) {
  return (
    Math.abs(s.latitude - r.latitude) < r.latitudeDelta && Math.abs(s.longitude - r.longitude) < r.longitudeDelta
  );
}

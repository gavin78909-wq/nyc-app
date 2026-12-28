// Small geometry helpers. No map SDK needed for any of these.

export type LatLng = { latitude: number; longitude: number };

/** Distance between two points in meters (haversine formula). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type TravelMode = 'transit' | 'bike' | 'walk';

/**
 * Rough door-to-door minutes. NYC streets add about 30% over a straight line.
 * Walk 4.8 km/h. Citi Bike 13 km/h + 3 min to dock. Subway: walk to the
 * station, wait, ride at ~25 km/h, walk out. Good enough to compare spots;
 * the Directions button gives the exact route.
 */
export function travelMinutes(from: LatLng, to: LatLng): Record<TravelMode, number> {
  const km = (distanceMeters(from, to) / 1000) * 1.3;
  const walk = (km / 4.8) * 60;
  const bike = (km / 13) * 60 + 3;
  // Short hops: the subway isn't worth it, so it's just the walk.
  const transit = Math.min(walk, 8 + 5 + (km / 25) * 60 + 4);
  return { transit, bike, walk };
}

/** True if the point is inside the ring (ray casting). */
export function pointInRing(p: LatLng, ring: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].longitude, yi = ring[i].latitude;
    const xj = ring[j].longitude, yj = ring[j].latitude;
    const crosses =
      yi > p.latitude !== yj > p.latitude &&
      p.longitude < ((xj - xi) * (p.latitude - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/**
 * Douglas-Peucker line simplification. The city's neighborhood shapes have
 * far more points than a phone map needs, and fewer points keeps the map fast.
 * `tolerance` is in degrees (0.0001 is roughly 10 m in NYC).
 */
export function simplifyRing(points: LatLng[], tolerance: number): LatLng[] {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  const tol2 = tolerance * tolerance;

  while (stack.length) {
    const [first, last] = stack.pop()!;
    let maxDist = 0;
    let index = 0;
    for (let i = first + 1; i < last; i++) {
      const d = segDist2(points[i], points[first], points[last]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > tol2) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  const out = points.filter((_, i) => keep[i]);
  // A ring needs at least 3 distinct points to draw.
  return out.length >= 4 ? out : points;
}

function segDist2(p: LatLng, a: LatLng, b: LatLng): number {
  let x = a.longitude, y = a.latitude;
  let dx = b.longitude - x, dy = b.latitude - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p.longitude - x) * dx + (p.latitude - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b.longitude; y = b.latitude;
    } else if (t > 0) {
      x += dx * t; y += dy * t;
    }
  }
  dx = p.longitude - x;
  dy = p.latitude - y;
  return dx * dx + dy * dy;
}

// Deal logic: is it running at a given time, how good is it, and how long
// to get there. No network or API keys needed for any of this.
//
// The pure rules (tiers, chips, time windows, labels) live in dealCore.ts so
// they can be tested in plain Node; they're re-exported here.

import { LatLng, distanceMeters } from './geo';

export * from './dealCore';

// ─────────────────────────── Travel time ───────────────────────────

export type TravelMode = 'transit' | 'bike' | 'walk';

export const TRAVEL_ICON: Record<TravelMode, string> = {
  transit: '🚇',
  bike: '🚲',
  walk: '🚶',
};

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
  const transit = km < 1.2 ? walk : 8 + 5 + (km / 25) * 60 + 4;
  return { transit, bike, walk };
}

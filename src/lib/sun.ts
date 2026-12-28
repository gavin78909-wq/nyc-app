// Whether the sun is up over New York, worked out on the phone from the time.
// Good to about a minute, so the map changes when the sky does.

/** Midtown. Sunset differs by seconds across the city. */
const LATITUDE = 40.75;
const LONGITUDE = -73.98;
/** The sun's top edge is still showing until its center is this far down. */
const HORIZON = -0.833;

const sin = (deg: number) => Math.sin((deg * Math.PI) / 180);
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Degrees above the horizon. From the Astronomical Almanac's short formulas for the sun. */
export function sunHeight(at: Date): number {
  /** Days since noon on Jan 1, 2000, UTC. */
  const n = at.getTime() / 86_400_000 - 10957.5;
  const mean = 280.46 + 0.9856474 * n;
  const anomaly = 357.528 + 0.9856003 * n;
  const along = mean + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly);
  const tilt = 23.439 - 0.0000004 * n;
  const right = toDeg(Math.atan2(cos(tilt) * sin(along), cos(along)));
  const up = toDeg(Math.asin(sin(tilt) * sin(along)));
  const turned = (18.697374558 + 24.06570982441908 * n) * 15 + LONGITUDE - right;
  return toDeg(Math.asin(sin(LATITUDE) * sin(up) + cos(LATITUDE) * cos(up) * cos(turned)));
}

export const isDaylight = (at: Date) => sunHeight(at) > HORIZON;

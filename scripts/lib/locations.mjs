// Decides which pins move. Pure functions, no network.
//
// data/address-points.json remembers where the city says each bar's address is.
// The test in locations.test.mjs compares every pin with it, so a guessed pin,
// or an address that changed without its pin, fails.

import { metersBetween } from './address.mjs';

/** Moves longer than this wait for a person: the address itself may be wrong. */
export const ASK_ABOVE_M = 400;
/** Pins this close are left alone. */
export const CLOSE_ENOUGH_M = 5;
/** The test fails when a pin is further than this from its address. */
export const MAX_OFF_M = 50;

const hasPin = (p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude);

/** The same bar with this pin, placed right after its address. */
export function withPin(place, { latitude, longitude }) {
  const { id, name, category, area, address, latitude: _, longitude: __, ...rest } = place;
  return { id, name, ...(category && { category }), area, address, latitude, longitude, ...rest };
}

/**
 * places and results line up one to one (see lookupAddresses). `saved` is the
 * `points` of address-points.json, `accept` a Set of ids a person said yes to.
 * Returns { places, points, moved, held, kept }.
 */
export function planMoves(places, results, saved = {}, accept = new Set()) {
  const out = { places: [], points: {}, moved: [], held: [], kept: [] };
  places.forEach((place, i) => {
    const { id, name, address } = place;
    const before = saved[id];
    if (before?.how === 'by hand' && before.address === address) {
      out.places.push(place);
      out.points[id] = before;
      out.kept.push({ id, name, address });
      return;
    }

    const r = results[i];
    // A yes to next door lasts until the address changes.
    const yes = accept.has(id) || (before?.how === 'next door' && before.address === address);
    const spot = r.point ?? (yes ? r.nextDoor : undefined);
    const how = r.point ? r.how : 'next door';
    const meters = spot && hasPin(place) ? Math.round(metersBetween(place, spot)) : undefined;

    if (!spot || (meters > ASK_ABOVE_M && !yes)) {
      const why = spot ? `would move ${meters} m` : r.reason;
      const nextDoor = !spot && r.nextDoor;
      const nextDoorMeters = nextDoor && hasPin(place) ? Math.round(metersBetween(place, nextDoor)) : undefined;
      out.places.push(place);
      out.points[id] = { address, how: 'waiting', why };
      out.held.push({ id, name, address, why, meters, nextDoor: nextDoor?.address, nextDoorMeters });
      return;
    }

    const { latitude, longitude } = spot;
    out.points[id] = { address, latitude, longitude, how };
    if (meters !== undefined && meters <= CLOSE_ENOUGH_M) {
      out.places.push(place);
      out.kept.push({ id, name, address, meters });
    } else {
      out.places.push(hasPin(place) ? { ...place, latitude, longitude } : withPin(place, spot));
      out.moved.push({ id, name, address, meters, how });
    }
  });
  return out;
}

/** What's wrong with these pins, in words. An empty list is good. */
export function pinProblems(places, points) {
  const problems = [];
  for (const p of places) {
    const saved = points[p.id];
    if (!saved) problems.push(`${p.id}: its address was never looked up`);
    else if (saved.address !== p.address) problems.push(`${p.id}: its address changed to "${p.address}" but its pin was not looked up again`);
    else if (saved.how === 'waiting') continue; // a person has to look; it's in the report
    else {
      const meters = metersBetween(p, saved);
      if (!(meters <= MAX_OFF_M)) problems.push(`${p.id}: its pin is ${Math.round(meters)} m from ${p.address}`);
    }
  }
  return problems;
}

/** One line for each bar, so a change to one bar is a change to one line. */
export function formatPoints(file) {
  const { points, ...top } = file;
  const lines = Object.entries(points).map(([id, p]) => `    ${JSON.stringify(id)}: ${JSON.stringify(p)}`);
  const head = Object.entries(top).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},\n`).join('');
  return `{\n${head}  "points": {\n${lines.join(',\n')}\n  }\n}\n`;
}

// Which Google result is our bar? The name has to match and it has to be
// close to our pin, so we never show another bar's photo.

import { nameVariants, normalizeText } from './match.mjs';

// Our pins are placed from the address and can be off by a block or two.
const MAX_METERS = 350;

export function metersBetween(a, b) {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.hypot(x, y) * 6371000;
}

const words = (name) => normalizeText(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');

function sameName(ours, theirs) {
  const t = ` ${words(theirs)} `;
  const mine = nameVariants(ours).map(words);
  if (mine.some((v) => t.includes(` ${v} `))) return true;
  // "Rudy's" for "Rudy's Bar & Grill": Google's name inside ours, if it says enough.
  const short = nameVariants(theirs).map(words);
  return short.some((v) => v.length >= 5 && mine.some((m) => ` ${m} `.startsWith(` ${v} `)));
}

/** The best result from Places Text Search, or undefined when none is clearly it. */
export function pickPlace(place, results) {
  return results
    .filter((r) => r.location && r.businessStatus !== 'CLOSED_PERMANENTLY')
    .map((r) => ({ r, meters: metersBetween(place, r.location) }))
    .filter(({ r, meters }) => meters <= MAX_METERS && sameName(place.name, r.displayName?.text ?? ''))
    .sort((a, b) => a.meters - b.meters)[0]?.r;
}

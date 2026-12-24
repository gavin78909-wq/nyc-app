// Pure helpers for the live deals feed: checking a downloaded feed, picking
// the newer copy, and the small "how fresh is this" rules the UI uses.
//
// No React Native imports here (only types), so `npm run test:app` can run
// this file in plain Node.

import type { Area, Category, DealKind, DealsFeed, Freshness, FreshnessStatus, Place } from '../data/deals';

/** Older than this, a deal "needs a check" (same rule as PlaceDetails). */
export const STALE_DAYS = 90;

const DAY_MS = 86400000;

// Records (not arrays) so TypeScript errors if a new Area/kind/status is added
// to src/data/deals.ts and not here.
const AREAS: Record<Area, true> = {
  williamsburg: true,
  greenpoint: true,
  dumbo: true,
  lic: true,
  'south-slope': true,
  gowanus: true,
  'carroll-gardens': true,
  'cobble-hill': true,
  'boerum-hill': true,
  'red-hook': true,
  sunnyside: true,
  woodside: true,
  'jackson-heights': true,
  'east-williamsburg': true,
  bushwick: true,
  'bed-stuy': true,
  'crown-heights': true,
  'clinton-hill': true,
  'prospect-heights': true,
  'fort-greene': true,
  'downtown-brooklyn': true,
  'brooklyn-heights': true,
  'park-slope': true,
  astoria: true,
  ridgewood: true,
  fidi: true,
  'south-street-seaport': true,
  tribeca: true,
  chinatown: true,
  'lower-east-side': true,
  soho: true,
  nolita: true,
  noho: true,
  'alphabet-city': true,
  'east-village': true,
  'greenwich-village': true,
  'west-village': true,
  meatpacking: true,
  'union-square': true,
  chelsea: true,
  flatiron: true,
  gramercy: true,
  'kips-bay': true,
  nomad: true,
  'murray-hill': true,
  koreatown: true,
  'garment-district': true,
  'penn-station': true,
  'hudson-yards': true,
  'grand-central': true,
  'midtown-east': true,
  midtown: true,
  'times-square': true,
  'theater-district': true,
  'hells-kitchen': true,
  'columbus-circle': true,
  'upper-west-side': true,
  ues: true,
  'morningside-heights': true,
  harlem: true,
  'east-harlem': true,
  'hamilton-heights': true,
  'washington-heights': true,
  inwood: true,
};
const KINDS: Record<DealKind, true> = {
  cocktail: true,
  well: true,
  beer: true,
  wine: true,
  combo: true,
  oysters: true,
  food: true,
  admission: true,
};
const CATEGORIES: Record<Category, true> = { 'happy-hour': true, free: true, 'cheap-eats': true, 'all-day': true };
const STATUSES: Record<FreshnessStatus, true> = {
  ok: true,
  changed: true,
  unreachable: true,
  reported: true,
  gone: true,
};

/** Where the feed lives: an explicit URL, else the public Supabase bucket. */
export function resolveFeedUrl(feedUrl?: string, supabaseUrl?: string): string | undefined {
  if (feedUrl?.trim()) return feedUrl.trim();
  if (supabaseUrl?.trim()) {
    return `${supabaseUrl.trim().replace(/\/+$/, '')}/storage/v1/object/public/feeds/deals.json`;
  }
  return undefined;
}

// ── Validation ──

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTime = (v: unknown) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);
const isDays = (v: unknown) => Array.isArray(v) && v.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
/** Own key only, so "toString" or "constructor" never count as a valid kind. */
const isKey = (v: unknown, rec: object) => typeof v === 'string' && Object.hasOwn(rec, v);
const isDate = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v));

/** Optional weeks of the month: 1 to 5 (e.g. [1] = first Friday). */
const isWeeks = (v: unknown) =>
  v === undefined ||
  (Array.isArray(v) && v.length > 0 && v.every((n) => Number.isInteger(n) && n >= 1 && n <= 5));

function validWindow(w: unknown) {
  return isObj(w) && isDays(w.days) && isTime(w.start) && isTime(w.end) && isWeeks(w.weeks);
}

function validItem(i: unknown) {
  return (
    isObj(i) &&
    isStr(i.label) &&
    isKey(i.kind, KINDS) &&
    // No price is fine: "$2 off" deals, or pay-what-you-wish admission.
    (i.price === undefined || (isNum(i.price) && i.price >= 0)) &&
    (i.days === undefined || isDays(i.days)) &&
    // Hours come as a pair, or not at all.
    ((i.start === undefined && i.end === undefined) || (isTime(i.start) && isTime(i.end)))
  );
}

/** A malformed freshness block is dropped (the place itself stays). */
function cleanFreshness(f: unknown): Freshness | undefined {
  if (!isObj(f) || !isKey(f.status, STATUSES) || !isDate(f.checkedAt)) return undefined;
  return {
    status: f.status as FreshnessStatus,
    checkedAt: f.checkedAt as string,
    note: isStr(f.note) ? f.note : undefined,
    yes7d: isNum(f.yes7d) ? f.yes7d : undefined,
    no7d: isNum(f.no7d) ? f.no7d : undefined,
  };
}

/** Returns a clean Place, or undefined if anything the app needs is missing. */
export function validatePlace(raw: unknown): Place | undefined {
  if (!isObj(raw)) return undefined;
  const ok =
    isStr(raw.id) &&
    isStr(raw.name) &&
    // Missing = happy hour. An unknown category is dropped like an unknown kind.
    (raw.category === undefined || isKey(raw.category, CATEGORIES)) &&
    isKey(raw.area, AREAS) &&
    isStr(raw.address) &&
    isNum(raw.latitude) &&
    isNum(raw.longitude) &&
    Array.isArray(raw.windows) &&
    raw.windows.length > 0 &&
    raw.windows.every(validWindow) &&
    Array.isArray(raw.items) &&
    raw.items.length > 0 &&
    raw.items.every(validItem) &&
    isStr(raw.sourceName) &&
    isStr(raw.sourceUrl) &&
    /^https?:\/\//.test(raw.sourceUrl) &&
    isDate(raw.lastChecked) &&
    (raw.note === undefined || typeof raw.note === 'string');
  if (!ok) return undefined;
  const place = { ...raw } as unknown as Place;
  if (raw.freshness !== undefined) place.freshness = cleanFreshness(raw.freshness);
  return place;
}

/**
 * Checks a downloaded feed. Bad places are dropped; the whole feed is
 * rejected (undefined) if it's the wrong version, has no valid places, or
 * fewer than half of its places are valid (something went badly wrong).
 */
export function validateFeed(raw: unknown): DealsFeed | undefined {
  if (!isObj(raw) || raw.version !== 1 || !isDate(raw.updatedAt) || !Array.isArray(raw.places)) return undefined;
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const r of raw.places) {
    const p = validatePlace(r);
    if (!p || seen.has(p.id)) continue; // duplicate ids would break list keys
    seen.add(p.id);
    places.push(p);
  }
  if (places.length === 0 || places.length * 2 < raw.places.length) return undefined;
  return { version: 1, updatedAt: raw.updatedAt as string, places };
}

// ── Picking and showing ──

/** Is `candidate` strictly newer than `current` (by updatedAt)? */
export function isNewer(candidate: DealsFeed, current: DealsFeed) {
  const c = Date.parse(candidate.updatedAt);
  const cur = Date.parse(current.updatedAt);
  if (Number.isNaN(c)) return false;
  return Number.isNaN(cur) || c > cur;
}

/** The newer of two feeds; ties keep `current`. Never goes back to older data. */
export function chooseNewer(current: DealsFeed, candidate: DealsFeed): DealsFeed {
  return isNewer(candidate, current) ? candidate : current;
}

/** Places to show on the map and list ("gone" ones are hidden). */
export function visiblePlaces(places: Place[]): Place[] {
  return places.filter((p) => p.freshness?.status !== 'gone');
}

/** Last confirmed more than 90 days ago, and nobody said Yes this week. */
export function isStale(place: Place, now: Date) {
  const age = (now.getTime() - Date.parse(place.lastChecked)) / DAY_MS;
  return age > STALE_DAYS && !(place.freshness?.yes7d ?? 0);
}

/** Show a "Needs a check" tag: flagged by users or the source, or just old. */
export function needsCheck(place: Place, now: Date) {
  const s = place.freshness?.status;
  return s === 'reported' || s === 'changed' || isStale(place, now);
}

/** "just now", "12 min ago", "3h ago", "2 days ago". */
export function formatUpdatedAgo(iso: string, now: Date) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const min = Math.floor((now.getTime() - t) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 day ago' : `${d} days ago`;
}

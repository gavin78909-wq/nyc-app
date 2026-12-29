// Deal rules: how good a deal is (tiers), which chip it matches, whether it's
// running at a given time, and the words/labels shown for it.
//
// No React Native or runtime imports here (only types), so `npm run test:app`
// can run this file in plain Node. src/lib/deals.ts re-exports all of it.

import type { Category, DealItem, DealKind, DealWindow, Place } from '../data/deals';

// ─────────────────────────── Categories ───────────────────────────

/** Missing category = happy hour (every place before Dec 2026 was one). */
export function categoryOf(place: Pick<Place, 'category'>): Category {
  return place.category ?? 'happy-hour';
}

export const CATEGORY_LABEL: Record<Category, string> = {
  'happy-hour': 'Happy hour',
  free: 'Free',
  'cheap-eats': 'Cheap eats',
  'all-day': 'Cheap all day',
};

// ─────────────────────────── The premise ───────────────────────────

/**
 * Gavin's rule (Dec 20 2026): the whole app is beer for $5 or less and
 * cocktails for $10 or less. Only places with at least one of those are on
 * the map, and pins/rankings only use those drinks. Other items (wine, food)
 * still show on the details screen.
 */
export const MAX_BEER = 5;
export const MAX_COCKTAIL = 10;

/** Categories shown on the map. Free nights and cheap eats are kept in the
 *  data but hidden; add them back here to show them again. */
export const MAP_CATEGORIES: Category[] = ['happy-hour', 'all-day'];

export function isCheapBeer(item: DealItem) {
  return item.kind === 'beer' && item.price !== undefined && item.price <= MAX_BEER;
}

/** Cocktails and well/house mixed drinks count as cocktails. */
export function isCheapCocktail(item: DealItem) {
  return (
    (item.kind === 'cocktail' || item.kind === 'well') && item.price !== undefined && item.price <= MAX_COCKTAIL
  );
}

export const isCheapDrink = (item: DealItem) => isCheapBeer(item) || isCheapCocktail(item);

/** Does this place belong on the map? */
export function isOnMap(place: Pick<Place, 'category' | 'items'>) {
  return MAP_CATEGORIES.includes(categoryOf(place)) && place.items.some(isCheapDrink);
}

// ─────────────────────────── Tiers ───────────────────────────

export type Tier = 'steal' | 'great' | 'good' | 'deal';

export const TIER_LABEL: Record<Tier, string> = {
  steal: 'Super deal',
  great: 'Great deal',
  good: 'Good deal',
  deal: 'Deal',
};

const TIER_ORDER: Tier[] = ['steal', 'great', 'good', 'deal'];

type Cutoff = { steal: number; great: number; good: number; strict: boolean };

/**
 * Gavin's rule: a "Super deal" (tier 'steal') is beer UNDER $5 ($5 is Great), and cocktails under $8.
 * The map only shows beer ≤ $5 and cocktails ≤ $10 (see MAX_BEER / MAX_COCKTAIL).
 * Change these numbers to re-rank everything.
 */
const CUTOFFS: Record<DealKind, Cutoff> = {
  // strict: steal means strictly under the number (e.g. "under $8")
  cocktail: { steal: 8, great: 10, good: 12, strict: true },
  beer: { steal: 5, great: 6, good: 8, strict: true },
  combo: { steal: 8, great: 9, good: 10, strict: true },
  wine: { steal: 7, great: 9, good: 12, strict: true },
  well: { steal: 6, great: 7, good: 8, strict: true },
  oysters: { steal: 1.5, great: 2, good: 3, strict: false },
  food: { steal: 6, great: 10, good: 15, strict: false },
  // Paid entry only. Free (price 0) and pay-what-you-wish (no price) are
  // handled in tierFor before these are used.
  admission: { steal: 0, great: 0, good: 10, strict: false },
};

/** A meal at a cheap-eats place is judged on its own scale, not as bar food. */
const CHEAP_EATS_FOOD: Cutoff = { steal: 5, great: 8, good: 10, strict: false };

function cutoffFor(item: DealItem, category: Category): Cutoff {
  if (category === 'cheap-eats' && item.kind === 'food') return CHEAP_EATS_FOOD;
  return CUTOFFS[item.kind];
}

/**
 * How good one item is. Pass the place's category: food at a cheap-eats
 * place uses the meal scale ($5 steal, $8 great, $10 good).
 * Admission: free = steal, pay-what-you-wish (no price) = great, ≤ $10 = good.
 */
export function tierFor(item: DealItem, category: Category = 'happy-hour'): Tier {
  if (item.kind === 'admission' && item.price === undefined) return 'great';
  if (item.price === undefined) return 'deal';
  if (item.kind === 'admission' && item.price === 0) return 'steal';
  const c = cutoffFor(item, category);
  const p = item.price;
  if (c.strict ? p < c.steal : p <= c.steal) return 'steal';
  if (p <= c.great) return 'great';
  if (p <= c.good) return 'good';
  return 'deal';
}

/** Lower is better. Sorts by tier, then by how far under the cutoff it is. */
export function itemScore(item: DealItem, category: Category = 'happy-hour'): number {
  const t = TIER_ORDER.indexOf(tierFor(item, category));
  const ratio =
    item.price === undefined
      ? item.kind === 'admission'
        ? 0 // pay what you wish: top of "great"
        : 1
      : item.price / Math.max(cutoffFor(item, category).good, 1);
  return t + Math.min(ratio, 0.99);
}

// ─────────────────────────── Filters (chips) ───────────────────────────

export type Filter = 'best' | 'free' | 'cheap-eats' | 'cocktails' | 'beer' | 'wine' | 'food' | 'oysters';

/** The Filters sheet. */
export type Filters = {
  drink: 'best' | 'beer' | 'cocktails'; // 'best' = both
  superOnly: boolean;
  sort: 'best' | 'near' | 'ending';
};
export const NO_FILTERS: Filters = { drink: 'best', superOnly: false, sort: 'best' };

/** How many filters are on, for the button. */
export const filterCount = (f: Filters) => Number(f.drink !== 'best') + Number(f.superOnly) + Number(f.sort !== 'best');

/** What the map chips match: only drinks under the caps. */
export function matchesMapFilter(item: DealItem, filter: Filter) {
  if (filter === 'beer') return isCheapBeer(item);
  if (filter === 'cocktails') return isCheapCocktail(item);
  return isCheapDrink(item);
}

/** Drink/food chips: which item kinds they match at a happy hour. */
const HAPPY_HOUR_KINDS: Partial<Record<Filter, DealKind[]>> = {
  cocktails: ['cocktail', 'well'],
  beer: ['beer', 'combo'],
  wine: ['wine'],
  food: ['food', 'combo'],
  oysters: ['oysters'],
};

/**
 * Does this item (at a place of this category) match the chip?
 *  best        everything, ranked together
 *  free        every item at a free place
 *  cheap-eats  every item at a cheap-eats place
 *  food        happy-hour food AND cheap-eats food
 *  drinks/oysters  happy hours only
 */
export function matchesFilter(item: DealItem, filter: Filter, category: Category = 'happy-hour') {
  switch (filter) {
    case 'best':
      return true;
    case 'free':
      return category === 'free';
    case 'cheap-eats':
      return category === 'cheap-eats';
    case 'food':
      if (category === 'cheap-eats') return item.kind === 'food' || item.kind === 'combo';
      break;
  }
  return (category === 'happy-hour' || category === 'all-day') && (HAPPY_HOUR_KINDS[filter]?.includes(item.kind) ?? false);
}

// ─────────────────────────── Time ───────────────────────────

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Does the window run on this calendar day (weekday, and week of month if set)? */
export function onDay(w: DealWindow, date: Date): boolean {
  if (!w.days.includes(date.getDay())) return false;
  return !w.weeks || w.weeks.includes(Math.ceil(date.getDate() / 7));
}

/**
 * If the window covers `at`, returns when it started and ends. Handles windows
 * that run past midnight (e.g. 10 PM to 2 AM counts on the night it started).
 */
function windowSpan(w: DealWindow, at: Date): { startsAt: Date; endsAt: Date } | undefined {
  const now = at.getHours() * 60 + at.getMinutes();
  const start = toMin(w.start);
  let end = toMin(w.end);
  if (end <= start) end += 24 * 60; // crosses midnight

  // Started today?
  if (onDay(w, at) && now >= start && now < end) {
    return { startsAt: addMinutes(at, start - now), endsAt: addMinutes(at, end - now) };
  }
  // Started yesterday and still going after midnight?
  const yesterday = new Date(at);
  yesterday.setDate(yesterday.getDate() - 1);
  if (end > 24 * 60 && onDay(w, yesterday) && now + 24 * 60 < end) {
    const since = now + 24 * 60;
    return { startsAt: addMinutes(at, start - since), endsAt: addMinutes(at, end - since) };
  }
  return undefined;
}

/** When this item's own hours cover `at`, or undefined if they don't. Most items have none. */
function itemSpan(i: DealItem, at: Date) {
  return i.start && i.end ? windowSpan({ days: [0, 1, 2, 3, 4, 5, 6], start: i.start, end: i.end }, at) : undefined;
}

/** Is it sold at this time of day? Yes, unless it has its own hours and they don't cover it. */
export const soldAt = (i: DealItem, at: Date) => !i.start || !i.end || !!itemSpan(i, at);

/** When this drink stops: the end of the window, or of its own hours if that's sooner. */
export function itemEndsAt(i: DealItem, windowEndsAt: Date, at: Date) {
  const own = itemSpan(i, at)?.endsAt;
  return own && own < windowEndsAt ? own : windowEndsAt;
}

function addMinutes(d: Date, min: number) {
  const out = new Date(d);
  out.setSeconds(0, 0);
  out.setMinutes(out.getMinutes() + min);
  return out;
}

export type ActiveDeal = {
  place: Place;
  /** When the current window started and ends. */
  startsAt: Date;
  endsAt: Date;
  /** Items running right now, best first. */
  items: DealItem[];
  /** Best item for the chosen filter. */
  best: DealItem;
  tier: Tier;
};

/**
 * Is this place on at `at` (happy hour running, free window open, or the
 * cheap-eats place open)? Returns details if so.
 */
export function activeDeal(
  place: Place,
  at: Date,
  filter: Filter = 'best',
  /** true = the map's rule: only beer ≤ $5 / cocktails ≤ $10 count. */
  premise = false,
): ActiveDeal | undefined {
  let span: { startsAt: Date; endsAt: Date } | undefined;
  for (const w of place.windows) {
    const s = windowSpan(w, at);
    if (s && (!span || s.endsAt > span.endsAt)) span = s;
  }
  if (!span) return undefined;

  const cat = categoryOf(place);
  // The night it started, so Friday's drinks still show at 1 AM Saturday.
  const day = span.startsAt.getDay();
  const items = place.items
    .filter((i) => (!i.days || i.days.includes(day)) && soldAt(i, at))
    .sort((a, b) => itemScore(a, cat) - itemScore(b, cat));
  const matching = items.filter((i) => (premise ? matchesMapFilter(i, filter) : matchesFilter(i, filter, cat)));
  if (matching.length === 0) return undefined;

  // On "Best deals" at a happy hour, drinks win ties over food: food counts
  // about a tier and a half lower. (Cheap eats are all food, so no penalty.)
  const penalty = (i: DealItem) => (filter === 'best' && cat === 'happy-hour' && i.kind === 'food' ? 1.5 : 0);
  const pick = (i: DealItem) => itemScore(i, cat) + penalty(i);
  const best = [...matching].sort((a, b) => pick(a) - pick(b))[0];
  return { place, ...span, items, best, tier: tierFor(best, cat) };
}

/**
 * Makes typed words and names comparable: "Rudy’s" (how an iPhone types it),
 * "Rudy's" and "rudys" are the same, and so are "Café" and "cafe".
 */
export function searchable(text: string) {
  const known = searchableCache.get(text);
  if (known !== undefined) return known;
  const out = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘`]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    // "St. Marks" is "st marks", but "$4.50" keeps its dot.
    .replace(/\.(?!\d)/g, '')
    .replace(/[^a-z0-9$.]+/g, ' ')
    .trim();
  if (searchableCache.size > 10000) searchableCache.clear();
  searchableCache.set(text, out);
  return out;
}
/** Every letter typed compares against every bar and drink, so each is only worked out once. */
const searchableCache = new Map<string, string>();

/**
 * The drinks (or food) on `items` that a search names, best first. Searching
 * "margarita" should show the margarita and its price, not the bar's cheapest beer.
 */
export function itemsNamed(items: DealItem[], query: string, category: Category = 'happy-hour'): DealItem[] {
  const q = searchable(query);
  if (!q) return [];
  const priced = items.filter((i) => i.price !== undefined);
  let found = priced.filter((i) => searchable(i.label).includes(q) || i.kind.includes(q));
  if (!found.length && /[a-z]{3}s$/.test(q)) {
    // "margaritas" should find a margarita, but only as a whole word: "fries" isn't "fried".
    const one = q.slice(0, -1);
    found = priced.filter((i) => `${searchable(i.label)} `.includes(`${one} `) || i.kind === one);
  }
  return found.sort((a, b) => itemScore(a, category) - itemScore(b, category));
}

/** How much of the current window is left, 1 = just started, 0 = over. */
export function shareLeft(a: Pick<ActiveDeal, 'startsAt' | 'endsAt'>, at: Date) {
  const total = a.endsAt.getTime() - a.startsAt.getTime();
  return total <= 0 ? 0 : Math.max(0, Math.min(1, (a.endsAt.getTime() - at.getTime()) / total));
}

/** Items sold on this weekday. */
export const itemsOn = (place: Place, day: Date) =>
  place.items.filter((i) => !i.days || i.days.includes(day.getDay()));

/**
 * The drink to show for a place: the best one that passes the filters. If the
 * search named a drink (and not the bar), it has to be that drink.
 */
export function bestMatch(items: DealItem[], f: Pick<Filters, 'drink' | 'superOnly'>, query = ''): DealItem | undefined {
  const pool = query ? itemsNamed(items, query) : items.filter(isCheapDrink);
  return pool
    .filter((i) => (f.drink === 'best' || matchesMapFilter(i, f.drink)) && (!f.superOnly || tierFor(i) === 'steal'))
    .sort((a, b) => itemScore(a) - itemScore(b))[0];
}

export type NightDeal = { place: Place; startsAt: Date; endsAt: Date; best: DealItem };

/** A night runs from 6 AM to 6 AM, so a 2 AM deal belongs to the night before. */
const NIGHT_START_MIN = 6 * 60;

/** The deals a place has on that night (`day` is any time that day), earliest first. */
export function dealsOnNight(place: Place, day: Date): NightDeal[] {
  const deals: NightDeal[] = [];
  for (const offset of [0, 1]) {
    const date = new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset);
    const items = itemsOn(place, date);
    for (const w of place.windows) {
      const [start, end] = [toMin(w.start), toMin(w.end)];
      if (!onDay(w, date) || start < NIGHT_START_MIN !== (offset === 1)) continue;
      const at = (min: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, min);
      const windowEnds = at(end <= start ? end + 24 * 60 : end);
      // The first moment in the window with a cheap drink: usually its start.
      const moments = [start, ...items.flatMap((i) => (i.start && toMin(i.start) > start ? [toMin(i.start)] : []))];
      for (const startsAt of moments.sort((a, b) => a - b).map(at)) {
        const best = startsAt < windowEnds && bestMatch(items.filter((i) => soldAt(i, startsAt)), NO_FILTERS);
        if (!best) continue;
        deals.push({ place, best, startsAt, endsAt: itemEndsAt(best, windowEnds, startsAt) });
        break;
      }
    }
  }
  return deals.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** That night's deal, if any. With more than one, it's the first that isn't over by `now`. */
export function dealOnNight(place: Place, day: Date, now: Date): NightDeal | undefined {
  const deals = dealsOnNight(place, day);
  return deals.find((d) => d.endsAt > now) ?? deals.at(-1);
}

/**
 * Next time this place's window starts, or a drink with its own hours does,
 * within about 5 weeks (monthly windows).
 */
export function nextStart(place: Place, from: Date): Date | undefined {
  let best: Date | undefined;
  for (let offset = 0; offset < 36; offset++) {
    const d = new Date(from);
    d.setDate(d.getDate() + offset);
    for (const w of place.windows) {
      if (!onDay(w, d)) continue;
      const s = new Date(d);
      const m = toMin(w.start);
      s.setHours(Math.floor(m / 60), m % 60, 0, 0);
      if (s > from && (!best || s < best)) best = s;
    }
    for (const i of itemsOn(place, d)) {
      if (!i.start) continue;
      const s = new Date(d);
      const m = toMin(i.start);
      s.setHours(Math.floor(m / 60), m % 60, 0, 0);
      if (s > from && (!best || s < best) && place.windows.some((w) => windowSpan(w, s))) best = s;
    }
    if (best) return best;
  }
  return best;
}

export function formatTime(d: Date) {
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return m === 0 ? `${h} ${ampm}` : `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

/** "Happy hour until 7 PM" / "Free until 9 PM" / "Open until 10 PM". */
export function untilText(category: Category, endsAt: Date) {
  const lead =
    category === 'free' ? 'Free' : category === 'cheap-eats' || category === 'all-day' ? 'Open' : 'Happy hour';
  return `${lead} until ${formatTime(endsAt)}`;
}

/** "Not on at 3 PM" / "Not free at 3 PM" / "Closed at 3 AM". */
export function offText(category: Category, at: Date) {
  const lead =
    category === 'free' ? 'Not free' : category === 'cheap-eats' || category === 'all-day' ? 'Closed' : 'Not on';
  return `${lead} at ${formatTime(at)}`;
}

/** "next starts" / "free again" / "opens", before a day and time. */
export function nextText(category: Category) {
  return category === 'free'
    ? 'free again'
    : category === 'cheap-eats' || category === 'all-day'
      ? 'opens'
      : 'next starts';
}

export function formatDuration(minutes: number) {
  // Rounded first, or 59.7 would read "60 min" and 119.7 "1 h 60 min".
  const min = Math.max(1, Math.round(minutes));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Mon to Fri 4 to 7 PM" style summary of all windows. */
export function describeWindows(windows: DealWindow[]) {
  return windows
    .map((w) => `${describeDays(w.days)} ${prettyHHMM(w.start)} to ${prettyHHMM(w.end)}`)
    .join(' · ');
}

function describeDays(days: number[]) {
  const s = [...days].sort();
  if (s.length === 7) return 'Daily';
  if (s.join() === '1,2,3,4,5') return 'Mon to Fri';
  if (s.join() === '0,6') return 'Sat and Sun';
  // Consecutive run?
  const run = s.every((d, i) => i === 0 || d === s[i - 1] + 1);
  if (run && s.length > 2) return `${DAY_NAMES[s[0]]} to ${DAY_NAMES[s[s.length - 1]]}`;
  return s.map((d) => DAY_NAMES[d]).join(', ');
}

/** "4 PM to 7 PM" for one window. */
export const windowHours = (w: DealWindow) => `${prettyHHMM(w.start)} to ${prettyHHMM(w.end)}`;

function prettyHHMM(hhmm: string) {
  const m = toMin(hhmm) % (24 * 60);
  const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
  if (m === 0) return 'midnight';
  return formatTime(d);
}

/** "$5", "$4.50", "Free", "PWYW" (pay-what-you-wish admission), or "" (no price). */
export function formatPrice(item: DealItem) {
  if (item.price === undefined) return item.kind === 'admission' ? 'PWYW' : '';
  if (item.price === 0) return 'Free';
  return Number.isInteger(item.price) ? `$${item.price}` : `$${item.price.toFixed(2)}`;
}

const NOUN: Record<DealKind, string> = {
  cocktail: 'cocktail',
  well: 'mixed drink',
  beer: 'beer',
  wine: 'wine',
  combo: 'combo',
  oysters: 'oysters',
  food: 'food',
  admission: 'entry',
};

/** Label for the picked pin, like "$5 beer". */
export function pinLabel(item: DealItem) {
  const p = formatPrice(item);
  return p ? `${p} ${NOUN[item.kind]}` : 'Deal';
}

/** The price in $5 bills: "One Abe, $1 back". Nothing for food, wine or free things. */
export function abesFor(item: DealItem) {
  if (!item.price || !isCheapDrink(item)) return undefined;
  const one = item.price <= 5;
  const back = (one ? 5 : 10) - item.price;
  return {
    title: (one ? 'One Abe' : 'Two Abes') + (back ? `, ${formatPrice({ ...item, price: back })} back` : ''),
    text: `${one ? 'A $5 bill covers' : 'Two $5 bills cover'} a ${NOUN[item.kind]} before tip.`,
  };
}

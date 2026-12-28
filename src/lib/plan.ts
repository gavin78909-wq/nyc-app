// A night out, bar by bar: when you'd get to each one, whether its deal is
// still on by then, and which bars make a good night. No React Native imports,
// so it can be tested in Node.

import type { DealItem, Place } from '../data/deals';
import { NO_FILTERS, activeDeal, bestMatch, dealsOnNight, itemEndsAt, itemScore, matchesMapFilter } from './dealCore.ts';
import { type LatLng, distanceMeters, travelMinutes } from './geo.ts';
import { dayOf, nightOf } from './nights.ts';
import { TIMES, dayFor, minutesFor, timeOnDay } from './times.ts';

export type PlanDrink = 'best' | 'beer' | 'cocktails';

export type NightPlan = {
  /** "YYYY-MM-DD", see nights.ts. */
  night: string;
  /** The bars, in the order you'll go. */
  ids: string[];
  /** When you get to the first one, in minutes from midnight. 1 AM is 25 * 60. */
  start?: number;
  /** What you're drinking. Missing = either. */
  drink?: PlanDrink;
};

/** About how long people stay at each bar. */
export const STAY_MIN = 60;
export const DEFAULT_START = 18 * 60;
/** Longer than this on foot and it's the subway. */
const MAX_WALK = 20;

export type PlanStop = {
  place: Place;
  arrive: Date;
  /** How you get there from the stop before. Missing on the first one. */
  hop?: { min: number; walk: boolean };
  /** Minutes to fill before the deal starts, if you'd be early. */
  wait: number;
  /** The drink to get, and when it stops being cheap. Missing when nothing's cheap by then. */
  best?: DealItem;
  until?: Date;
  /** For a stop with no deal: when that night's last one ended, if there was one. */
  ended?: Date;
};

const addMin = (d: Date, min: number) => new Date(d.getTime() + min * 60000);
const minutesBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60000;

export function hopBetween(from: LatLng, to: LatLng) {
  const t = travelMinutes(from, to);
  const walk = t.walk <= MAX_WALK || t.walk <= t.transit;
  return { min: Math.max(1, Math.round(walk ? t.walk : t.transit)), walk };
}

/** The cheap drink to get there at that moment: the kind you're after, or whatever they have. */
function drinkAt(place: Place, at: Date, drink: PlanDrink, strict = false) {
  const on = activeDeal(place, at, 'best', true);
  if (!on) return undefined;
  const best = bestMatch(on.items, { ...NO_FILTERS, drink }) ?? (strict ? undefined : bestMatch(on.items, NO_FILTERS));
  return best && { best, until: itemEndsAt(best, on.endsAt, at) };
}

/** One stop, for someone who could be there at `ready`. */
function stopAt(place: Place, ready: Date, hop: PlanStop['hop'], day: Date, drink: PlanDrink, strict = false): PlanStop {
  const now = drinkAt(place, ready, drink, strict);
  if (now) return { place, arrive: ready, hop, wait: 0, ...now };
  const deals = dealsOnNight(place, day);
  for (const d of deals) {
    const later = d.startsAt > ready && drinkAt(place, d.startsAt, drink, strict);
    if (later) return { place, arrive: d.startsAt, hop, wait: Math.round(minutesBetween(ready, d.startsAt)), ...later };
  }
  return { place, arrive: ready, hop, wait: 0, ended: deals.at(-1)?.endsAt };
}

function nextStop(before: PlanStop, place: Place, day: Date, drink: PlanDrink, strict = false) {
  const hop = hopBetween(before.place, place);
  // To the next 5 minutes: "7:06 PM" would sound surer than it is.
  const ready = addMin(before.arrive, Math.ceil((STAY_MIN + hop.min) / 5) * 5);
  return stopAt(place, ready, hop, day, drink, strict);
}

/** The whole night: `places` in order, starting at the plan's time. */
export function schedule(plan: Pick<NightPlan, 'night' | 'start' | 'drink'>, places: Place[]): PlanStop[] {
  const day = dayOf(plan.night);
  const out: PlanStop[] = [];
  for (const p of places) {
    const before = out.at(-1);
    out.push(
      before
        ? nextStop(before, p, day, plan.drink ?? 'best')
        : stopAt(p, timeOnDay(day, plan.start ?? DEFAULT_START), undefined, day, plan.drink ?? 'best'),
    );
  }
  return out;
}

/** Lower is better: missed deals first, then time spent waiting and on the way. */
const trouble = (stops: PlanStop[]) => stops.reduce((n, s) => n + (s.best ? 0 : 1000) + s.wait + (s.hop?.min ?? 0), 0);

/** Puts a bar where it fits the night best, keeping the others in order. */
export function insertStop(plan: NightPlan, place: Place, byId: Map<string, Place>): string[] {
  const at = (ids: string[]) => ids.flatMap((id) => (id === place.id ? place : (byId.get(id) ?? [])));
  let best = [...plan.ids, place.id];
  let least = trouble(schedule(plan, at(best)));
  for (let i = plan.ids.length - 1; i >= 0; i--) {
    const ids = [...plan.ids.slice(0, i), place.id, ...plan.ids.slice(i)];
    const n = trouble(schedule(plan, at(ids)));
    if (n < least) [best, least] = [ids, n];
  }
  return best;
}

/** The same bars in a better order, if there's one that catches more deals or saves a long wait. */
export function betterOrder(plan: NightPlan, byId: Map<string, Place>): string[] | undefined {
  const places = plan.ids.flatMap((id) => byId.get(id) ?? []);
  const lost = (stops: PlanStop[]) => stops.reduce((n, s) => n + (s.best ? s.wait : 1000), 0);
  const now = lost(schedule(plan, places));
  if (now <= MAX_WAIT) return undefined;
  // The ones that end first go in first.
  const day = dayOf(plan.night);
  const end = (p: Place) => dealsOnNight(p, day).at(-1)?.endsAt.getTime() ?? Infinity;
  let ids: string[] = [];
  for (const p of [...places].sort((a, b) => end(a) - end(b))) ids = insertStop({ ...plan, ids }, p, byId);
  return lost(schedule(plan, ids.map((id) => byId.get(id)!))) < now - MAX_WAIT ? ids : undefined;
}

/** The night and start for a plan that begins with this bar: the time you picked, or when its deal is on. */
export function startFor(place: Place, at: Date, picked: boolean): { night: string; start: number } {
  const night = nightOf(at);
  const day = dayOf(night);
  const fromMidnight = (d: Date) => Math.round(minutesBetween(timeOnDay(day, 0), d));
  const soonest = Math.ceil(fromMidnight(at) / 30) * 30;
  if (picked) return { night, start: soonest };
  const deal = dealsOnNight(place, day).find((d) => d.endsAt > at);
  if (!deal) return { night, start: Math.max(soonest, DEFAULT_START) };
  // 6 PM if it's on then, or the closest time that leaves an hour there.
  const last = Math.max(fromMidnight(deal.startsAt), fromMidnight(deal.endsAt) - STAY_MIN);
  const start = Math.min(Math.max(DEFAULT_START, fromMidnight(deal.startsAt)), last);
  return { night, start: Math.max(start, soonest) };
}

/**
 * Plans saved before they had a start time: puts the bars in order and starts
 * when that means the least waiting, as close to 6 PM as it can.
 */
export function withStart(plan: NightPlan, byId: Map<string, Place>): NightPlan {
  if (plan.start !== undefined || !plan.ids.length) return plan;
  const day = dayOf(plan.night);
  const ends = (p: Place) => dealsOnNight(p, day)[0]?.endsAt.getTime() ?? Infinity;
  const places = plan.ids.flatMap((id) => byId.get(id) ?? []).sort((a, b) => ends(a) - ends(b));
  if (!places.length) return plan;
  let best = plan;
  let least = Infinity;
  for (const start of TIMES) {
    let p: NightPlan = { ...plan, start, ids: [] };
    for (const place of places) p = { ...p, ids: insertStop(p, place, byId) };
    const n = trouble(schedule(p, p.ids.map((id) => byId.get(id)!))) + Math.abs(start - DEFAULT_START) / 10;
    if (n < least) [best, least] = [p, n];
  }
  return best;
}

/** What a new plan starts out with: 6 PM tonight, or now if it's later than that. */
export function defaultTime(now: Date): Date {
  const m = Math.ceil(minutesFor(now) / 30) * 30;
  const day = dayFor(now);
  if (m <= TIMES[TIMES.length - 1] - STAY_MIN) return timeOnDay(day, Math.max(m, DEFAULT_START));
  day.setDate(day.getDate() + 1);
  return timeOnDay(day, DEFAULT_START);
}

// ─────────────────────────── Picking the bars ───────────────────────────

export type Option = PlanStop & { score: number };

type Taste = {
  drink: PlanDrink;
  /** Bars you like, which win over ones that are about as good. */
  saved?: string[];
  /** Bars to leave for last: ones you've just been shown. */
  seen?: Set<string>;
  /** Prices nobody has confirmed in a while. */
  unsure?: (p: Place) => boolean;
};

/** Lower is better. A price tier counts as much as a 10 minute walk, and the subway costs one more. */
function scoreOf(s: PlanStop, t: Taste): number {
  const left = minutesBetween(s.arrive, s.until!);
  return (
    itemScore(s.best!) +
    (s.hop ? s.hop.min / 10 + (s.hop.walk ? 0 : 1) : 0) +
    s.wait / 15 +
    (left < 45 ? 1 : 0) +
    (t.unsure?.(s.place) ? 1 : 0) +
    (t.seen?.has(s.place.id) ? 3 : 0) -
    (t.saved?.includes(s.place.id) ? 0.75 : 0)
  );
}

/** Less time than this and it's not worth going in. */
const MIN_LEFT = 20;
const MAX_WAIT = 30;
const worthIt = (s: PlanStop, drink: PlanDrink) =>
  !!s.best && (drink === 'best' || matchesMapFilter(s.best, drink)) && s.wait <= MAX_WAIT && minutesBetween(s.arrive, s.until!) >= MIN_LEFT;

/** Bars with something cheap when you'd get there from `before` (or at the start), best first. */
export function optionsAfter(
  before: PlanStop | undefined,
  plan: Pick<NightPlan, 'night' | 'start'>,
  places: Place[],
  taste: Taste,
  maxHop = Infinity,
): Option[] {
  const day = dayOf(plan.night);
  const out: Option[] = [];
  for (const p of places) {
    // Checked first because it's much quicker than working out the deal.
    if (before && hopBetween(before.place, p).min > maxHop) continue;
    const s = before
      ? nextStop(before, p, day, taste.drink, true)
      : stopAt(p, timeOnDay(day, plan.start ?? DEFAULT_START), undefined, day, taste.drink, true);
    if (worthIt(s, taste.drink)) out.push({ ...s, score: scoreOf(s, taste) });
  }
  return out.sort((a, b) => a.score - b.score);
}

/** Bars you can walk to from there. */
export const NEAR_M = 1200;
/** Between bars, a walk nobody minds. */
const EASY_HOP = 12;
const KEEP = 12;

/**
 * Picks a night: a first bar out of `first`, then ones an easy walk apart,
 * each with its deal still on when you get there. Can come back shorter than
 * asked when there aren't enough.
 */
export function buildNight(
  plan: Pick<NightPlan, 'night' | 'start'>,
  first: Place[],
  all: Place[],
  stops: number,
  taste: Taste,
): string[] {
  type Night = { stops: Option[]; score: number };
  let nights: Night[] = optionsAfter(undefined, plan, first, taste)
    .slice(0, KEEP * 2)
    .map((o) => ({ stops: [o], score: o.score }));
  // Look a few nights wide, since the best first bar can be far from the next one.
  for (let n = 1; n < stops; n++) {
    const longer = nights.flatMap(({ stops, score }) =>
      optionsAfter(stops.at(-1), plan, all, taste, EASY_HOP)
        .filter((o) => !stops.some((s) => s.place.id === o.place.id))
        .map((o) => ({ ...o, score: o.score + walkBack(stops, o.place) / 3 }))
        .sort((a, b) => a.score - b.score)
        .slice(0, 6)
        .map((o) => ({ stops: [...stops, o], score: score + o.score })),
    );
    if (!longer.length) break;
    nights = longer.sort((a, b) => a.score - b.score).slice(0, KEEP);
  }
  return nights[0] ? shortestWay(plan, first, nights[0].stops.map((s) => s.place), taste) : [];
}

/** Minutes you'd walk back past where you've been: how much closer it was to an earlier stop. */
function walkBack(stops: PlanStop[], to: Place): number {
  const now = hopBetween(stops[stops.length - 1].place, to).min;
  return Math.max(0, ...stops.slice(0, -1).map((s) => now - hopBetween(s.place, to).min));
}

/** The same bars with the least walking, as long as every deal is still on. */
function shortestWay(plan: Pick<NightPlan, 'night' | 'start'>, first: Place[], places: Place[], taste: Taste): string[] {
  const starts = new Set(first.map((p) => p.id));
  const walk = (stops: PlanStop[]) => stops.reduce((n, s) => n + (s.hop?.min ?? 0), 0);
  let best = places;
  let least = walk(schedule({ ...plan, drink: taste.drink }, places));
  for (const order of ordersOf(places)) {
    if (!starts.has(order[0].id)) continue;
    const stops = schedule({ ...plan, drink: taste.drink }, order);
    if (stops.every((s) => worthIt(s, taste.drink)) && walk(stops) < least) [best, least] = [order, walk(stops)];
  }
  return best.map((p) => p.id);
}

/** Every order they can go in. Four bars have 24. */
const ordersOf = (places: Place[]): Place[][] =>
  places.length < 2 ? [places] : places.flatMap((p, i) => ordersOf(places.filter((_, j) => j !== i)).map((rest) => [p, ...rest]));

export const nearTo = (from: LatLng, places: Place[]) => places.filter((p) => distanceMeters(from, p) <= NEAR_M);

/** One drink at each stop. */
export const costOf = (stops: PlanStop[]) => stops.reduce((sum, s) => sum + (s.best?.price ?? 0), 0);

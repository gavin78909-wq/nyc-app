// Turns a bar into a card: its best drink that passes the filters, and the
// deal that's on at `at`, or the next one.

import { AREA_LABEL, DealItem, Place } from '../data/deals';
import {
  CATEGORY_LABEL,
  Filters,
  NO_FILTERS,
  activeDeal,
  bestMatch,
  categoryOf,
  itemsOn,
  nextStart,
  shareLeft,
  travelMinutes,
} from './deals';
import type { LatLng } from './geo';

export type Travel = { transitMin?: number; walkMin?: number };

export type BarRow = Travel & {
  place: Place;
  /** The drink to lead with. */
  best: DealItem;
  startsAt: Date;
  /** Missing when it hasn't started. */
  endsAt?: Date;
  /** Beer left in the glass, 0 to 1. */
  left: number;
};

/** The search names the bar itself, its neighborhood, or "happy hour". */
function matchesPlace(p: Place, q: string) {
  return (
    p.name.toLowerCase().includes(q) ||
    AREA_LABEL[p.area].toLowerCase().includes(q) ||
    CATEGORY_LABEL[categoryOf(p)].toLowerCase().includes(q)
  );
}

export function rowFor(place: Place, at: Date, me?: LatLng, filters: Filters = NO_FILTERS, query = ''): BarRow | undefined {
  const q = query.trim().toLowerCase();
  // A search that isn't about the bar has to name one of its drinks.
  const drink = q && !matchesPlace(place, q) ? q : '';
  const t = me ? travelMinutes(me, place) : undefined;
  const travel = { transitMin: t?.transit, walkMin: t?.walk };

  const on = activeDeal(place, at, 'best', true);
  const best = on && bestMatch(on.items, filters, drink);
  if (on && best) return { place, best, startsAt: on.startsAt, endsAt: on.endsAt, left: shareLeft(on, at), ...travel };

  // Some drinks are only sold on some days, so the very next start may not have one.
  let startsAt = nextStart(place, at);
  for (let tries = 0; startsAt && tries < 14; tries++) {
    const next = bestMatch(itemsOn(place, startsAt), filters, drink);
    if (next) return { place, best: next, startsAt, left: 0, ...travel };
    startsAt = nextStart(place, startsAt);
  }
  return undefined;
}

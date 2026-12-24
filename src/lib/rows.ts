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
  itemEndsAt,
  itemsOn,
  nextStart,
  searchable,
  shareLeft,
  soldAt,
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
    searchable(p.name).includes(q) ||
    searchable(AREA_LABEL[p.area]).includes(q) ||
    searchable(CATEGORY_LABEL[categoryOf(p)]).includes(q)
  );
}

export function rowFor(place: Place, at: Date, me?: LatLng, filters: Filters = NO_FILTERS, query = ''): BarRow | undefined {
  const q = searchable(query);
  // Only symbols, or letters no bar here uses: nothing matches, not everything.
  if (!q && query.trim()) return undefined;
  // A search that isn't about the bar has to name one of its drinks.
  const drink = q && !matchesPlace(place, q) ? q : '';
  const t = me ? travelMinutes(me, place) : undefined;
  const travel = { transitMin: t?.transit, walkMin: t?.walk };

  const on = activeDeal(place, at, 'best', true);
  const best = on && bestMatch(on.items, filters, drink);
  if (on && best) {
    const span = { startsAt: on.startsAt, endsAt: itemEndsAt(best, on.endsAt, at) };
    return { place, best, ...span, left: shareLeft(span, at), ...travel };
  }

  // Some drinks are only sold on some days, so the very next start may not have one.
  let startsAt = nextStart(place, at);
  for (let tries = 0; startsAt && tries < 14; tries++) {
    const when = startsAt;
    const next = bestMatch(itemsOn(place, when).filter((i) => soldAt(i, when)), filters, drink);
    if (next) return { place, best: next, startsAt, left: 0, ...travel };
    startsAt = nextStart(place, startsAt);
  }
  return undefined;
}

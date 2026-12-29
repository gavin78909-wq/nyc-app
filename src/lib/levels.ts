// How a neighborhood "lights up". Rules come from the concept doc:
//   Unvisited: 0 check-ins
//   Spark:     1 check-in
//   Regular:   3 check-ins at 3 different spots
//   Local:     check-ins at 6 different spots, so going back to the same bar
//              doesn't count (the doc also asked for 2 categories, but the
//              map now only has cheap drinks)

import type { CheckIn } from './checkins';

export type Level = 'unvisited' | 'spark' | 'regular' | 'local';

export const LEVEL_LABEL: Record<Level, string> = {
  unvisited: 'Unvisited',
  spark: 'Spark',
  regular: 'Regular',
  local: 'Local',
};

export function levelFor(checkIns: CheckIn[]): Level {
  if (checkIns.length === 0) return 'unvisited';
  const spots = new Set(checkIns.map((c) => c.spotId)).size;
  if (spots >= 6) return 'local';
  if (spots >= 3) return 'regular';
  return 'spark';
}

/** What it takes to reach the next level, or undefined at the top. */
export function toNextLevel(checkIns: CheckIn[]): string | undefined {
  const level = levelFor(checkIns);
  if (level === 'local') return undefined;
  const spots = new Set(checkIns.map((c) => c.spotId)).size;
  if (level === 'regular') return `${plural(6 - spots, 'more bar')} to Local`;
  return `${plural(3 - spots, 'more bar')} to Regular`;
}

const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

/** Neighborhoods fill in with deeper blue, then orange once you're a Local. */
export const LEVEL_FILL: Record<Level, string> = {
  unvisited: 'rgba(255,255,255,0.05)',
  spark: 'rgba(58,150,220,0.30)',
  regular: 'rgba(58,150,220,0.60)',
  local: 'rgba(255,130,0,0.62)',
};

export const LEVEL_STROKE: Record<Level, string> = {
  unvisited: 'rgba(255,255,255,0.22)',
  spark: 'rgba(107,188,245,0.7)',
  regular: '#6BBCF5',
  local: '#FFA347',
};

/** The same on the day map, where white wouldn't show. */
export const LEVEL_FILL_DAY: Record<Level, string> = { ...LEVEL_FILL, unvisited: 'rgba(10,16,23,0.04)' };

export const LEVEL_STROKE_DAY: Record<Level, string> = {
  unvisited: 'rgba(10,16,23,0.24)',
  spark: 'rgba(0,107,182,0.7)',
  regular: '#006BB6',
  local: '#C25F00',
};

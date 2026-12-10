// How a neighborhood "lights up". Rules come from the concept doc:
//   Unvisited: 0 check-ins
//   Spark:     1 check-in
//   Regular:   3 check-ins at 3 different spots
//   Local:     6 check-ins covering at least 2 categories (and Regular reached)

import type { Borough } from './neighborhoods';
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
  const categories = new Set(checkIns.map((c) => c.category)).size;
  if (spots >= 3 && checkIns.length >= 6 && categories >= 2) return 'local';
  if (spots >= 3) return 'regular';
  return 'spark';
}

/** Each borough gets its own color; the level decides how strong it is. */
export const BOROUGH_COLOR: Record<Borough, string> = {
  Manhattan: '#E4572E',
  Brooklyn: '#2E86AB',
  Queens: '#7B2CBF',
  Bronx: '#F4A259',
  'Staten Island': '#3BB273',
};

const FILL_OPACITY: Record<Level, number> = {
  unvisited: 0.08,
  spark: 0.25,
  regular: 0.45,
  local: 0.75,
};

export function fillColor(borough: Borough, level: Level): string {
  if (level === 'unvisited') return `rgba(120,120,120,${FILL_OPACITY.unvisited})`;
  return hexToRgba(BOROUGH_COLOR[borough] ?? '#888888', FILL_OPACITY[level]);
}

export function strokeColor(borough: Borough, level: Level): string {
  if (level === 'unvisited') return 'rgba(90,90,90,0.35)';
  return hexToRgba(BOROUGH_COLOR[borough] ?? '#888888', level === 'spark' ? 0.6 : 1);
}

export function strokeWidth(level: Level): number {
  return level === 'regular' || level === 'local' ? 2.5 : 1;
}

function hexToRgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

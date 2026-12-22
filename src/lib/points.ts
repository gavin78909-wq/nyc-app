// Points, levels and badges on the Rewards tab. Points only ever go up.
//
// They're for helping keep prices right and for trying new places. A bar
// counts once, however often you go, so nothing here rewards drinking more.

export const POINTS = { confirm: 5, correct: 10, suggest: 10, newBar: 5 } as const;

export type Activity = {
  /** Prices you said are still right (or wrong, without details). */
  confirmed: number;
  /** Times you told us what changed. */
  corrected: number;
  suggested: number;
  /** Different bars you've checked in at. */
  bars: number;
  /** Different neighborhoods you've checked in in. */
  neighborhoods: number;
  /** Neighborhoods at the top level. */
  local: number;
};

export function pointsFor(a: Activity) {
  return (
    a.confirmed * POINTS.confirm + a.corrected * POINTS.correct + a.suggested * POINTS.suggest + a.bars * POINTS.newBar
  );
}

/** Level 2 at 50 points, 3 at 150, 4 at 300: each one takes 50 more than the last. */
const levelStart = (level: number) => 25 * level * (level - 1);

export function levelOf(points: number) {
  let level = 1;
  while (points >= levelStart(level + 1)) level++;
  const from = levelStart(level);
  const to = levelStart(level + 1);
  return { level, toNext: to - points, share: (points - from) / (to - from) };
}

export type Badge = { key: string; name: string; how: string; have: number; need: number };

export function badgesFor(a: Activity): Badge[] {
  const checks = a.confirmed + a.corrected;
  const list = [
    { key: 'first', name: 'First round', how: 'Check in at a bar', have: a.bars, need: 1 },
    { key: 'checker', name: 'Price checker', how: 'Check 5 prices', have: checks, need: 5 },
    { key: 'explorer', name: 'Explorer', how: 'Visit 5 neighborhoods', have: a.neighborhoods, need: 5 },
    { key: 'local', name: 'Local', how: 'Fill in a neighborhood', have: a.local, need: 1 },
    { key: 'editor', name: 'Editor', how: 'Fix 3 wrong prices', have: a.corrected, need: 3 },
    { key: 'scout', name: 'Scout', how: 'Suggest 3 bars', have: a.suggested, need: 3 },
  ];
  return list.map((b) => ({ ...b, have: Math.min(b.have, b.need) }));
}

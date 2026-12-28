// The times you can pick for a night out: 11 AM to 2 AM, every 30 minutes.
// Counted in minutes from midnight, so 1 AM is 25 * 60 of the night before.

/** Before this, it's still last night. */
const NIGHT_STARTS = 4;

export const TIMES: number[] = [];
for (let m = 11 * 60; m <= 26 * 60; m += 30) TIMES.push(m);

/** Midnight at the start of the day this night belongs to. */
export function dayFor(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < NIGHT_STARTS ? 1 : 0));
}

export function minutesFor(d: Date): number {
  const m = d.getHours() * 60 + d.getMinutes();
  return d.getHours() < NIGHT_STARTS ? m + 24 * 60 : m;
}

export function timeOnDay(day: Date, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
}

/** The closest time you can pick, or undefined when it's outside them all. */
export function slotFor(d: Date): number | undefined {
  const i = Math.round((minutesFor(d) - TIMES[0]) / 30);
  return i >= 0 && i < TIMES.length ? i : undefined;
}

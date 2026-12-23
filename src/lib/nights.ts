// A "night" runs until 6 AM, so 1 AM Saturday still belongs to Friday night.
// Stored as "YYYY-MM-DD" in the phone's own time zone.

const NIGHT_ENDS_AT = 6;

export function nightOf(d: Date): string {
  const n = new Date(d);
  if (n.getHours() < NIGHT_ENDS_AT) n.setDate(n.getDate() - 1);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

/** Noon on that night's day, for working out what's on later. */
export function dayOf(night: string): Date {
  const [y, m, d] = night.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** "Tonight", "Tomorrow" or "Friday". */
export function nightName(night: string, now: Date): string {
  if (night === nightOf(now)) return 'Tonight';
  const tomorrow = dayOf(nightOf(now));
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (night === nightOf(tomorrow)) return 'Tomorrow';
  return dayOf(night).toLocaleDateString('en-US', { weekday: 'long' });
}

// Which alerts to set, worked out on the phone (nothing is sent to a server):
//   - every bar on your plan, half an hour before its deal starts
//   - at most one saved bar a day for the coming week

import { nightOf } from './nights.ts';

export type Start = { id: string; name: string; startsAt: Date };
export type Reminder = { id: string; at: Date; title: string; body: string };

const LEAD_MIN = 30;

const time = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });

export function remindersFor(plan: Start[], saved: Start[], now: Date): Reminder[] {
  const out: Reminder[] = [];
  const taken = new Set<string>();
  const add = (s: Start, body: string) => {
    const at = new Date(s.startsAt.getTime() - LEAD_MIN * 60000);
    if (at <= now) return;
    out.push({ id: s.id, at, title: `${s.name} at ${time(s.startsAt)}`, body });
    taken.add(nightOf(s.startsAt));
  };
  for (const s of plan) add(s, "It's on your plan. Cheap drinks start in 30 minutes.");
  const soonest = [...saved].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (const s of soonest) {
    if (taken.has(nightOf(s.startsAt))) continue;
    add(s, 'A bar you saved. Cheap drinks start in 30 minutes.');
  }
  return out;
}

// What you've saved, planned and checked in to, and how it joins up with the
// copy in your account. No React Native imports, so it can be tested in Node.

import type { CheckIn } from './checkins';
import type { NightPlan } from './plan';

export type UserState = {
  /** Bars you saved, newest first. */
  saved: string[];
  plan: NightPlan;
  checkIns: CheckIn[];
  /** Bars you've suggested. */
  suggested: number;
  updatedAt: string;
};

export const EMPTY: UserState = {
  saved: [],
  plan: { night: '', ids: [] },
  checkIns: [],
  suggested: 0,
  updatedAt: '1970-01-01T00:00:00.000Z',
};

/** Fills in anything missing, so an old or odd copy can't break the app. */
export function readState(raw: unknown): UserState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<UserState>;
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    saved: ids(r.saved),
    plan: {
      night: typeof r.plan?.night === 'string' ? r.plan.night : '',
      ids: ids(r.plan?.ids),
      ...(typeof r.plan?.start === 'number' && { start: r.plan.start }),
      ...((r.plan?.drink === 'beer' || r.plan?.drink === 'cocktails') && { drink: r.plan.drink }),
    },
    checkIns: Array.isArray(r.checkIns) ? r.checkIns.filter((c) => c && typeof c.spotId === 'string') : [],
    suggested: typeof r.suggested === 'number' ? r.suggested : 0,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : EMPTY.updatedAt,
  };
}

/**
 * Joins this phone's copy with the account's, when both have something new:
 * at first sign-in (`first`), or after using two phones.
 */
export function mergeStates(phone: UserState, account: UserState, first = true): UserState {
  const newer = phone.updatedAt > account.updatedAt ? phone : account;
  const seen = new Set<string>();
  const checkIns = [...account.checkIns, ...phone.checkIns].filter((c) => {
    const key = `${c.spotId}|${c.at}`;
    return seen.has(key) ? false : (seen.add(key), true);
  });
  return {
    saved: [...new Set([...phone.saved, ...account.saved])],
    plan: newer.plan.ids.length ? newer.plan : phone.plan.ids.length ? phone.plan : account.plan,
    checkIns: checkIns.sort((a, b) => a.at.localeCompare(b.at)),
    // As a guest you suggested other bars; on a second phone they're partly the same ones.
    suggested: first ? account.suggested + phone.suggested : Math.max(account.suggested, phone.suggested),
    updatedAt: newer.updatedAt,
  };
}

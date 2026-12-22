import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nightName, nightOf } from './nights.ts';
import { badgesFor, levelOf, pointsFor } from './points.ts';
import { remindersFor } from './reminders.ts';
import { EMPTY, mergeStates, readState } from './userState.ts';

const none = { confirmed: 0, corrected: 0, suggested: 0, bars: 0, neighborhoods: 0, local: 0 };

test('a night runs until 6 AM', () => {
  assert.equal(nightOf(new Date(2026, 11, 26, 1, 0)), '2026-12-25');
  assert.equal(nightOf(new Date(2026, 11, 26, 6, 0)), '2026-12-26');
  const now = new Date(2026, 11, 26, 1, 0);
  assert.equal(nightName('2026-12-25', now), 'Tonight');
  assert.equal(nightName('2026-12-26', now), 'Tomorrow');
  assert.equal(nightName('2026-12-28', now), 'Monday');
});

test('points and levels', () => {
  assert.equal(pointsFor({ ...none, confirmed: 2, corrected: 1, bars: 3 }), 35);
  assert.deepEqual(levelOf(0), { level: 1, toNext: 50, share: 0 });
  assert.deepEqual(levelOf(100), { level: 2, toNext: 50, share: 0.5 });
  assert.equal(levelOf(150).level, 3);
  assert.equal(levelOf(299).level, 3);
});

test('badge progress stops at the goal', () => {
  const checker = badgesFor({ ...none, confirmed: 9 }).find((b) => b.key === 'checker')!;
  assert.equal(checker.have, 5);
});

test('one saved bar a day, none on a day with a plan, none in the past', () => {
  const now = new Date(2026, 11, 21, 15, 0);
  const at = (id: string, day: number, h: number) => ({ id, name: id, startsAt: new Date(2026, 11, day, h) });
  const got = remindersFor([at('plan', 21, 17)], [at('late', 22, 18), at('early', 22, 16), at('same', 21, 18), at('gone', 21, 14)], now);
  assert.deepEqual(got.map((r) => r.id), ['plan', 'early']);
  assert.equal(got[0].at.getHours(), 16);
  assert.equal(got[0].at.getMinutes(), 30);
  assert.equal(got[0].title, 'plan at 5 PM');
});

test('signing in keeps guest activity and account activity', () => {
  const visit = (spotId: string, at: string) => ({ spotId, neighborhoodCode: 'X', category: 'happy-hour' as const, pricePaid: 5, at });
  const phone = { ...EMPTY, saved: ['a'], plan: { night: '2026-12-21', ids: ['a'] }, checkIns: [visit('a', '2')], updatedAt: '2026-12-21' };
  const account = { ...EMPTY, saved: ['b', 'a'], checkIns: [visit('b', '1'), visit('a', '2')], updatedAt: '2026-12-22' };
  const m = mergeStates(phone, account);
  assert.deepEqual(m.saved, ['a', 'b']);
  assert.deepEqual(m.plan.ids, ['a']);
  assert.deepEqual(m.checkIns.map((c) => c.spotId), ['b', 'a']);
});

test('a broken saved copy reads as empty', () => {
  assert.deepEqual(readState(null), EMPTY);
  assert.deepEqual(readState({ saved: [1, 'a'], plan: 'x' }).saved, ['a']);
});

test('two phones: the same suggestions are not counted twice', () => {
  const m = mergeStates({ ...EMPTY, suggested: 3 }, { ...EMPTY, suggested: 2 }, false);
  assert.equal(m.suggested, 3);
  assert.equal(mergeStates({ ...EMPTY, suggested: 3 }, { ...EMPTY, suggested: 2 }).suggested, 5);
});

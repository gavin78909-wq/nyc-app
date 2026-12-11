import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCommunity, nyDate, groupByPlace } from './merge.mjs';

const now = new Date('2026-12-11T15:00:00Z');
const daysAgo = (n) => new Date(now.getTime() - n * 86400000).toISOString();
const yes = (n) => ({ answer: 'yes', created_at: daysAgo(n) });
const no = (n, reason, details) => ({ answer: 'no', reason, details, created_at: daysAgo(n) });
const changed = { status: 'changed', note: 'Not found on source: Beer $5' };

test('no answers: source result stands', () => {
  assert.deepEqual(mergeCommunity({ source: changed, rows: [], now }), { ...changed, yes7d: 0, no7d: 0 });
});

test('2 No and more No than Yes → reported, with reasons and details', () => {
  const r = mergeCommunity({
    source: { status: 'ok' },
    rows: [yes(3), no(2, 'price', 'Beer is $7 now'), no(1, 'price', '  Cocktails went up\nto $14 '), no(1, 'hours')],
    now,
  });
  assert.equal(r.status, 'reported');
  assert.equal(r.yes7d, 1);
  assert.equal(r.no7d, 3);
  assert.equal(r.note, `3 people say it's wrong this week (price ×2, hours)`);
  assert.equal(r.reviewDetail, `users wrote: "Cocktails went up to $14"; "Beer is $7 now"`);
});

test('long details are trimmed', () => {
  const r = mergeCommunity({ source: undefined, rows: [no(1, 'price', 'x'.repeat(300)), no(2, 'price', 'y'.repeat(300))], now });
  assert.ok(!r.note.includes('x'));
  assert.ok(r.reviewDetail.includes('…') && r.reviewDetail.length < 160);
});

test('2 No with equal Yes is not reported', () => {
  const r = mergeCommunity({ source: changed, rows: [yes(1), yes(2), no(3, 'price'), no(4, 'hours')], now });
  assert.equal(r.status, 'changed');
});

test('3 closed/gone with no Yes after → gone (beats source ok)', () => {
  const r = mergeCommunity({ source: { status: 'ok' }, rows: [yes(5), no(3, 'closed'), no(2, 'closed'), no(1, 'closed')], now });
  assert.equal(r.status, 'gone');
  assert.equal(r.note, "3 people say it's closed");
});

test('a Yes after the gone reports keeps it from being gone', () => {
  const r = mergeCommunity({ source: { status: 'ok' }, rows: [no(4, 'gone'), no(3, 'gone'), no(2, 'gone'), yes(1)], now });
  assert.equal(r.status, 'reported'); // still 3 No > 1 Yes
});

test('2 Yes and no No → ok, confirmed, overrides changed/unreachable', () => {
  for (const status of ['changed', 'unreachable']) {
    const r = mergeCommunity({ source: { status }, rows: [yes(4), yes(0.5)], now });
    assert.equal(r.status, 'ok');
    assert.equal(r.note, 'Confirmed by 2 people this week');
    assert.equal(r.confirmedOn, nyDate(daysAgo(0.5)));
  }
});

test('answers older than 7 days are ignored', () => {
  const r = mergeCommunity({ source: { status: 'ok' }, rows: [no(8, 'closed'), no(9, 'closed')], now });
  assert.deepEqual(r, { status: 'ok', note: undefined, yes7d: 0, no7d: 0 });
});

test('nyDate uses New York time', () => {
  assert.equal(nyDate('2026-12-11T03:00:00Z'), '2026-12-10');
  assert.equal(nyDate('2026-12-11T06:00:00Z'), '2026-12-11');
});

test('groupByPlace', () => {
  const g = groupByPlace([{ place_id: 'a' }, { place_id: 'b' }, { place_id: 'a' }]);
  assert.equal(g.get('a').length, 2);
});

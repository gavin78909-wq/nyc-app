// End to end: runRefresh over 3 real places with a fake internet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runRefresh, publishFeed } from '../refresh-deals.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../../data/deals.json', import.meta.url), 'utf8'));
// The daily check writes new dates and notes to these places, so start them all from the same day.
const pick = (id) => {
  const { freshness, ...place } = data.places.find((p) => p.id === id);
  return { ...place, lastChecked: '2026-10-28' };
};
const feed = { version: 1, updatedAt: data.updatedAt, places: ['hole-in-the-wall-wburg', 'mugs-ale-house', 'kokomo'].map(pick) };

const GUIDE = 'https://happy-hour.nyc/brooklyn/williamsburg-happy-hour';
const KOKOMO = 'https://www.timeout.com/newyork/bars/the-best-happy-hours-in-nyc';
const GUIDE_HTML = `<html><body><h2>Hole in the Wall</h2><p>Mon&ndash;Fri 3&ndash;6pm: $5 draft beer, $10 cocktails,
  $10 wine of the day, $6 sliders, $6 fries</p>
  <h2>Mugs Ale House</h2><p>Happy hour is over for now.</p></body></html>`;
const now = new Date('2026-12-11T15:00:00Z');
const env = { SUPABASE_URL: 'https://demo.supabase.co/', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };

function fakeFetch() {
  const calls = [];
  const res = (status, body, type = 'text/html') =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const u = new URL(url);
    if (u.pathname === '/robots.txt') return res(404, 'not found', 'text/plain');
    if (String(url) === GUIDE) return res(200, GUIDE_HTML);
    if (String(url) === KOKOMO) return res(503, 'busy');
    if (u.pathname === '/rest/v1/verifications') {
      assert.equal(init.headers.apikey, 'service-key');
      assert.equal(init.headers.Authorization, 'Bearer service-key');
      assert.match(u.search, /created_at=gte\.2026-12-04T15/);
      return res(200, [
        { place_id: 'mugs-ale-house', answer: 'no', reason: 'hours', details: 'No happy hour anymore', created_at: '2026-12-09T20:00:00Z' },
        { place_id: 'mugs-ale-house', answer: 'no', reason: 'price', details: null, created_at: '2026-12-10T20:00:00Z' },
        { place_id: 'kokomo', answer: 'yes', reason: null, details: null, created_at: '2026-12-08T20:00:00Z' },
        { place_id: 'kokomo', answer: 'yes', reason: null, details: null, created_at: '2026-12-11T02:00:00Z' },
      ], 'application/json');
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  return { fetch, calls };
}

test('runRefresh: source check, community merge, Claude suggestions', async () => {
  const { fetch, calls } = fakeFetch();
  const extracted = [];
  const extract = async (name, pages) => {
    extracted.push({ name, pages });
    return { has_happy_hour: false, windows: [], items: [], evidence_quote: 'Happy hour is over for now.', source_url: GUIDE };
  };
  const original = structuredClone(feed);
  const run = await runRefresh({ feed, fetch, now, env, extract, sleep: async () => {}, log: () => {} });

  // The input is not modified.
  assert.deepEqual(feed, original);

  // Each URL fetched once (guide shared by 2 places); 503 tried 3 times.
  assert.equal(calls.filter((c) => c.url === GUIDE).length, 1);
  assert.equal(calls.filter((c) => c.url === KOKOMO).length, 3);
  assert.equal(calls.filter((c) => c.init.headers?.['User-Agent']?.startsWith('NYCDealsRefresh')).length, calls.length - 1);

  const [hole, mugs, kokomo] = run.feed.places;
  // Found on the page → ok, lastChecked = today in New York.
  assert.deepEqual(hole.freshness, { status: 'ok', checkedAt: '2026-12-11T15:00:00Z', yes7d: 0, no7d: 0 });
  assert.equal(hole.lastChecked, '2026-12-11');
  // Page changed AND 2 app users said No → reported, lastChecked unchanged.
  assert.equal(mugs.freshness.status, 'reported');
  assert.equal(mugs.freshness.note, "2 people say it's wrong this week (hours, price)");
  // What users typed goes to the pull request report, not the public feed.
  assert.match(run.report, /users wrote: "No happy hour anymore"/);
  assert.equal(mugs.lastChecked, original.places[1].lastChecked);
  // Page didn't load, but 2 Yes this week → ok, lastChecked = latest Yes (NY date).
  assert.deepEqual(kokomo.freshness, { status: 'ok', checkedAt: '2026-12-11T15:00:00Z', note: 'Confirmed by 2 people this week', yes7d: 2, no7d: 0 });
  assert.equal(kokomo.lastChecked, '2026-12-10');

  // Never touches the deal itself.
  for (const [i, p] of run.feed.places.entries()) {
    const o = original.places[i];
    assert.deepEqual([p.windows, p.items, p.sourceUrl, p.name], [o.windows, o.items, o.sourceUrl, o.name]);
  }
  assert.equal(run.feed.updatedAt, '2026-12-11T15:00:00Z');

  // Claude only for the changed page, and the quote is checked.
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].name, 'Mugs Ale House');
  assert.equal(run.proposals.length, 1);
  assert.equal(run.proposals[0].placeId, 'mugs-ale-house');
  assert.equal(run.proposals[0].quoteFoundOnPage, true);

  // Report for the pull request.
  assert.match(run.report, /\| ok \| 2 \|/);
  assert.match(run.report, /\| reported \| 1 \|/);
  assert.match(run.report, /Mugs Ale House/);
});

test('runRefresh without any keys: source check only, unreachable reported cleanly', async () => {
  const { fetch, calls } = fakeFetch();
  const run = await runRefresh({ feed, fetch, now, env: {}, only: 'kokomo', sleep: async () => {}, log: () => {} });
  assert.ok(!calls.some((c) => c.url.includes('supabase')));
  const kokomo = run.feed.places[2];
  assert.deepEqual(kokomo.freshness, { status: 'unreachable', checkedAt: '2026-12-11T15:00:00Z', note: "Source page didn't load" });
  assert.equal(kokomo.lastChecked, feed.places[2].lastChecked);
  assert.equal(run.feed.places[0].freshness, undefined); // --only leaves others alone
  assert.equal(run.aiEnabled, false);
  assert.match(run.report, /HTTP 503/);
});

test('runRefresh keeps users\' gone flag when Supabase cannot be read', async () => {
  const flagged = structuredClone(feed);
  flagged.places[0].freshness = { status: 'gone', checkedAt: '2026-12-10T15:00:00Z', note: "2 people say it's closed", yes7d: 0, no7d: 2 };
  const fetch = async (url) => {
    if (String(url).includes('supabase')) return new Response('down', { status: 500 });
    return new Response(GUIDE_HTML, { status: 200, headers: { 'content-type': 'text/html' } });
  };
  const run = await runRefresh({ feed: flagged, fetch, now, env, only: 'hole-in-the-wall-wburg', sleep: async () => {}, log: () => {} });
  assert.equal(run.feed.places[0].freshness.status, 'gone');
  assert.equal(run.feed.places[0].lastChecked, flagged.places[0].lastChecked);
  assert.equal(run.warnings.length, 1);
});

test('a bar marked closed by hand stays closed, even while a guide still lists it', async () => {
  const closed = structuredClone(feed);
  closed.places[0].freshness = { status: 'gone', checkedAt: '2026-12-10T15:00:00Z', note: 'Closed in December' };
  for (const keys of [env, {}]) {
    const { fetch } = fakeFetch();
    const run = await runRefresh({ feed: closed, fetch, now, env: keys, only: 'hole-in-the-wall-wburg', sleep: async () => {}, log: () => {} });
    assert.equal(run.feed.places[0].freshness.status, 'gone');
    assert.equal(run.feed.places[0].freshness.note, 'Closed in December');
    assert.equal(run.feed.places[0].lastChecked, closed.places[0].lastChecked);
  }
});

test('publishFeed uploads with upsert and a 5 minute cache', async () => {
  let seen;
  await publishFeed({
    fetch: async (url, init) => ((seen = { url, init }), new Response('{}', { status: 200 })),
    env,
    body: '{"version":1}',
  });
  assert.equal(seen.url, 'https://demo.supabase.co/storage/v1/object/feeds/deals.json');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.headers['x-upsert'], 'true');
  assert.equal(seen.init.headers['cache-control'], 'max-age=300');
  assert.equal(seen.init.headers['content-type'], 'application/json');
  assert.equal(seen.init.headers.Authorization, 'Bearer service-key');
});

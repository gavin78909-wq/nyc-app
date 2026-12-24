#!/usr/bin/env node
// Daily deal check: is every deal in data/deals.json still right?
//
// For each place:
//   1. Source check. We read its sourceUrl (once per URL, politely: robots.txt,
//      10s timeout, 3 tries, a short pause between pages) and look for the
//      place's name with its prices and happy hour times nearby.
//        ok          found (most of it)      → lastChecked becomes today
//        changed     page loaded, details missing
//        unreachable page didn't load
//   2. Claude (only with ANTHROPIC_API_KEY, only for "changed" pages): reads
//      the page and writes a suggested fix to data/review/proposed-changes.json
//      for a person to review. It is never applied automatically.
//   3. App users (only with SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY): this
//      week's "Is this deal still right?" answers. 2+ No → reported, 2+
//      "closed/gone" → gone (3+), 2+ Yes and no No → confirmed (lastChecked moves).
//   4. Saves the result as `freshness` on each place, writes
//      data/review/refresh-report.md, and uploads data/deals.json to Supabase
//      Storage (feeds/deals.json), which the app downloads on launch.
//
// Prices, hours and items are NEVER changed by this script.
//
// Run (from the nyc-app folder):
//   node scripts/refresh-deals.mjs                    full check, write, upload
//   node scripts/refresh-deals.mjs --dry-run          check only: no files, no upload, no Claude
//   node scripts/refresh-deals.mjs --only layla       one place
//   node scripts/refresh-deals.mjs --no-fetch         app users' answers only
//   node scripts/refresh-deals.mjs --publish-only     just upload data/deals.json
//   node scripts/refresh-deals.mjs --max-ai 5         at most 5 Claude calls (default 15)
// It runs every day on GitHub Actions (.github/workflows/refresh-deals.yml).
// See docs/deal-refresh.md.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeWeb, htmlToText } from './lib/web.mjs';
import { matchDeal, looksLikeOwnSite, nameVariants } from './lib/match.mjs';
import { mergeCommunity, groupByPlace, nyDate } from './lib/merge.mjs';
import { formatFeed } from './lib/format.mjs';
import { normalizeQuote } from './lib/claude.mjs';

export const USER_AGENT = 'NYCDealsRefresh/0.1 (daily happy hour check; respects robots.txt)';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEALS_FILE = path.join(ROOT, 'data', 'deals.json');
const REVIEW_DIR = path.join(ROOT, 'data', 'review');

const isoNow = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
const supabaseBase = (env) => String(env.SUPABASE_URL).replace(/\/+$/, '');
const hasSupabase = (env) => Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b); // YYYY-MM-DD strings

// ── Supabase ──

/** This week's answers from the app, or throws. */
export async function fetchVerifications({ fetch, env, now }) {
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const rows = [];
  const PAGE = 1000; // Supabase returns at most 1000 rows per request
  for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
    const url =
      `${supabaseBase(env)}/rest/v1/verifications?select=place_id,answer,reason,details,created_at` +
      `&created_at=gte.${encodeURIComponent(since)}&order=created_at.asc&limit=${PAGE}&offset=${offset}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Supabase verifications ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows;
}

/** Upload the feed to Storage: feeds/deals.json (public bucket, see migration 0002). */
export async function publishFeed({ fetch, env, body }) {
  const res = await fetch(`${supabaseBase(env)}/storage/v1/object/feeds/deals.json`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'content-type': 'application/json',
      'cache-control': 'max-age=300',
      'x-upsert': 'true',
    },
    body,
  });
  if (!res.ok) throw new Error(`Supabase Storage upload ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// ── Claude helpers ──

// The part of a long guide page around the place's name, so Claude sees the
// right entry. Falls back to the top of the page.
function excerptFor(text, name) {
  for (const v of nameVariants(name)) {
    const pattern = v
      .split(' ')
      .map((w) => [...w].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join("['’]?"))
      .join('[^\\p{L}\\p{N}]+');
    const m = new RegExp(pattern, 'iu').exec(text);
    if (m) return text.slice(Math.max(0, m.index - 500), m.index + 8000);
  }
  return text.slice(0, 15000);
}

// ── The refresh itself (no files, no process.argv: easy to test) ──

/**
 * feed: the parsed data/deals.json. Returns a new feed plus what happened.
 * fetch, sleep, extract and now can be swapped for fakes in tests.
 */
export async function runRefresh({
  feed,
  fetch = globalThis.fetch,
  now = new Date(),
  env = {},
  only,
  noFetch = false,
  dryRun = false,
  maxAi = 15,
  extract,
  sleep = sleepMs,
  delayMs = 500,
  log = console.log,
}) {
  const out = structuredClone(feed);
  const today = nyDate(now);
  const targets = only ? out.places.filter((p) => p.id === only) : out.places;
  if (only && targets.length === 0) throw new Error(`No place with id "${only}"`);
  const warnings = [];

  // 1. App users' answers (null = not available this run).
  let community = null;
  if (hasSupabase(env)) {
    try {
      community = groupByPlace(await fetchVerifications({ fetch, env, now }));
      log(`Community answers loaded for ${community.size} places.`);
    } catch (e) {
      warnings.push(`Couldn't read app users' answers: ${e.message}. Kept last run's reported/gone flags.`);
    }
  } else {
    log('No Supabase keys: skipping app users\' answers.');
  }

  // 2. Source pages, each URL once.
  const pages = new Map(); // url → { text } | { error }
  if (!noFetch) {
    const web = makeWeb({ userAgent: USER_AGENT, fetch, sleep });
    const urls = [...new Set(targets.map((p) => p.sourceUrl))];
    for (const [i, url] of urls.entries()) {
      if (i > 0) await sleep(delayMs); // be polite
      try {
        if (!(await web.allowedByRobots(url))) {
          pages.set(url, { error: "robots.txt asks us not to read it" });
        } else {
          pages.set(url, { text: htmlToText(await web.fetchTextWithRetry(url)) });
        }
      } catch (e) {
        pages.set(url, { error: String(e?.message ?? e) });
      }
      const p = pages.get(url);
      log(`[${i + 1}/${urls.length}] ${url}: ${p.error ? `failed (${p.error})` : `${p.text.length} chars`}`);
    }
  }

  const sourceResults = new Map(); // place id → { status, note, missing }
  for (const place of targets) {
    if (noFetch) continue;
    const page = pages.get(place.sourceUrl);
    if (page.error) {
      sourceResults.set(place.id, { status: 'unreachable', note: "Source page didn't load", detail: page.error });
      continue;
    }
    const scope = looksLikeOwnSite(place.sourceUrl, place.name) ? 'page' : 'near-name';
    // Other places on the same guide page: their entries aren't ours.
    const otherNames = out.places.filter((p) => p.sourceUrl === place.sourceUrl && p.id !== place.id).map((p) => p.name);
    sourceResults.set(place.id, matchDeal(place, page.text, { scope, otherNames }));
  }

  // 3. Claude suggestions for changed pages (optional, never applied).
  const proposals = [];
  const aiEnabled = Boolean((extract || env.ANTHROPIC_API_KEY) && !dryRun && !noFetch);
  if (aiEnabled) {
    const changed = targets.filter((p) => sourceResults.get(p.id)?.status === 'changed');
    if (changed.length > maxAi) warnings.push(`Claude checked ${maxAi} of ${changed.length} changed places (--max-ai).`);
    if (changed.length && !extract) {
      const { makeExtractor } = await import('./lib/claude.mjs');
      extract = await makeExtractor();
    }
    for (const place of changed.slice(0, maxAi)) {
      const text = pages.get(place.sourceUrl).text;
      try {
        const deal = await extract(place.name, [{ url: place.sourceUrl, text: excerptFor(text, place.name) }]);
        if (!deal) continue;
        proposals.push({
          placeId: place.id,
          name: place.name,
          sourceUrl: place.sourceUrl,
          why: sourceResults.get(place.id).note,
          hasHappyHour: deal.has_happy_hour,
          current: { windows: place.windows, items: place.items },
          proposed: {
            windows: deal.windows,
            items: deal.items.map((it) => ({ label: it.label, kind: it.kind, ...(it.price == null ? {} : { price: it.price }) })),
          },
          evidenceQuote: deal.evidence_quote,
          quoteFoundOnPage: Boolean(deal.evidence_quote) && normalizeQuote(text).includes(normalizeQuote(deal.evidence_quote)),
        });
        log(`Claude suggestion for ${place.name}`);
      } catch (e) {
        warnings.push(`Claude failed for ${place.name}: ${e.message}`);
      }
    }
  }

  // 4. Combine and save onto each place.
  const results = [];
  for (const place of targets) {
    const prev = place.freshness;
    const fetched = sourceResults.get(place.id);
    // With --no-fetch, the last source result stands in for a new one.
    const source = fetched ?? (prev && ['ok', 'changed', 'unreachable'].includes(prev.status) ? prev : undefined);

    // Marked gone by hand after a news report: no count of app users' answers. Guides can list a
    // closed bar for months, so finding it on the page doesn't bring it back.
    const closedByHand = prev?.status === 'gone' && prev.no7d === undefined;

    let merged;
    if (closedByHand) {
      merged = { status: 'gone', note: prev.note };
    } else if (community) {
      merged = mergeCommunity({ source, rows: community.get(place.id) ?? [], now });
    } else if (prev && (prev.status === 'reported' || prev.status === 'gone')) {
      merged = { status: prev.status, note: prev.note, yes7d: prev.yes7d, no7d: prev.no7d }; // keep users' flags
    } else {
      merged = { status: source?.status, note: source?.note, yes7d: prev?.yes7d, no7d: prev?.no7d };
    }

    const before = place.lastChecked;
    if (merged.status) {
      if (fetched && fetched.status === 'ok' && merged.status === 'ok') place.lastChecked = later(place.lastChecked, today);
      if (merged.confirmedOn) place.lastChecked = later(place.lastChecked, merged.confirmedOn);
      const freshness = { status: merged.status, checkedAt: fetched ? isoNow(now) : (prev?.checkedAt ?? isoNow(now)) };
      if (merged.note) freshness.note = merged.note;
      if (merged.yes7d !== undefined) freshness.yes7d = merged.yes7d;
      if (merged.no7d !== undefined) freshness.no7d = merged.no7d;
      place.freshness = freshness;
    }
    results.push({
      id: place.id,
      name: place.name,
      sourceUrl: place.sourceUrl,
      status: place.freshness?.status ?? 'not checked',
      note: place.freshness?.note,
      sourceStatus: fetched?.status,
      detail: [fetched?.detail, merged?.reviewDetail].filter(Boolean).join('; ') || undefined,
      missing: fetched?.missing ?? [],
      lastCheckedBefore: before,
      lastChecked: place.lastChecked,
    });
  }
  out.updatedAt = isoNow(now);

  const report = buildReport({ feed: out, results, proposals, warnings, now, aiEnabled, noFetch, community: Boolean(community) });
  return { feed: out, results, proposals, warnings, aiEnabled, report };
}

// ── The report (also the pull request description) ──

const STATUS_ORDER = ['ok', 'changed', 'unreachable', 'reported', 'gone', 'not checked'];
const STATUS_HELP = {
  changed: 'Source page loaded but our prices/times were not all found. Check the page and edit data/deals.json if the deal changed.',
  unreachable: "Source page didn't load (3 tries). Often temporary; if it keeps happening, find a new source.",
  reported: 'App users said this deal is wrong this week.',
  gone: 'Reported closed, by app users or in the news, or the happy hour ended. Hidden from the map. Remove it or fix it.',
};

export function buildReport({ feed, results, proposals, warnings, now, aiEnabled, noFetch, community }) {
  const counts = {};
  for (const p of feed.places) {
    const s = p.freshness?.status ?? 'not checked';
    counts[s] = (counts[s] ?? 0) + 1;
  }
  const bumped = results.filter((r) => r.lastChecked !== r.lastCheckedBefore).length;
  const lines = [];
  lines.push(`# Daily deal check, ${nyDate(now)}`, '');
  lines.push(
    `Checked ${results.length} of ${feed.places.length} places` +
      (noFetch ? " (app users' answers only, source pages not read)" : '') +
      `. ${bumped} got a new "last checked" date.`,
    '',
  );
  lines.push('| Status | Places |', '| --- | --- |');
  for (const s of STATUS_ORDER) if (counts[s]) lines.push(`| ${s} | ${counts[s]} |`);
  lines.push('');
  lines.push(
    `App users' answers: ${community ? 'included' : 'not included (no Supabase keys, or they could not be read)'}. ` +
      `Claude suggestions: ${aiEnabled ? `${proposals.length}` : 'off (no ANTHROPIC_API_KEY)'}.`,
    '',
  );
  lines.push('Nothing here changes prices, hours or items. Merging this updates the "last checked" dates and status notes in the app.', '');

  for (const s of ['gone', 'reported', 'changed', 'unreachable']) {
    const list = results.filter((r) => r.status === s);
    if (!list.length) continue;
    lines.push(`## ${s[0].toUpperCase()}${s.slice(1)} (${list.length})`, '', STATUS_HELP[s], '');
    for (const r of list) {
      const detail = r.detail ? ` (${r.detail})` : '';
      lines.push(`- **${r.name}** (\`${r.id}\`): ${r.note ?? ''}${detail} [source](${r.sourceUrl})`);
    }
    lines.push('');
  }

  if (proposals.length) {
    lines.push(`## Claude's suggestions (${proposals.length})`, '');
    lines.push('Full details in `data/review/proposed-changes.json`. Not applied: copy what is right into data/deals.json by hand.', '');
    for (const p of proposals) {
      const quote = p.evidenceQuote ? `"${p.evidenceQuote.replace(/\s+/g, ' ').slice(0, 200)}"` : '(no quote)';
      lines.push(`- **${p.name}**: ${p.hasHappyHour ? 'deal found' : 'no happy hour found on the page'}. ${quote}${p.quoteFoundOnPage ? '' : ' (quote NOT found on page, treat with care)'} [source](${p.sourceUrl})`);
    }
    lines.push('');
  }

  if (warnings.length) {
    lines.push('## Warnings', '');
    for (const w of warnings) lines.push(`- ${w}`);
    lines.push('');
  }
  return lines.join('\n');
}

// ── Command line ──

function parseArgs(argv) {
  const get = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const maxAi = get('max-ai');
  return {
    dryRun: argv.includes('--dry-run'),
    publishOnly: argv.includes('--publish-only'),
    noFetch: argv.includes('--no-fetch'),
    only: get('only'),
    maxAi: maxAi === undefined ? 15 : Number(maxAi),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const env = process.env;
  if (!Number.isInteger(opts.maxAi) || opts.maxAi < 0) throw new Error('--max-ai needs a whole number');

  if (opts.publishOnly) {
    if (!hasSupabase(env)) {
      console.log('No SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY: nothing to publish.');
      return;
    }
    if (opts.dryRun) return console.log('Dry run: would upload data/deals.json.');
    await publishFeed({ fetch, env, body: fs.readFileSync(DEALS_FILE, 'utf8') });
    console.log('Published data/deals.json to Supabase Storage (feeds/deals.json).');
    return;
  }

  const feed = JSON.parse(fs.readFileSync(DEALS_FILE, 'utf8'));
  const run = await runRefresh({ feed, env, only: opts.only, noFetch: opts.noFetch, dryRun: opts.dryRun, maxAi: opts.maxAi });

  console.log('');
  for (const r of run.results) {
    if (r.status !== 'ok') console.log(`  ${r.status.padEnd(11)} ${r.name}: ${r.note ?? ''}${r.detail ? ` (${r.detail})` : ''}`);
  }
  const counts = run.results.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  console.log('\nDone.', counts);
  for (const w of run.warnings) console.warn(`Warning: ${w}`);

  if (opts.dryRun) {
    console.log('Dry run: nothing written or uploaded.');
    return;
  }

  const body = formatFeed(run.feed);
  fs.writeFileSync(DEALS_FILE, body);
  fs.mkdirSync(REVIEW_DIR, { recursive: true });
  fs.writeFileSync(path.join(REVIEW_DIR, 'refresh-report.md'), run.report);
  if (run.aiEnabled) {
    const proposed = { generatedAt: run.feed.updatedAt, note: 'Suggestions only. Never applied automatically.', proposals: run.proposals };
    fs.writeFileSync(path.join(REVIEW_DIR, 'proposed-changes.json'), JSON.stringify(proposed, null, 2) + '\n');
  }
  console.log('Wrote data/deals.json and data/review/refresh-report.md');

  if (hasSupabase(env)) {
    await publishFeed({ fetch, env, body });
    console.log('Published to Supabase Storage (feeds/deals.json).');
  } else {
    console.log('No Supabase keys: not published.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

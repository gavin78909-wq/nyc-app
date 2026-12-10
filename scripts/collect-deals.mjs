#!/usr/bin/env node
// Deal collector: finds happy hours in our test areas and saves them for
// review, each with the web page it came from.
//
// How it works:
//   1. Google Places API (the official one, not scraping Google Maps) lists
//      bars and restaurants in each area, with exact location and website.
//   2. We read each place's OWN website: the home page plus any "happy hour",
//      "menu", "drinks" or "specials" page. We skip sites whose robots.txt
//      says no.
//   3. Claude reads the page text and pulls out the happy hour days, times,
//      items and prices, plus a word-for-word quote as proof.
//   4. We check that the quote really is on the page. Anything we can't prove
//      is marked "unverified".
//
// Nothing goes into the app automatically. Results land in
// scripts/output/candidates-YYYY-MM-DD.json for a person to review, then get
// copied into src/data/deals.ts with their source link.
//
// Run (from the nyc-app folder):
//   GOOGLE_PLACES_API_KEY=... ANTHROPIC_API_KEY=... node scripts/collect-deals.mjs
//   Options: --area williamsburg|greenpoint|ues   --limit 20   --dry-run (no Claude calls)
//
// Cost guide: Places Text Search is billed per request (roughly 15 to 25
// requests per full run). Claude is only called for pages that mention a
// happy hour, about 1 to 3 cents each.

import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';

const AREAS = {
  williamsburg: {
    label: 'Williamsburg, Brooklyn',
    box: { low: { latitude: 40.700, longitude: -73.972 }, high: { latitude: 40.7235, longitude: -73.936 } },
  },
  greenpoint: {
    label: 'Greenpoint, Brooklyn',
    box: { low: { latitude: 40.7215, longitude: -73.962 }, high: { latitude: 40.7395, longitude: -73.936 } },
  },
  ues: {
    label: 'Upper East Side, Manhattan',
    box: { low: { latitude: 40.758, longitude: -73.973 }, high: { latitude: 40.788, longitude: -73.942 } },
  },
};

const QUERIES = ['bar', 'cocktail bar', 'pub', 'wine bar', 'restaurant with happy hour', 'oyster bar'];
const USER_AGENT = 'NYCDealsCollector/0.1 (happy hour research; respects robots.txt)';
const PAGE_HINTS = /happy|hh|menu|drink|special|bar|cocktail/i;

// ── args ──
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const DRY_RUN = args.includes('--dry-run');
const ONLY_AREA = arg('area');
const LIMIT = Number(arg('limit', '1000'));

const PLACES_KEY = process.env.GOOGLE_PLACES_API_KEY;
if (!PLACES_KEY) {
  console.error('Missing GOOGLE_PLACES_API_KEY. See README, "Running the deal collector".');
  process.exit(1);
}
if (!DRY_RUN && !process.env.ANTHROPIC_API_KEY) {
  console.error('Missing ANTHROPIC_API_KEY (or run with --dry-run to only list places).');
  process.exit(1);
}

// ── 1. Google Places ──
async function searchPlaces(query, area) {
  const out = [];
  let pageToken;
  for (let page = 0; page < 3; page++) {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': PLACES_KEY,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.websiteUri,places.businessStatus,places.primaryType,nextPageToken',
      },
      body: JSON.stringify({
        textQuery: `${query} in ${area.label}`,
        locationRestriction: { rectangle: area.box },
        pageSize: 20,
        ...(pageToken ? { pageToken } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Places API ${res.status}: ${await res.text()}`);
    const data = await res.json();
    out.push(...(data.places ?? []));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

// ── 2. The place's own website ──
const robotsCache = new Map();
async function allowedByRobots(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.host)) {
    let disallow = [];
    try {
      const r = await fetchText(`${u.protocol}//${u.host}/robots.txt`, 5000);
      let applies = false;
      for (const line of r.split('\n')) {
        const [k, ...rest] = line.split(':');
        const v = rest.join(':').trim();
        if (/^user-agent$/i.test(k.trim())) applies = v === '*';
        else if (applies && /^disallow$/i.test(k.trim()) && v) disallow.push(v);
      }
    } catch {
      // No robots.txt: allowed.
    }
    robotsCache.set(u.host, disallow);
  }
  return !robotsCache.get(u.host).some((rule) => u.pathname.startsWith(rule));
}

async function fetchText(url, timeout = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`${res.status}`);
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('html') && !type.includes('text')) throw new Error(`not html (${type})`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#36;|&dollar;/g, '$')
    .replace(/&#8211;|&ndash;/g, '-')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function findLinks(html, base) {
  const links = new Set();
  for (const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = htmlToText(m[2]);
    try {
      const u = new URL(m[1], base);
      if (u.host !== new URL(base).host) continue;
      if (PAGE_HINTS.test(u.pathname) || /happy|menu|drink|special/i.test(text)) links.add(u.href);
    } catch {
      // bad link
    }
  }
  // Happy hour pages first.
  return [...links].sort((a, b) => Number(/happy/i.test(b)) - Number(/happy/i.test(a))).slice(0, 3);
}

async function readSite(website) {
  const pages = [];
  if (!(await allowedByRobots(website))) return { pages, note: 'robots.txt disallows' };
  const home = await fetchText(website);
  pages.push({ url: website, text: htmlToText(home) });
  for (const link of findLinks(home, website)) {
    if (!(await allowedByRobots(link))) continue;
    try {
      pages.push({ url: link, text: htmlToText(await fetchText(link)) });
    } catch {
      // skip pages that fail
    }
  }
  return { pages };
}

// ── 3. Claude reads the page ──
const Deal = z.object({
  has_happy_hour: z.boolean(),
  windows: z.array(
    z.object({
      days: z.array(z.number().int().describe('0 = Sunday ... 6 = Saturday')),
      start: z.string().describe('24h HH:MM'),
      end: z.string().describe('24h HH:MM; earlier than start if it runs past midnight'),
    }),
  ),
  items: z.array(
    z.object({
      label: z.string(),
      kind: z.enum(['cocktail', 'well', 'beer', 'wine', 'combo', 'oysters', 'food']),
      price: z.number().nullable().describe('Dollars. null if the page gives no final price (e.g. "$2 off")'),
    }),
  ),
  evidence_quote: z
    .string()
    .describe('A short passage copied word for word from the page that shows the happy hour times and prices'),
  source_url: z.string().describe('Which of the given page URLs the deal is on'),
});

const anthropic = DRY_RUN ? null : new Anthropic();

async function extract(placeName, pages) {
  const doc = pages
    .map((p) => `=== PAGE: ${p.url} ===\n${p.text.slice(0, 15000)}`)
    .join('\n\n');
  const msg = await anthropic.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    output_config: { effort: 'low', format: betaZodOutputFormat(Deal) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system:
      'You extract happy hour deals from restaurant and bar web pages. Use only what the pages say. ' +
      'Never guess a price, day or time. If the pages do not describe a happy hour, set has_happy_hour to false ' +
      'and leave the lists empty. Quote the evidence exactly as written on the page.',
    messages: [{ role: 'user', content: `Place: ${placeName}\n\n${doc}` }],
  });
  if (msg.stop_reason === 'refusal') return undefined;
  return msg.parsed_output ?? undefined;
}

const normalize = (s) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[’']/g, "'").trim();

// ── main ──
async function main() {
  const areas = ONLY_AREA ? { [ONLY_AREA]: AREAS[ONLY_AREA] } : AREAS;
  const seen = new Map();
  for (const [key, area] of Object.entries(areas)) {
    if (!area) throw new Error(`Unknown area ${key}`);
    for (const q of QUERIES) {
      const found = await searchPlaces(q, area);
      for (const p of found) {
        if (p.businessStatus && p.businessStatus !== 'OPERATIONAL') continue;
        if (!seen.has(p.id)) seen.set(p.id, { ...p, area: key });
      }
      console.log(`${area.label}: "${q}" → ${found.length} (total unique ${seen.size})`);
    }
  }

  const places = [...seen.values()].slice(0, LIMIT);
  const results = [];
  let i = 0;
  for (const p of places) {
    i++;
    const name = p.displayName?.text ?? 'Unknown';
    const base = {
      googlePlaceId: p.id,
      name,
      area: p.area,
      address: p.formattedAddress,
      latitude: p.location?.latitude,
      longitude: p.location?.longitude,
      website: p.websiteUri,
    };
    if (!p.websiteUri) {
      results.push({ ...base, status: 'no-website' });
      continue;
    }
    try {
      const { pages, note } = await readSite(p.websiteUri);
      const mentions = pages.filter((pg) => /happy\s*-?hour/i.test(pg.text));
      if (note || mentions.length === 0) {
        results.push({ ...base, status: note ?? 'no-happy-hour-on-site' });
        continue;
      }
      if (DRY_RUN) {
        results.push({ ...base, status: 'mentions-happy-hour', pages: mentions.map((m) => m.url) });
        continue;
      }
      const deal = await extract(name, mentions);
      if (!deal || !deal.has_happy_hour) {
        results.push({ ...base, status: 'no-deal-extracted' });
        continue;
      }
      const page = mentions.find((m) => m.url === deal.source_url) ?? mentions[0];
      const quoteFound = normalize(page.text).includes(normalize(deal.evidence_quote));
      results.push({
        ...base,
        status: quoteFound ? 'verified-quote' : 'unverified',
        sourceUrl: page.url,
        checkedOn: new Date().toISOString().slice(0, 10),
        windows: deal.windows,
        items: deal.items.map((it) => ({ ...it, price: it.price ?? undefined })),
        evidence: deal.evidence_quote,
      });
      console.log(`[${i}/${places.length}] ${name}: ${quoteFound ? '✓' : '?'} ${deal.items.length} items`);
    } catch (e) {
      results.push({ ...base, status: 'error', error: String(e.message ?? e) });
    }
    await new Promise((r) => setTimeout(r, 500)); // be polite to small sites
  }

  const dir = path.join(process.cwd(), 'scripts', 'output');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `candidates-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  const counts = results.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  console.log('\nDone.', counts);
  console.log(`Review: ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

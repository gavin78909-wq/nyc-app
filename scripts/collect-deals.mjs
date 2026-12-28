#!/usr/bin/env node
// Deal collector: finds happy hours in our test areas and saves them for
// review, each with the web page it came from.
//
// How it works:
//   1. Google Places API (the official one, not scraping Google Maps) lists
//      bars and restaurants in each area, with address and website. The pin comes
//      from the city's address list, not Google, whose terms limit saving it.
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
// copied into data/deals.json with their source link.
//
// Run (from the nyc-app folder):
//   GOOGLE_PLACES_API_KEY=... ANTHROPIC_API_KEY=... node scripts/collect-deals.mjs
//   Options: --area williamsburg|greenpoint|dumbo|lic|ues   --limit 20   --dry-run (no Claude calls)
//
// Cost guide: Places Text Search is billed per request (roughly 15 to 25
// requests per full run). Claude is only called for pages that mention a
// happy hour, about 1 to 3 cents each.

import fs from 'node:fs';
import path from 'node:path';
import { makeWeb, htmlToText } from './lib/web.mjs';
import { makeExtractor, normalizeQuote as normalize } from './lib/claude.mjs';
import { lookupAddresses } from './lib/city-addresses.mjs';

const AREAS = {
  williamsburg: {
    label: 'Williamsburg, Brooklyn',
    box: { low: { latitude: 40.700, longitude: -73.972 }, high: { latitude: 40.7235, longitude: -73.936 } },
  },
  greenpoint: {
    label: 'Greenpoint, Brooklyn',
    box: { low: { latitude: 40.7215, longitude: -73.962 }, high: { latitude: 40.7395, longitude: -73.936 } },
  },
  dumbo: {
    label: 'DUMBO, Brooklyn',
    box: { low: { latitude: 40.6995, longitude: -73.995 }, high: { latitude: 40.7065, longitude: -73.981 } },
  },
  lic: {
    label: 'Long Island City, Queens',
    box: { low: { latitude: 40.737, longitude: -73.962 }, high: { latitude: 40.756, longitude: -73.93 } },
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
          'places.id,places.displayName,places.formattedAddress,places.websiteUri,places.businessStatus,places.primaryType,nextPageToken',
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
// robots.txt, fetching and HTML-to-text live in lib/web.mjs (shared with the
// daily refresh job).
const { fetchText, allowedByRobots } = makeWeb({ userAgent: USER_AGENT });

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
// The schema and the Claude call live in lib/claude.mjs (shared with the
// daily refresh job).
const extract = DRY_RUN ? null : await makeExtractor();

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
  // No match, no pin: "npm run locations" lists it once it's in data/deals.json.
  const pins = await lookupAddresses(places.map((p) => p.formattedAddress));
  const results = [];
  let i = 0;
  for (const p of places) {
    const pin = pins[i].point;
    i++;
    const name = p.displayName?.text ?? 'Unknown';
    const base = {
      googlePlaceId: p.id,
      name,
      area: p.area,
      address: p.formattedAddress,
      latitude: pin?.latitude,
      longitude: pin?.longitude,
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

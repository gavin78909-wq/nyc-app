#!/usr/bin/env node
// Finds each bar's Google place id, so the app can show its photo. Only the
// id is saved: Google allows that, but not saving the photos themselves.
//
// Run (from the nyc-app folder), once, and again after adding bars:
//   GOOGLE_PLACES_API_KEY=... node scripts/match-places.mjs
//   Options: --limit 20
//
// One Text Search request for each bar that has no id yet. Google gives some
// of those free every month; prices: https://developers.google.com/maps/billing-and-pricing/pricing

import fs from 'node:fs';
import { formatFeed } from './lib/format.mjs';
import { pickPlace } from './lib/place-match.mjs';

const FILE = new URL('../data/deals.json', import.meta.url);
const KEY = process.env.GOOGLE_PLACES_API_KEY;
if (!KEY) {
  console.error('Missing GOOGLE_PLACES_API_KEY. See README, "Photos of the bars".');
  process.exit(1);
}
const i = process.argv.indexOf('--limit');
const limit = i > 0 ? Number(process.argv[i + 1]) : Infinity;

const feed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const todo = feed.places.filter((p) => !p.googlePlaceId).slice(0, limit);
const missed = [];
let found = 0;
let stopped = false;

const save = () => {
  if (!found) return;
  feed.updatedAt = new Date().toISOString();
  fs.writeFileSync(FILE, formatFeed(feed));
};

try {
  for (const place of todo) {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': KEY,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.businessStatus',
      },
      body: JSON.stringify({
        textQuery: `${place.name}, ${place.address}`,
        locationBias: { circle: { center: { latitude: place.latitude, longitude: place.longitude }, radius: 500 } },
        pageSize: 5,
      }),
    });
    if (res.status === 429) {
      // Google allows a new project only so many searches a day.
      stopped = true;
      break;
    }
    if (!res.ok) throw new Error(`Places API ${res.status}: ${await res.text()}`);
    const hit = pickPlace(place, (await res.json()).places ?? []);
    if (hit) {
      place.googlePlaceId = hit.id;
      found++;
    } else missed.push(`${place.name}, ${place.address}`);
  }
} finally {
  save(); // keep what was found if Google stops answering partway
}

console.log(`Found ${found} of ${todo.length}.`);
if (stopped) console.log('Google\'s daily limit is used up. Run this again tomorrow for the rest.');
if (missed.length) console.log(`No clear match (these keep the big price):\n  ${missed.join('\n  ')}`);

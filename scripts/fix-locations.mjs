#!/usr/bin/env node
// Puts every pin where the bar's street address really is, using New York
// City's own address list. Free, and no key needed.
//
// Run (from the nyc-app folder) after adding a bar or changing an address:
//   npm run locations                        fix the pins in data/deals.json
//   npm run locations -- --dry-run           only show what would change
//   npm run locations -- --accept bar-a,bar-b
//                                            yes, move these too, even though it's
//                                            far or only next door was found
//
// A new bar doesn't need latitude or longitude: leave them out and this fills
// them in. Bars that would move over 400 m, or whose address the city doesn't
// know, are left where they are and listed in data/review/locations-report.md.
//
// To place one yourself (a museum's front door, say), set its entry in
// data/address-points.json to
//   { "address": "...", "latitude": ..., "longitude": ..., "how": "by hand", "why": "..." }
// with the same latitude and longitude in data/deals.json. Don't copy them from
// Google or Apple Maps: their terms limit saving them.

import fs from 'node:fs';
import { CITY_SOURCE, lookupAddresses } from './lib/city-addresses.mjs';
import { formatFeed } from './lib/format.mjs';
import { ASK_ABOVE_M, formatPoints, planMoves } from './lib/locations.mjs';
import { nyDate } from './lib/merge.mjs';

const DEALS = new URL('../data/deals.json', import.meta.url);
const POINTS = new URL('../data/address-points.json', import.meta.url);
const REPORT = new URL('../data/review/locations-report.md', import.meta.url);

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const at = args.indexOf('--accept');
const accept = new Set(at < 0 ? [] : (args[at + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean));

const feed = JSON.parse(fs.readFileSync(DEALS, 'utf8'));
const saved = fs.existsSync(POINTS) ? JSON.parse(fs.readFileSync(POINTS, 'utf8')).points : {};
const unknown = [...accept].filter((id) => !feed.places.some((p) => p.id === id));
if (unknown.length || (at >= 0 && !accept.size)) {
  console.error(unknown.length ? `No bar with this id: ${unknown.join(', ')}` : 'Which bars? Put their ids after --accept.');
  process.exit(1);
}

console.log(`Looking up ${feed.places.length} addresses in the city's list...`);
const plan = planMoves(feed.places, await lookupAddresses(feed.places.map((p) => p.address)), saved, accept);

const far = (m) => (m === undefined ? 'new' : `${m} m`);
const byDistance = (a, b) => (b.meters ?? 0) - (a.meters ?? 0);
plan.moved.sort(byDistance);
plan.held.sort(byDistance);
const typical = (list) => list.map((m) => m.meters ?? 0).sort((a, b) => a - b)[Math.floor(list.length / 2)];
const heldLine = (h) =>
  `${h.name} (\`${h.id}\`), ${h.address}: ${h.why}` +
  (h.nextDoor ? `. The closest number it has is ${h.nextDoor}, ${far(h.nextDoorMeters)} from our pin` : '');

console.log(`\nMoved ${plan.moved.length}${plan.moved.length ? ` (the middle one by ${typical(plan.moved)} m)` : ''}. Already right: ${plan.kept.length}. Need a look: ${plan.held.length}.`);
for (const m of plan.moved.slice(0, 15)) console.log(`  ${far(m.meters).padStart(6)}  ${m.id}, ${m.address}`);
if (plan.moved.length > 15) console.log(`          and ${plan.moved.length - 15} more`);
if (plan.held.length) console.log(`\nNeed a look (not moved):\n${plan.held.map((h) => `  ${heldLine(h)}`).join('\n')}`);

if (dryRun) {
  console.log('\nDry run: nothing was saved.');
} else {
  if (plan.moved.length) {
    // Phones only take a feed that's newer than the one they have.
    fs.writeFileSync(DEALS, formatFeed({ ...feed, updatedAt: new Date().toISOString(), places: plan.places }));
  }
  fs.writeFileSync(POINTS, formatPoints({ source: CITY_SOURCE, points: plan.points }));
  fs.writeFileSync(
    REPORT,
    [
      `# Bar locations, ${nyDate(new Date())}`,
      '',
      `Made by \`npm run locations\` from New York City's address list (${CITY_SOURCE}).`,
      '',
      `- Moved: ${plan.moved.length}${plan.moved.length ? `, the middle one by ${typical(plan.moved)} m` : ''}`,
      `- Already right: ${plan.kept.length}`,
      `- Need a look: ${plan.held.length}`,
      '',
      '## Need a look (not moved)',
      '',
      `These would move over ${ASK_ABOVE_M} m, or the city doesn't know the number. Check the address, then run`,
      '`npm run locations -- --accept the-id` to move one (to the closest number, if that is all there is).',
      '',
      ...(plan.held.length ? plan.held.map((h) => `- ${heldLine(h)}`) : ['Nothing.']),
      '',
      '## Moved',
      '',
      '| How far | Bar | Address |',
      '| --- | --- | --- |',
      ...plan.moved.map((m) => `| ${far(m.meters)} | ${m.name} (\`${m.id}\`) | ${m.address} |`),
      '',
    ].join('\n'),
  );
  console.log('\nSaved. The full list is in data/review/locations-report.md.');
}

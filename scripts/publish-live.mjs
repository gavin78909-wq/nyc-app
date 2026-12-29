// Asks Supabase to copy data/deals.json from main to the live feed, then waits
// until phones would get exactly these deals. Needs no keys: it can only
// publish what is already on main. Run by .github/workflows/refresh-deals.yml.

import fs from 'node:fs';

const { env } = JSON.parse(fs.readFileSync(new URL('../eas.json', import.meta.url), 'utf8')).build.production;
const BASE = env.EXPO_PUBLIC_SUPABASE_URL;
const mine = JSON.parse(fs.readFileSync(new URL('../data/deals.json', import.meta.url), 'utf8'));
const want = JSON.stringify(mine.places);

// GitHub can serve the old file for about 5 minutes after a merge.
for (let i = 0; i < 9; i++) {
  if (i) await new Promise((r) => setTimeout(r, 60_000));
  try {
    const res = await fetch(`${BASE}/functions/v1/publish-deals`, { method: 'POST' });
    if (res.status === 404) {
      console.log('::notice::The live deal feed is not turned on (docs/deal-refresh.md). Nothing published.');
      process.exit(0);
    }
    console.log(res.status, await res.text());
    const live = await fetch(`${BASE}/storage/v1/object/public/feeds/deals.json?t=${Date.now()}`);
    const feed = live.ok ? await live.json() : undefined;
    if (feed && JSON.stringify(feed.places) === want) {
      console.log('Phones now get these deals.');
      process.exit(0);
    }
    // Two merges close together: the later one is already out.
    if (feed && Date.parse(feed.updatedAt) > Date.parse(mine.updatedAt)) {
      console.log('Phones already get newer deals than these.');
      process.exit(0);
    }
  } catch (e) {
    console.log(String(e));
  }
}
console.error('The live feed still does not match data/deals.json.');
process.exit(1);

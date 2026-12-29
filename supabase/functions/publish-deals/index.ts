// Supabase Edge Function: copies data/deals.json from main on GitHub to the
// public feed that phones read (Storage, feeds/deals.json).
//
// Only what is merged into main can go out, and GitHub needs no Supabase key.
// Anyone may call it: it takes no input, and does nothing when the feed is
// already the same.
//
// Deploy (one time, from the nyc-app folder):
//   npx supabase functions deploy publish-deals --no-verify-jwt
// Needs the "feeds" bucket (supabase/migrations/0002_deals_feed.sql).

import { createClient } from 'npm:@supabase/supabase-js@2';
import { mainCommit, nextFeed } from './feed.mjs';

const REPO = 'gavin78909-wq/nyc-app';

// Supabase puts these here. The older name stops working in early 2027.
const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
const SECRET_KEY = keys ? JSON.parse(keys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405 });
  try {
    // Ask for the exact commit: GitHub can serve an old copy of "main" for about 5 minutes.
    const refs = await fetch(`https://github.com/${REPO}.git/info/refs?service=git-upload-pack`);
    if (!refs.ok) throw new Error(`GitHub refs ${refs.status}`);
    const commit = mainCommit(await refs.text());
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/data/deals.json`);
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const main = await res.text();

    const bucket = createClient(Deno.env.get('SUPABASE_URL')!, SECRET_KEY).storage.from('feeds');
    // An error here means nothing is live yet.
    const { data: live } = await bucket.download('deals.json');
    const next = nextFeed(main, await live?.text());
    if (next.changed) {
      const { error } = await bucket.upload('deals.json', new Blob([next.body!], { type: 'application/json' }), {
        upsert: true,
        contentType: 'application/json',
        cacheControl: '300',
      });
      if (error) throw error;
    }
    return Response.json({ changed: next.changed, places: next.places, updatedAt: next.updatedAt });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Not published. The last good feed stays up.' }, { status: 502 });
  }
});

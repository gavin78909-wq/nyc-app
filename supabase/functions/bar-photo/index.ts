// Supabase Edge Function: finds Google's photo of a bar.
//
// Google bills each photo load ($7 per 1,000 after 1,000 free a month), so
// every load is counted and it stops at PHOTO_MONTHLY_CAP (default 1000).
//
// Deploy (one time, from the nyc-app folder):
//   npx supabase functions deploy bar-photo --no-verify-jwt
//   npx supabase secrets set GOOGLE_PLACES_API_KEY=...
// The key stays on Supabase's servers. It is never put in the app.
// (--no-verify-jwt: guests see photos too. The monthly cap is the protection.)

import { createClient } from 'npm:@supabase/supabase-js@2';

// Supabase puts these here. The older names stop working in early 2027.
const keyFor = (name: string, old: string) => {
  const keys = Deno.env.get(name);
  return keys ? JSON.parse(keys).default : Deno.env.get(old)!;
};
const SECRET_KEY = keyFor('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const GOOGLE = 'https://places.googleapis.com/v1';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const key = Deno.env.get('GOOGLE_PLACES_API_KEY');
  if (!key) return json({ error: 'Photos are not switched on yet.' }, 503);

  const { placeId } = await req.json().catch(() => ({}));
  if (typeof placeId !== 'string' || !/^[\w-]{10,300}$/.test(placeId)) return json({ error: 'Which bar?' }, 400);

  // Photo names expire and may not be stored, so ask for a fresh one (free).
  const details = await fetch(`${GOOGLE}/places/${placeId}`, {
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'photos' },
  });
  if (!details.ok) return json({ error: 'Google could not find that bar.' }, 502);
  const photo = (await details.json()).photos?.[0];
  if (!photo) return json({});

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, SECRET_KEY);
  const cap = Number(Deno.env.get('PHOTO_MONTHLY_CAP') ?? 1000);
  const { data: allowed, error } = await admin.rpc('take_photo_load', { p_cap: cap });
  if (error) return json({ error: 'Photo limit is not set up.' }, 503);
  if (!allowed) return json({ error: 'No more photos this month.' }, 429);

  const media = await fetch(`${GOOGLE}/${photo.name}/media?maxWidthPx=800&skipHttpRedirect=true`, {
    headers: { 'X-Goog-Api-Key': key },
  });
  if (!media.ok) return json({ error: 'Google could not load that photo.' }, 502);
  const { photoUri } = await media.json();
  const author = photo.authorAttributions?.[0];
  // Google writes these as "//maps.google.com/..."
  const authorUri = author?.uri?.startsWith('//') ? `https:${author.uri}` : author?.uri;
  return json({ uri: photoUri, author: author?.displayName, authorUri });
});

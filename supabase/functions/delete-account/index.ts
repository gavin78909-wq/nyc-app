// Supabase Edge Function: deletes the signed-in user's account.
//
// Apple requires apps with sign-in to let people delete their account inside
// the app. Their verifications and credits are removed too (the tables use
// `on delete cascade`).
//
// Deploy (one time, from the nyc-app folder):
//   npx supabase functions deploy delete-account --no-verify-jwt
//
// For people who signed in with Apple, it also revokes the app's Apple
// sign-in (Apple asks for this: TN3194). That needs three secrets from a "Sign
// in with Apple" key (README, "Turning on accounts"). Without them the account
// is still deleted, just not unlinked at Apple:
//   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the whole .p8 file)

import { createClient } from 'npm:@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'npm:jose@5';

// Supabase puts these here. The older names stop working in early 2027.
const keyFor = (name: string, old: string) => {
  const keys = Deno.env.get(name);
  return keys ? JSON.parse(keys).default : Deno.env.get(old)!;
};
const SECRET_KEY = keyFor('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const PUBLIC_KEY = keyFor('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');

const APPLE = 'https://appleid.apple.com';
const APP_ID = 'com.gavin78909.nycapp';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
  const { data } = await createClient(url, PUBLIC_KEY).auth.getUser(token);
  if (!data.user) return json({ error: 'Sign in first.' }, 401);

  const admin = createClient(url, SECRET_KEY);
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) return json({ error: 'Could not delete your account. Please try again.' }, 500);

  // The account is already gone, so a problem at Apple isn't the person's problem.
  const { appleCode } = await req.json().catch(() => ({}));
  if (typeof appleCode === 'string') await revokeApple(appleCode).catch((e) => console.error('Apple revoke:', e));
  return json({ deleted: true });
});

async function revokeApple(code: string) {
  const [team, keyId, key] = ['APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY'].map((n) => Deno.env.get(n));
  if (!team || !keyId || !key) throw new Error('APPLE_* secrets are not set');
  const secret = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuer(team)
    .setSubject(APP_ID)
    .setAudience(APPLE)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(await importPKCS8(key.replaceAll('\\n', '\n'), 'ES256'));
  const post = async (path: string, params: Record<string, string>) => {
    const res = await fetch(APPLE + path, {
      method: 'POST',
      body: new URLSearchParams({ client_id: APP_ID, client_secret: secret, ...params }),
    });
    if (!res.ok) throw new Error(`${path} ${res.status} ${await res.text()}`);
    return res;
  };
  const tokens = await (await post('/auth/token', { grant_type: 'authorization_code', code })).json();
  await post('/auth/revoke', { token: tokens.refresh_token, token_type_hint: 'refresh_token' });
}

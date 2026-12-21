// Supabase Edge Function: deletes the signed-in user's account.
//
// Apple requires apps with sign-in to let people delete their account inside
// the app. Their verifications and credits are removed too (the tables use
// `on delete cascade`).
//
// Deploy (one time, from the nyc-app folder):
//   npx supabase functions deploy delete-account

import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data } = await asUser.auth.getUser();
  if (!data.user) return json({ error: 'Sign in first.' }, 401);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) return json({ error: 'Could not delete your account. Please try again.' }, 500);
  return json({ deleted: true });
});

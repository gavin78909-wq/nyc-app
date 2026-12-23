// Supabase Edge Function: answers deal questions with Claude and spends one
// credit per question.
//
// Deploy (one time, from the nyc-app folder):
//   npx supabase functions deploy ask-deals --no-verify-jwt
//   npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
// The key stays on Supabase's servers. It is never put in the app.

import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

// Supabase puts these here. The older names stop working in early 2027.
const keyFor = (name: string, old: string) => {
  const keys = Deno.env.get(name);
  return keys ? JSON.parse(keys).default : Deno.env.get(old)!;
};
const SECRET_KEY = keyFor('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const PUBLIC_KEY = keyFor('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');

const SYSTEM = `You help people in New York City find cheap drinks: beer for $5 or less and cocktails for $10 or less.
Answer only from the deals JSON you are given. Never invent a bar, price or time.
Each place has a category: "Happy hour" (drink and food deals during set hours), "Free" (free or pay-what-you-wish entry, such as museum free nights; its hours are the free hours) "Cheap eats" (meals $10 or less; its hours are opening hours) or "Cheap all day" (a bar whose regular prices are that cheap; its hours are opening hours).
When someone asks for free things, use only "Free" places; for food or a cheap meal, cheap eats and happy-hour food both count. "PWYW" means pay what you wish.
"activeNow" is whether it is on at the user's chosen time; "nextStarts" says when it next starts if not. For "tonight", include places that start later today.
Keep answers short and friendly: 2 to 5 short bullet points or sentences, plain text, no markdown headers.
Name the place, the deal and price, when it runs, and how far away it is when that is known.
Favor deals running at the user's chosen time, then the cheapest and closest.
If nothing fits, say so plainly and suggest the closest alternative from the list.
Remind people that prices can change, and that tapping a spot lets them confirm the deal for credits.`;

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

  // Who is asking?
  const { data: userData } = await createClient(url, PUBLIC_KEY).auth.getUser(token);
  const user = userData.user;
  if (!user) return json({ error: 'Sign in to use Ask AI.' }, 401);

  const { question, deals, whenLocal } = await req.json().catch(() => ({}));
  if (typeof question !== 'string' || !question.trim() || question.length > 500) {
    return json({ error: 'Ask a question up to 500 characters.' }, 400);
  }
  const dealList = Array.isArray(deals) ? deals.slice(0, 60) : [];

  if (!Deno.env.get('ANTHROPIC_API_KEY')) {
    return json({ error: 'Ask AI is not switched on yet (no Claude key on the server).' }, 503);
  }

  // Spend the credit first, so a failed payment can't get a free answer.
  const admin = createClient(url, SECRET_KEY);
  const { data: balance, error: spendError } = await admin.rpc('spend_credit', { p_user: user.id });
  if (spendError) {
    return json({ error: 'You are out of credits. Confirm a deal or two to earn more.' }, 402);
  }

  try {
    const client = new Anthropic(); // reads ANTHROPIC_API_KEY
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      output_config: { effort: 'low' },
      // If Claude declines a request, retry on a fallback model automatically.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content:
            `Time the user picked (New York): ${whenLocal ?? 'now'}\n\n` +
            `Deals near the user (JSON):\n${JSON.stringify(dealList)}\n\n` +
            `Question: ${question.trim()}`,
        },
      ],
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);

    if (response.stop_reason === 'refusal') {
      throw new Error('refused');
    }
    const answer = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    return json({ answer: answer || "I couldn't find an answer in the deals I have.", balance });
  } catch (e) {
    // Give the credit back if the answer failed.
    await admin.from('credit_ledger').insert({ user_id: user.id, amount: 1, reason: 'refund' });
    console.error('ask-deals failed', e);
    return json({ error: 'Ask AI had a problem. Your credit was refunded. Try again in a minute.' }, 500);
  }
});

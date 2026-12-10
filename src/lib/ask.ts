// Ask AI: sends your question plus nearby deals to the `ask-deals` server
// function, which asks Claude and spends 1 credit. The Claude key lives on
// the server only, never in the app.

import { supabase } from './supabase';

export type AskContextDeal = {
  name: string;
  area: string;
  address: string;
  minutesAway?: number;
  activeNow: boolean;
  hours: string;
  items: string[];
  source: string;
};

export async function askDeals(question: string, deals: AskContextDeal[], when: Date) {
  if (!supabase) throw new Error('Ask AI turns on once accounts are set up.');
  const { data, error } = await supabase.functions.invoke('ask-deals', {
    body: {
      question,
      deals,
      when: when.toISOString(),
      whenLocal: when.toLocaleString('en-US', { timeZone: 'America/New_York' }),
    },
  });
  if (error) {
    // The function sends back a friendly message for "out of credits".
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      const body = await ctx.json().catch(() => undefined);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  return data as { answer: string; balance: number };
}

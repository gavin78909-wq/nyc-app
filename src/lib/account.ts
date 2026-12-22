// The copy of your saved bars, plan and check-ins in your account, and
// suggestions for new bars. Everything also stays on the phone.

import { supabase } from './supabase';
import { UserState, readState } from './userState';

export async function loadAccountState(userId: string): Promise<UserState | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.from('user_state').select('data').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? readState(data.data) : undefined;
}

export async function saveAccountState(userId: string, state: UserState) {
  if (!supabase) return;
  const { error } = await supabase
    .from('user_state')
    .upsert({ user_id: userId, data: state, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export type Suggestion = { bar: string; area: string; deal: string; sourceUrl: string };

export async function sendSuggestion(s: Suggestion) {
  if (!supabase) throw new Error('Suggestions need an account, which is not set up yet.');
  const { error } = await supabase
    .from('suggestions')
    .insert({ bar: s.bar.trim(), area: s.area.trim() || null, deal: s.deal.trim(), source_url: s.sourceUrl.trim() });
  if (error) throw new Error("Couldn't send that. Check the link and try again.");
}

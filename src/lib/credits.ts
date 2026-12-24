// Deal verification and AI credits.
//
// Signed in (Supabase set up): everything goes through the database, and the
// server decides how many credits you earn, so nobody can give themselves
// free credits by editing the app.
//
// Not set up yet: saved on this phone so you can test the whole loop.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export const REWARD = {
  /** New accounts start with this many credits. */
  start: 10,
  /** Tapping Yes or No. */
  verify: 5,
  /** A No that also tells us the new price or hours. */
  correction: 10,
  /** One question to Ask AI. */
  askCost: 1,
};

export type WrongReason = 'price' | 'hours' | 'gone' | 'closed';

export const WRONG_REASONS: { key: WrongReason; label: string }[] = [
  { key: 'price', label: 'Prices changed' },
  { key: 'hours', label: 'Different days or times' },
  { key: 'gone', label: 'No happy hour anymore' },
  { key: 'closed', label: 'Place is closed for good' },
];

export type Verification = {
  placeId: string;
  answer: 'yes' | 'no';
  reason?: WrongReason;
  /** Free text: "beer is $7 now", "ends at 6 not 7". */
  details?: string;
  at: string; // ISO
};

/** Credits earned for this answer (matches the server's rule). */
export function rewardFor(v: Pick<Verification, 'answer' | 'details'>) {
  return v.answer === 'no' && v.details?.trim() ? REWARD.correction : REWARD.verify;
}

const LOCAL_VERIFS = 'verifications:v1';
const LOCAL_CREDITS = 'credits:v1';

async function localVerifs(): Promise<Verification[]> {
  const raw = await AsyncStorage.getItem(LOCAL_VERIFS);
  return raw ? JSON.parse(raw) : [];
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

async function signedInUserId() {
  if (!supabase) return undefined;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id;
}

/** Place ids you already verified today (one per place per day). */
export async function verifiedToday(): Promise<Set<string>> {
  const today = new Date();
  const uid = await signedInUserId();
  if (supabase && uid) {
    const start = new Date(today);
    start.setHours(0, 0, 0, 0);
    const { data } = await supabase
      .from('verifications')
      .select('place_id')
      .eq('user_id', uid)
      .gte('created_at', start.toISOString());
    return new Set((data ?? []).map((r) => r.place_id as string));
  }
  const all = await localVerifs();
  return new Set(all.filter((v) => sameDay(new Date(v.at), today)).map((v) => v.placeId));
}

export async function getBalance(): Promise<number> {
  const uid = await signedInUserId();
  if (supabase && uid) {
    const { data, error } = await supabase.rpc('credit_balance');
    if (error) throw error;
    return Number(data ?? 0);
  }
  const raw = await AsyncStorage.getItem(LOCAL_CREDITS);
  return raw === null ? REWARD.start : Number(raw);
}

/** Saves a verification and returns { earned, balance }. */
export async function submitVerification(v: Verification) {
  const uid = await signedInUserId();
  if (supabase && uid) {
    const { data, error } = await supabase.rpc('submit_verification', {
      p_place_id: v.placeId,
      p_answer: v.answer,
      p_reason: v.reason ?? null,
      p_details: v.details ?? null,
    });
    // Supabase's error is a plain object, which would show as "[object Object]".
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return { earned: Number(row.earned), balance: Number(row.balance) };
  }

  const all = await localVerifs();
  if (all.some((x) => x.placeId === v.placeId && sameDay(new Date(x.at), new Date()))) {
    throw new Error('You already checked this spot today. Thanks!');
  }
  const earned = rewardFor(v);
  const balance = (await getBalance()) + earned;
  await AsyncStorage.multiSet([
    [LOCAL_VERIFS, JSON.stringify([...all, v])],
    [LOCAL_CREDITS, String(balance)],
  ]);
  return { earned, balance };
}

export type PlaceStats = { yes7d: number; no7d: number; lastYes?: string };

/** Community "confirmed this week" counts, when accounts are on. */
export async function loadPlaceStats(): Promise<Map<string, PlaceStats>> {
  const out = new Map<string, PlaceStats>();
  if (supabase) {
    const { data } = await supabase.from('place_verification_stats').select('*');
    for (const r of data ?? []) {
      out.set(r.place_id, { yes7d: r.yes_7d, no7d: r.no_7d, lastYes: r.last_yes ?? undefined });
    }
    return out;
  }
  // On-phone mode: just your own answers.
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  for (const v of await localVerifs()) {
    if (new Date(v.at).getTime() < weekAgo) continue;
    const s = out.get(v.placeId) ?? { yes7d: 0, no7d: 0 };
    if (v.answer === 'yes') {
      s.yes7d++;
      s.lastYes = v.at;
    } else s.no7d++;
    out.set(v.placeId, s);
  }
  return out;
}

/** How many prices you've checked, ever: plain answers, and ones with details. */
export async function answerCounts(): Promise<{ confirmed: number; corrected: number }> {
  // Answers saved on this phone, plus the ones in your account.
  const all: Pick<Verification, 'answer' | 'details'>[] = await localVerifs();
  const uid = await signedInUserId();
  if (supabase && uid) {
    const { data, error } = await supabase.from('verifications').select('answer, details').eq('user_id', uid);
    if (error) throw error;
    all.push(...(data ?? []).map((r) => ({ answer: r.answer, details: r.details ?? undefined })));
  }
  const corrected = all.filter((v) => rewardFor(v) === REWARD.correction).length;
  return { confirmed: all.length - corrected, corrected };
}

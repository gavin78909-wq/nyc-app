// Connection to Supabase (accounts, verifications, credits, Ask AI).
//
// Until you add your keys, `supabase` is null and the app runs in
// "on this phone" mode: verifications and credits are saved on the phone
// and Ask AI shows a "coming soon" message. See README, "Turning on accounts".

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Expo reads these from the `.env` file (they must start with EXPO_PUBLIC_).
// The anon key is safe to ship in the app; row-level security protects data.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: 'pkce',
        },
      })
    : null;

export const accountsEnabled = supabase !== null;

/** Ask AI also needs the ask-deals function and a Claude key on the server. */
export const askEnabled = accountsEnabled && process.env.EXPO_PUBLIC_ASK_AI === '1';

// Downloads the live deals feed and keeps the last good copy on the phone.
//
// A daily job publishes data/deals.json to a public URL. The app shows the
// newest of: the copy bundled in the app, the cached copy, the download.
// With no feed URL set, the app just uses the bundled copy (as before).
// Nothing here throws: failures come back as { ok: false }.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BUNDLED_FEED, DealsFeed } from '../data/deals';
import { chooseNewer, isNewer, resolveFeedUrl, validateFeed } from './feedCore';

// Expo inlines EXPO_PUBLIC_* at build time (they must be written out in full).
export const FEED_URL = resolveFeedUrl(
  process.env.EXPO_PUBLIC_DEALS_FEED_URL,
  process.env.EXPO_PUBLIC_SUPABASE_URL,
);

const CACHE_KEY = 'dealsFeed:v1';
const TIMEOUT_MS = 8000;

export type FeedSource = 'bundled' | 'cache' | 'live';

/** The cached feed if it's valid and newer than the bundled one. */
export async function loadCachedFeed(): Promise<{ feed: DealsFeed; source: FeedSource }> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    const cached = raw ? validateFeed(JSON.parse(raw)) : undefined;
    if (cached && isNewer(cached, BUNDLED_FEED)) return { feed: cached, source: 'cache' };
  } catch {
    // Unreadable cache: fall back to the bundled copy.
  }
  return { feed: BUNDLED_FEED, source: 'bundled' };
}

export type FetchResult =
  | { ok: true; feed: DealsFeed }
  | { ok: false; error: string };

/** Downloads and checks the feed; caches it if it's newer than what we have. */
export async function fetchFeed(): Promise<FetchResult> {
  if (!FEED_URL) return { ok: false, error: 'No feed URL set' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(FEED_URL, {
      signal: ctrl.signal,
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const feed = validateFeed(await res.json());
    if (!feed) return { ok: false, error: 'Feed failed validation' };
    const { feed: have } = await loadCachedFeed();
    if (chooseNewer(have, feed) === feed) {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(feed)).catch(() => {});
    }
    return { ok: true, feed };
  } catch (e) {
    return { ok: false, error: ctrl.signal.aborted ? 'Timed out' : e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}

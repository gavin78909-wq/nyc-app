// The deals the app shows. Starts with the bundled copy right away, then
// swaps in the cached copy, then the live download (only ever newer data).
// Checks again when you come back to the app after 15+ minutes.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { BUNDLED_FEED, DealsFeed, Place } from '../data/deals';
import { FEED_URL, FeedSource, fetchFeed, loadCachedFeed } from './feed';
import { isNewer, visiblePlaces } from './feedCore';

const REFETCH_AFTER_MS = 15 * 60 * 1000;

export type DealsFeedState = {
  /** Places to show ("gone" ones hidden). */
  places: Place[];
  updatedAt: string;
  refreshing: boolean;
  refresh: () => Promise<void>;
  source: FeedSource;
  /** False when no feed URL is set (bundled data only). */
  canRefresh: boolean;
};

export function useDealsFeed(): DealsFeedState {
  const [feed, setFeed] = useState<DealsFeed>(BUNDLED_FEED);
  const [source, setSource] = useState<FeedSource>('bundled');
  const [refreshing, setRefreshing] = useState(false);
  const feedRef = useRef(feed);
  const lastFetch = useRef(0);
  const inFlight = useRef<Promise<void> | null>(null);

  // Only ever move to newer data. Same data from the network still counts
  // as "live" (it's confirmed current), but keeps the same object so the
  // map doesn't redraw.
  const apply = useCallback((next: DealsFeed, from: FeedSource) => {
    if (isNewer(next, feedRef.current)) {
      feedRef.current = next;
      setFeed(next);
      setSource(from);
    } else if (from === 'live' && next.updatedAt === feedRef.current.updatedAt) {
      setSource('live');
    }
  }, []);

  const load = useCallback(async () => {
    if (!FEED_URL) return;
    if (inFlight.current) return inFlight.current;
    lastFetch.current = Date.now();
    inFlight.current = (async () => {
      const res = await fetchFeed();
      if (res.ok) apply(res.feed, 'live');
    })().finally(() => {
      inFlight.current = null;
    });
    return inFlight.current;
  }, [apply]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  // Cache first, then network.
  useEffect(() => {
    let alive = true;
    loadCachedFeed().then(({ feed: cached, source: from }) => {
      if (alive && from === 'cache') apply(cached, 'cache');
      if (alive) load();
    });
    return () => {
      alive = false;
    };
  }, [apply, load]);

  // Back in the foreground after a while: check again (quietly).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastFetch.current > REFETCH_AFTER_MS) load();
    });
    return () => sub.remove();
  }, [load]);

  const places = useMemo(() => visiblePlaces(feed.places), [feed]);

  return { places, updatedAt: feed.updatedAt, refreshing, refresh, source, canRefresh: !!FEED_URL };
}

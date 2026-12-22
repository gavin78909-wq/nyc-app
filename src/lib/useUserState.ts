// Your saved bars, plan and check-ins. Saved on this phone right away, and
// joined up with the copy in your account a moment later when you're signed in.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadAccountState, saveAccountState } from './account';
import { loadCheckIns } from './checkins';
import { EMPTY, UserState, mergeStates, readState } from './userState';

const KEY = 'user-state:v1';
/** Whose account this phone's copy belongs to, and which version they last agreed on. */
const SYNC = 'user-state-sync:v1';
type Sync = { owner: string; version: string };
const JOIN_AFTER_MS = 1500;

export function useUserState(userId: string | undefined) {
  const [state, setState] = useState<UserState>(EMPTY);
  const [ready, setReady] = useState(false);
  const latest = useRef(state);
  const user = useRef(userId);
  user.current = userId;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Joins run one after another, never at the same time. */
  const queue = useRef<Promise<void>>(Promise.resolve());

  const keep = useCallback((next: UserState) => {
    latest.current = next;
    setState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(KEY);
      // Before 1.1 only check-ins were saved, on their own.
      const next = raw ? readState(JSON.parse(raw)) : { ...EMPTY, checkIns: await loadCheckIns() };
      latest.current = next;
      setState(next);
    })()
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  /** Makes the phone and the account the same. Throws when offline. */
  const join = useCallback(
    (uid: string) => {
      const run = async () => {
        const [account, rawSync] = await Promise.all([loadAccountState(uid), AsyncStorage.getItem(SYNC)]);
        if (user.current !== uid) return; // signed out meanwhile
        const sync: Sync | undefined = rawSync ? JSON.parse(rawSync) : undefined;
        const next = joined(latest.current, account, sync, uid);
        if (next !== latest.current) keep(next);
        if (next !== account) await saveAccountState(uid, next);
        if (user.current === uid) await AsyncStorage.setItem(SYNC, JSON.stringify({ owner: uid, version: next.updatedAt }));
      };
      const mine = queue.current.then(run);
      queue.current = mine.catch(() => {});
      return mine;
    },
    [keep],
  );

  // On sign-in, at launch, and each time you come back to the app.
  useEffect(() => {
    if (!ready || !userId) return;
    // Offline: the phone's copy is still right, and it joins up next time.
    const go = () => join(userId).catch(() => {});
    go();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && go());
    return () => sub.remove();
  }, [ready, userId, join]);

  const update = useCallback(
    (change: (s: UserState) => Partial<UserState> | undefined) => {
      const changes = change(latest.current);
      if (!changes) return;
      keep({ ...latest.current, ...changes, updatedAt: new Date().toISOString() });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (user.current) join(user.current).catch(() => {});
      }, JOIN_AFTER_MS);
    },
    [keep, join],
  );

  /** Before signing out: makes sure your account has everything, or throws. */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (user.current) await join(user.current);
  }, [join]);

  /** After signing out: takes your things off this phone. */
  const clear = useCallback(async () => {
    clearTimeout(timer.current);
    keep(EMPTY);
    await AsyncStorage.removeItem(SYNC);
  }, [keep]);

  return { state, ready, update, flush, clear };
}

function joined(phone: UserState, account: UserState | undefined, sync: Sync | undefined, uid: string): UserState {
  const now = () => new Date().toISOString();
  // Nobody's yet: you were a guest until now.
  if (!sync) return account ? { ...mergeStates(phone, account), updatedAt: now() } : phone;
  // Someone else's: theirs is safe in their account.
  if (sync.owner !== uid) return account ?? { ...EMPTY, updatedAt: now() };
  if (!account || account.updatedAt === sync.version) return phone;
  if (phone.updatedAt === sync.version) return account;
  // Both changed since they last agreed.
  return { ...mergeStates(phone, account, false), updatedAt: now() };
}

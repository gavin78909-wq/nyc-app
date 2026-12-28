// Everything the tabs share: the deals, the time you picked, where you are,
// your account, and what you've saved, planned and checked in to.

import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState as Phone } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import type { Session } from '@supabase/supabase-js';

import { CHECK_IN_RADIUS_M } from '../config';
import type { Category, Place } from '../data/deals';
import type { Category as SpotCategory } from '../data/spots';
import { Suggestion, sendSuggestion } from './account';
import { alertsOn, setReminders, turnAlertsOff, turnAlertsOn } from './alerts';
import * as auth from './auth';
import type { CheckIn } from './checkins';
import {
  PlaceStats,
  WrongReason,
  answerCounts,
  getBalance,
  loadPlaceStats,
  submitVerification,
  verifiedToday,
} from './credits';
import { activeDeal, categoryOf, dealOnNight, isOnMap } from './deals';
import { LatLng, distanceMeters } from './geo';
import { LEVEL_LABEL, Level, levelFor } from './levels';
import { Neighborhood, findNeighborhood, loadNeighborhoods } from './neighborhoods';
import { dayOf, nightName, nightOf } from './nights';
import { NightPlan, insertStop, schedule, startFor, withStart } from './plan';
import { Activity, POINTS, pointsFor } from './points';
import { remindersFor } from './reminders';
import { accountsEnabled, supabase } from './supabase';
import { DealsFeedState, useDealsFeed } from './useDealsFeed';
import { useUserState } from './useUserState';

/** Is this point roughly in NYC? */
const inNYC = (p: LatLng) => distanceMeters(p, { latitude: 40.73, longitude: -73.95 }) < 40000;

export type LocationProblem = 'off' | 'outside' | 'failed';

const AGE_KEY = 'age-ok-v1';
const ONBOARDED_KEY = 'onboarded:v1';

/** First launch, in order. 'done' = the app itself. */
export type Stage = 'loading' | 'age' | 'welcome' | 'location' | 'alerts' | 'tour' | 'done';

export type Answer = { answer: 'yes' | 'no'; reason?: WrongReason; details?: string };

function useAppState() {
  // ── First launch ──
  const [stage, setStageState] = useState<Stage>('loading');
  useEffect(() => {
    AsyncStorage.multiGet([AGE_KEY, ONBOARDED_KEY])
      .then(([[, age], [, done]]) => setStageState(age !== 'yes' ? 'age' : done !== 'yes' ? 'welcome' : 'done'))
      .catch(() => setStageState('age'));
  }, []);
  const setStage = useCallback((s: Stage) => {
    setStageState((was) => {
      if (was === 'age') AsyncStorage.setItem(AGE_KEY, 'yes').catch(() => {});
      return s;
    });
    if (s === 'tour' || s === 'done') AsyncStorage.setItem(ONBOARDED_KEY, 'yes').catch(() => {});
  }, []);
  /** Past the questions, so the app may use what you allowed. */
  const started = stage === 'tour' || stage === 'done';

  // ── Where you are (read while the app is open; never in the background) ──
  const [me, setMe] = useState<LatLng>();
  const [locationProblem, setLocationProblem] = useState<LocationProblem>();

  /** Asks the phone if it hasn't yet. Undefined = no usable place, see locationProblem. */
  const locate = useCallback(async (): Promise<LatLng | undefined> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationProblem('off');
        return undefined;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setMe(p);
      setLocationProblem(inNYC(p) ? undefined : 'outside');
      return inNYC(p) ? p : undefined;
    } catch {
      setLocationProblem('failed');
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (started) locate();
  }, [started, locate]);

  // ── Time: "now" ticks every minute; or a time you picked ──
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const t = setInterval(tick, 60000);
    // The timer stops while the app is in the background.
    const sub = Phone.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);
  const [pickedTime, setWhen] = useState<Date | null>(null);
  // A time you picked is forgotten once that night is over.
  const when = pickedTime && nightOf(pickedTime) >= nightOf(now) ? pickedTime : null;
  const at = when ?? now;

  // ── Deals: only bars with beer ≤ $5 or cocktails ≤ $10 ──
  const feed: DealsFeedState = useDealsFeed();
  const places = useMemo(() => feed.places.filter(isOnMap), [feed.places]);
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);

  // ── Account ──
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const user = session?.user;
  const signedIn = !!user;
  const { state: mine, ready, update, flush, clear } = useUserState(user?.id);

  // ── Price checks ──
  const [credits, setCredits] = useState<number>();
  const [verified, setVerified] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<Map<string, PlaceStats>>(new Map());
  const [answers, setAnswers] = useState({ confirmed: 0, corrected: 0 });

  const refreshChecks = useCallback(async () => {
    try {
      const [b, v, s, a] = await Promise.all([getBalance(), verifiedToday(), loadPlaceStats(), answerCounts()]);
      setCredits(b);
      setVerified(v);
      setStats(s);
      setAnswers(a);
    } catch {
      // Offline; try again on the next action.
    }
  }, []);
  useEffect(() => {
    refreshChecks();
  }, [refreshChecks, user?.id]);

  const verify = async (place: Place, a: Answer) => {
    const res = await submitVerification({ placeId: place.id, ...a, at: new Date().toISOString() });
    refreshChecks();
    return res;
  };

  // ── Saved bars and the plan ──
  const tonight = nightOf(now);
  // Last night's plan is over.
  const plan = useMemo(
    (): NightPlan => (mine.plan.night >= tonight ? withStart(mine.plan, byId) : { night: tonight, ids: [] }),
    [mine.plan, tonight, byId],
  );

  // Stable functions, so the cards that get them don't redraw every time.
  const live = useRef({ plan, at, now, when, byId });
  live.current = { plan, at, now, when, byId };

  const toggleSaved = useCallback(
    (id: string) => update((s) => ({ saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [id, ...s.saved] })),
    [update],
  );

  const setPlan = useCallback((plan: NightPlan) => update(() => ({ plan })), [update]);

  /**
   * A plan is for one night: the one you picked on Discover when you added its
   * first bar. After that, each bar goes where it fits the night best.
   */
  const togglePlan = useCallback(
    (id: string) => {
      const { plan, at, now, when, byId } = live.current;
      const place = byId.get(id);
      if (plan.ids.includes(id)) return setPlan({ ...plan, ids: plan.ids.filter((x) => x !== id) });
      if (!place) return;
      const fresh = () => setPlan({ ...startFor(place, at, !!when), ids: [id] });
      const add = () => setPlan({ ...plan, ids: insertStop(plan, place, byId) });
      const night = nightOf(at);
      if (plan.ids.length === 0) return fresh();
      if (night === plan.night) return add();
      const [was, wanted] = [nightName(plan.night, now), nightName(night, now)];
      Alert.alert(`Your plan is for ${inText(was)}`, `You're looking at ${inText(wanted)}.`, [
        { text: `Start a new plan for ${inText(wanted)}`, onPress: fresh },
        { text: `Add it to ${inText(was)}'s plan`, onPress: add },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [setPlan],
  );

  const clearPlan = () => setPlan({ night: tonight, ids: [] });

  const suggest = async (s: Suggestion) => {
    await sendSuggestion(s);
    update((m) => ({ suggested: m.suggested + 1 }));
  };

  // ── Neighborhoods you've filled in ──
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [neighborhoodsFailed, setNeighborhoodsFailed] = useState(false);
  useEffect(() => {
    loadNeighborhoods().then(setNeighborhoods).catch(() => setNeighborhoodsFailed(true));
  }, []);

  const levels = useMemo(() => {
    const byHood = new Map<string, CheckIn[]>();
    for (const c of mine.checkIns) byHood.set(c.neighborhoodCode, [...(byHood.get(c.neighborhoodCode) ?? []), c]);
    return new Map<string, Level>([...byHood].map(([code, list]) => [code, levelFor(list)]));
  }, [mine.checkIns]);

  /** Checks in if you're there. Returns what happened, to show on the bar's page. */
  const checkIn = async (place: Place): Promise<{ ok: boolean; text: string }> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return { ok: false, text: 'Location permission is needed to check in.' };
      // Balanced can be off by a block, which is most of the check-in distance.
      // Indoors the finer reading can fail, so take the rougher one then.
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() =>
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      );
      const meters = distanceMeters(pos.coords, place);
      // Dev builds skip the distance check so you can test from home.
      if (meters > CHECK_IN_RADIUS_M && !__DEV__) {
        // With Precise Location off, the phone only says roughly which part of town you're in.
        if ((pos.coords.accuracy ?? 0) > 1000 && meters < (pos.coords.accuracy ?? 0) * 2) {
          return { ok: false, text: 'Your phone only gave a rough location. Try again, or check that Precise Location is on for this app in Settings.' };
        }
        return { ok: false, text: `You're about ${awayWords(meters)} away. Check in when you're at the bar.` };
      }
      let hoods = neighborhoods;
      if (!hoods.length) {
        hoods = await loadNeighborhoods();
        setNeighborhoods(hoods);
        setNeighborhoodsFailed(false);
      }
      const hood = findNeighborhood(place, hoods);
      if (!hood) return { ok: false, text: "Couldn't tell which neighborhood this is in." };
      const time = new Date();
      let before: CheckIn[] = [];
      let again = false;
      const visit: CheckIn = {
        spotId: place.id,
        neighborhoodCode: hood.code,
        category: CHECK_IN_CATEGORY[categoryOf(place)],
        pricePaid: activeDeal(place, time, 'best', true)?.best.price ?? 0,
        at: time.toISOString(),
      };
      update((s) => {
        before = s.checkIns;
        again = before.some((c) => c.spotId === place.id && new Date(c.at).toDateString() === time.toDateString());
        return again ? undefined : { checkIns: [...before, visit] };
      });
      if (again) return { ok: false, text: 'Already checked in here today.' };
      const isNew = !before.some((c) => c.spotId === place.id);
      const level = levelFor([...before, visit].filter((c) => c.neighborhoodCode === hood.code));
      const points = isNew ? ` +${POINTS.newBar} points.` : '';
      return { ok: true, text: `Checked in.${points} ${hood.name} is now ${LEVEL_LABEL[level]} on your map.` };
    } catch (e) {
      return { ok: false, text: `Couldn't check in: ${e instanceof Error ? e.message : e}` };
    }
  };

  // ── Points ──
  const activity: Activity = useMemo(
    () => ({
      ...answers,
      suggested: mine.suggested,
      bars: new Set(mine.checkIns.map((c) => c.spotId)).size,
      neighborhoods: levels.size,
      local: [...levels.values()].filter((l) => l === 'local').length,
    }),
    [answers, mine.suggested, mine.checkIns, levels],
  );

  // ── Alerts ──
  const [alerts, setAlerts] = useState(false);
  useEffect(() => {
    alertsOn().then(setAlerts).catch(() => {});
  }, []);
  /** False = the phone's settings don't allow it. */
  const changeAlerts = async (on: boolean) => {
    if (!on) {
      setAlerts(false);
      await turnAlertsOff();
      return true;
    }
    const ok = await turnAlertsOn();
    setAlerts(ok);
    return ok;
  };

  // Set again whenever something they're about changes.
  const lastSet = useRef('');
  useEffect(() => {
    if (!alerts || !ready) return;
    const t = setTimeout(() => {
      const time = new Date();
      const find = (ids: string[]) => ids.map((id) => byId.get(id)).filter((p) => p !== undefined);
      const timed = (p: Place) => categoryOf(p) !== 'all-day';
      const planned = schedule(plan, find(plan.ids)).map((s) => ({ place: s.place, startsAt: s.arrive }));
      // The coming week. Bars that are cheap whenever they're open don't "start".
      const nights = [0, 1, 2, 3, 4, 5, 6].map((n) => {
        const d = dayOf(tonight);
        d.setDate(d.getDate() + n);
        return d;
      });
      const saved = find(mine.saved)
        .filter(timed)
        .flatMap((p) => nights.flatMap((d) => dealOnNight(p, d, time) ?? []));
      const start = (d: { place: Place; startsAt: Date }) => ({
        id: d.place.id,
        name: d.place.name,
        startsAt: d.startsAt,
      });
      const list = remindersFor(planned.map(start), saved.map(start), time);
      const key = JSON.stringify(list);
      if (key === lastSet.current) return;
      lastSet.current = key;
      setReminders(list).catch(() => (lastSet.current = ''));
    }, 1000);
    return () => clearTimeout(t);
  }, [alerts, ready, plan, mine.saved, byId, tonight]);
  useEffect(() => {
    if (!alerts) lastSet.current = '';
  }, [alerts]);

  const signOut = async () => {
    await flush();
    await auth.signOut();
    await clear();
  };
  const deleteAccount = async () => {
    if (await auth.deleteAccount()) await clear();
  };

  return {
    stage,
    setStage,
    /** Undefined outside the city: every bar would be hours away. */
    me: me && inNYC(me) ? me : undefined,
    locate,
    locationProblem,
    dismissLocationProblem: () => setLocationProblem(undefined),
    now,
    when,
    setWhen,
    at,
    feed,
    places,
    byId,
    accountsEnabled,
    signedIn,
    needsSignIn: accountsEnabled && !signedIn,
    name: (user?.user_metadata?.full_name ?? user?.user_metadata?.name) as string | undefined,
    email: user?.email,
    signOut,
    deleteAccount,
    credits,
    setCredits,
    verified,
    stats,
    verify,
    saved: mine.saved,
    toggleSaved,
    plan,
    setPlan,
    togglePlan,
    clearPlan,
    suggest,
    checkIns: mine.checkIns,
    checkIn,
    neighborhoods,
    neighborhoodsFailed,
    levels,
    activity,
    points: pointsFor(activity),
    alerts,
    changeAlerts,
  };
}

/** Mid-sentence: "tonight", "tomorrow", "Friday". */
const inText = (night: string) => (night === 'Tonight' || night === 'Tomorrow' ? night.toLowerCase() : night);

/** "700 feet" or "1.2 miles". */
const awayWords = (meters: number) =>
  meters < 300 ? `${Math.round((meters * 3.281) / 50) * 50} feet` : `${(meters / 1609).toFixed(1)} miles`;

/** Check-ins count toward neighborhood levels by kind of outing. */
const CHECK_IN_CATEGORY: Record<Category, SpotCategory> = {
  'happy-hour': 'happy-hour',
  free: 'free-museum',
  'cheap-eats': 'cheap-eats',
  'all-day': 'happy-hour',
};

const AppContext = createContext<ReturnType<typeof useAppState> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  return <AppContext.Provider value={useAppState()}>{children}</AppContext.Provider>;
}

export function useApp() {
  const app = useContext(AppContext);
  if (!app) throw new Error('useApp needs <AppProvider> above it');
  return app;
}

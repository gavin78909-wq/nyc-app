import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon, PROVIDER_GOOGLE } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import type { Session } from '@supabase/supabase-js';

import { CHECK_IN_RADIUS_M, DEALS_REGION, USE_GOOGLE_MAPS_ON_IOS } from './src/config';
import { AREA_LABEL, Category, Place } from './src/data/deals';
import { Category as SpotCategory, SPOTS, isFresh } from './src/data/spots';
import { CheckIn, loadCheckIns, saveCheckIns } from './src/lib/checkins';
import { LatLng, distanceMeters } from './src/lib/geo';
import { Level, fillColor, levelFor, strokeColor, strokeWidth } from './src/lib/levels';
import { Neighborhood, findNeighborhood, loadNeighborhoods } from './src/lib/neighborhoods';
import {
  ActiveDeal,
  Filter,
  TIER_COLOR,
  TIER_LABEL,
  activeDeal,
  isOnMap,
  matchesMapFilter,
  CATEGORY_LABEL,
  categoryOf,
  describeWindows,
  formatPrice,
  formatTime,
  itemScore,
  nextStart,
  pinLabel,
  travelMinutes,
} from './src/lib/deals';
import {
  PlaceStats,
  WrongReason,
  getBalance,
  loadPlaceStats,
  submitVerification,
  verifiedToday,
} from './src/lib/credits';
import { accountsEnabled, supabase } from './src/lib/supabase';
import { AskContextDeal, askDeals } from './src/lib/ask';
import { useDealsFeed } from './src/lib/useDealsFeed';
import { formatUpdatedAgo } from './src/lib/feedCore';
import { TopBar } from './src/components/TopBar';
import { TimePicker } from './src/components/TimePicker';
import { BottomSheet } from './src/components/BottomSheet';
import { DealList, Row } from './src/components/DealList';
import { PlaceDetails } from './src/components/PlaceDetails';
import { AccountSheet } from './src/components/AccountSheet';
import { AskAI } from './src/components/AskAI';
import { AgeGate } from './src/components/AgeGate';
import { ProgressHeader } from './src/components/ProgressHeader';

export default function App() {
  return (
    <SafeAreaProvider>
      <MapScreen />
      <AgeGate />
    </SafeAreaProvider>
  );
}

const TIER_RANK = { steal: 0, great: 1, good: 2, deal: 3 } as const;

/** Is this point roughly in NYC? (Otherwise we don't center on you.) */
const inNYC = (p: LatLng) => distanceMeters(p, { latitude: 40.73, longitude: -73.95 }) < 40000;

function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  // ── Where you are (read while the app is open; never in the background) ──
  const [me, setMe] = useState<LatLng>();
  const [locNote, setLocNote] = useState<string>();

  const locate = useCallback(async (recenter: boolean) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocNote('Turn on location to sort deals by distance.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setMe(p);
      setLocNote(inNYC(p) ? undefined : "You're outside NYC, so travel times are from far away.");
      if (recenter && inNYC(p)) {
        mapRef.current?.animateToRegion({ ...p, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 600);
      }
    } catch {
      setLocNote("Couldn't get your location.");
    }
  }, []);

  useEffect(() => {
    locate(true);
  }, [locate]);

  // ── Time: "now" ticks every minute; or a time you picked ──
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  const [when, setWhen] = useState<Date | null>(null);
  const at = when ?? now;
  const [showTime, setShowTime] = useState(false);

  // ── Deals: bundled copy first, then the live feed (only ever newer) ──
  const feed = useDealsFeed();
  // The premise: only spots with beer ≤ $5 or cocktails ≤ $10 are on the map.
  const places = useMemo(() => feed.places.filter(isOnMap), [feed.places]);

  // ── Filters ──
  const [filter, setFilter] = useState<Filter>('best');
  const [query, setQuery] = useState('');

  // ── Account and credits ──
  const [session, setSession] = useState<Session | null>(null);
  const [credits, setCredits] = useState<number>();
  const [verified, setVerified] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<Map<string, PlaceStats>>(new Map());
  const [showAccount, setShowAccount] = useState(false);
  const [showAsk, setShowAsk] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const refreshCredits = useCallback(async () => {
    try {
      const [b, v, s] = await Promise.all([getBalance(), verifiedToday(), loadPlaceStats()]);
      setCredits(b);
      setVerified(v);
      setStats(s);
    } catch {
      // Offline or not set up yet; try again on the next action.
    }
  }, []);

  useEffect(() => {
    refreshCredits();
  }, [refreshCredits, session?.user.id]);

  const signedIn = !!session;
  const needsSignIn = accountsEnabled && !signedIn;

  // ── Neighborhood layer (from the starter app) ──
  const [showHoods, setShowHoods] = useState(false);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [checkInMsg, setCheckInMsg] = useState<string>();

  useEffect(() => {
    loadCheckIns().then(setCheckIns);
    loadNeighborhoods().then(setNeighborhoods).catch(() => {});
  }, []);

  const levels = useMemo(() => {
    const byHood = new Map<string, CheckIn[]>();
    for (const c of checkIns) byHood.set(c.neighborhoodCode, [...(byHood.get(c.neighborhoodCode) ?? []), c]);
    const m = new Map<string, Level>();
    for (const [code, list] of byHood) m.set(code, levelFor(list));
    return m;
  }, [checkIns]);

  // ── Deals running at the chosen time ──
  const actives = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: ActiveDeal[] = [];
    for (const p of places) {
      if (q && !matchesQuery(p, q)) continue;
      const a = activeDeal(p, at, filter, true);
      if (a) out.push(a);
    }
    return out;
  }, [places, at, filter, query]);

  // Spots that match but aren't on right now: small grey pins with their next
  // start time, so no neighborhood looks empty late at night.
  const laters = useMemo(() => {
    const q = query.trim().toLowerCase();
    const on = new Set(actives.map((a) => a.place.id));
    const out: { place: Place; label: string }[] = [];
    for (const p of places) {
      if (on.has(p.id) || (q && !matchesQuery(p, q))) continue;
      if (!p.items.some((i) => matchesMapFilter(i, filter))) continue;
      const next = nextStart(p, at);
      if (next) out.push({ place: p, label: laterLabel(next, at) });
    }
    return out;
  }, [places, actives, at, filter, query]);

  const rows: Row[] = useMemo(() => {
    const list = actives.map((a) => {
      const t = me ? travelMinutes(me, a.place) : undefined;
      return { ...a, transitMin: t?.transit, walkMin: t?.walk };
    });
    list.sort(
      (a, b) =>
        TIER_RANK[a.tier] - TIER_RANK[b.tier] ||
        (a.transitMin ?? 0) - (b.transitMin ?? 0) ||
        itemScore(a.best, categoryOf(a.place)) - itemScore(b.best, categoryOf(b.place)),
    );
    return list;
  }, [actives, me]);

  // ── Selected spot ──
  const [selectedId, setSelectedId] = useState<string>();
  const selected = useMemo(() => places.find((p) => p.id === selectedId), [places, selectedId]);
  const selectedActive = selected ? activeDeal(selected, at, 'best', true) : undefined;

  // A new feed dropped the place you had open (e.g. it's gone): close it.
  useEffect(() => {
    if (selectedId && !places.some((p) => p.id === selectedId)) setSelectedId(undefined);
  }, [places, selectedId]);

  const select = (place: Place) => {
    setCheckInMsg(undefined);
    setSelectedId(place.id);
    mapRef.current?.animateToRegion(
      { latitude: place.latitude - 0.004, longitude: place.longitude, latitudeDelta: 0.015, longitudeDelta: 0.015 },
      400,
    );
  };

  // Custom pins need to redraw once after the list changes, then freeze
  // (keeps the map smooth).
  const [pinsLive, setPinsLive] = useState(true);
  useEffect(() => {
    setPinsLive(true);
    const t = setTimeout(() => setPinsLive(false), 800);
    return () => clearTimeout(t);
  }, [actives, laters, selectedId]);

  // ── Actions ──
  const verify = async (place: Place, answer: 'yes' | 'no', reason?: WrongReason, details?: string) => {
    const res = await submitVerification({ placeId: place.id, answer, reason, details, at: new Date().toISOString() });
    setCredits(res.balance);
    setVerified((v) => new Set(v).add(place.id));
    loadPlaceStats().then(setStats).catch(() => {});
    return res;
  };

  const checkIn = async (place: Place) => {
    setCheckInMsg(undefined);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setCheckInMsg('Location permission is needed to check in.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const meters = distanceMeters(pos.coords, place);
      // Dev builds skip the distance check so you can test from home.
      if (meters > CHECK_IN_RADIUS_M && !__DEV__) {
        return setCheckInMsg(`You're about ${Math.round(meters)} m away. Get within ${CHECK_IN_RADIUS_M} m to check in.`);
      }
      const hood = findNeighborhood(place, neighborhoods);
      if (!hood) return setCheckInMsg('Still loading neighborhoods. Try again in a moment.');
      const today = new Date().toDateString();
      if (checkIns.some((c) => c.spotId === place.id && new Date(c.at).toDateString() === today)) {
        return setCheckInMsg('Already checked in here today.');
      }
      const best = activeDeal(place, new Date(), 'best')?.best;
      const next: CheckIn[] = [
        ...checkIns,
        {
          spotId: place.id,
          neighborhoodCode: hood.code,
          category: CHECK_IN_CATEGORY[categoryOf(place)],
          pricePaid: best?.price ?? 0,
          at: new Date().toISOString(),
        },
      ];
      setCheckIns(next);
      await saveCheckIns(next);
      const lvl = levelFor(next.filter((c) => c.neighborhoodCode === hood.code));
      setCheckInMsg(
        `Checked in! ${hood.name} is now ${lvl}.` + (meters > CHECK_IN_RADIUS_M ? ' (Test mode: distance skipped.)' : ''),
      );
    } catch (e) {
      setCheckInMsg(`Couldn't check in: ${e instanceof Error ? e.message : e}`);
    }
  };

  const ask = async (question: string) => {
    const context: AskContextDeal[] = places.map((p) => {
      const a = activeDeal(p, at, 'best', true);
      const t = me && inNYC(me) ? travelMinutes(me, p) : undefined;
      const next = a ? undefined : nextStart(p, at);
      return {
        name: p.name,
        category: CATEGORY_LABEL[categoryOf(p)],
        area: AREA_LABEL[p.area],
        address: p.address,
        minutesAway: t ? Math.round(Math.min(t.transit, t.walk)) : undefined,
        activeNow: !!a,
        hours: describeWindows(p.windows) + (a ? ` (ends ${formatTime(a.endsAt)})` : ''),
        nextStarts: next
          ? `${next.toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(next)}`
          : undefined,
        items: p.items.map((i) => {
          const price = formatPrice(i);
          return price ? `${i.label} ${price}` : i.label;
        }),
        source: p.sourceUrl,
      };
    })
      .sort((x, y) => Number(y.activeNow) - Number(x.activeNow) || (x.minutesAway ?? 0) - (y.minutesAway ?? 0))
      .slice(0, 60);
    const res = await askDeals(question, context, at);
    setCredits(res.balance);
    return res.answer;
  };

  const askBlocked = !accountsEnabled
    ? 'Ask AI turns on once accounts are set up (Supabase + your Claude key). Your credits are already counting on this phone.'
    : needsSignIn
      ? 'Sign in with Apple or Google to use your credits on Ask AI.'
      : credits !== undefined && credits < 1
        ? 'You are out of credits. Confirm a deal or two to earn more.'
        : undefined;

  const peek = selected ? 250 : 130;
  const atLabel = when ? `at ${formatTime(at)}` : 'right now';

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={DEALS_REGION}
        provider={USE_GOOGLE_MAPS_ON_IOS ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        onPress={(e) => {
          if (e.nativeEvent.action !== 'marker-press') setSelectedId(undefined);
        }}
      >
        {showHoods &&
          neighborhoods.map((n) => (
            <NeighborhoodShape key={n.code} neighborhood={n} level={levels.get(n.code) ?? 'unvisited'} />
          ))}
        {showHoods &&
          SPOTS.filter((s) => isFresh(s)).map((s) => (
            <Marker key={s.id} coordinate={s} title={s.name} description={`${s.deal} · ${s.when}`} pinColor="#9334E6" />
          ))}

        {actives.map((a) => (
          <Marker
            key={a.place.id}
            coordinate={a.place}
            anchor={{ x: 0.5, y: 1 }}
            tracksViewChanges={pinsLive}
            zIndex={a.place.id === selectedId ? 1000 : 10 - TIER_RANK[a.tier]}
            onPress={() => select(a.place)}
          >
            <DealPin label={pinLabel(a.best, categoryOf(a.place))} color={TIER_COLOR[a.tier]} selected={a.place.id === selectedId} />
          </Marker>
        ))}
        {laters.map((l) =>
          l.place.id === selectedId ? null : (
            <Marker
              key={`later-${l.place.id}`}
              coordinate={l.place}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={pinsLive}
              zIndex={1}
              onPress={() => select(l.place)}
            >
              <LaterPin label={l.label} />
            </Marker>
          ),
        )}
        {selected && !actives.some((a) => a.place.id === selected.id) && (
          <Marker key={`off-${selected.id}`} coordinate={selected} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={pinsLive}>
            <DealPin label="Not on now" color="#80868B" selected />
          </Marker>
        )}
      </MapView>

      <SafeAreaView style={styles.top} edges={['top']} pointerEvents="box-none">
        <TopBar
          query={query}
          onQuery={setQuery}
          when={when}
          onPressWhen={() => setShowTime(true)}
          filter={filter}
          onFilter={setFilter}
          credits={credits}
          signedIn={signedIn}
          onPressAccount={() => setShowAccount(true)}
          showAccount={accountsEnabled}
        />
        {showHoods && neighborhoods.length > 0 && (
          <ProgressHeader
            neighborhoods={neighborhoods}
            levels={levels}
            outings={checkIns.length}
            spent={checkIns.reduce((s, c) => s + c.pricePaid, 0)}
          />
        )}
        {locNote && <Text style={styles.locNote}>{locNote}</Text>}
      </SafeAreaView>

      {/* Floating buttons above the sheet */}
      <View style={[styles.fabs, { bottom: peek + insets.bottom + 12 }]} pointerEvents="box-none">
        <Pressable style={styles.fabSmall} onPress={() => setShowHoods((v) => !v)}>
          <Text style={styles.fabIcon}>{showHoods ? '🗺️' : '🧩'}</Text>
        </Pressable>
        <Pressable style={styles.fabSmall} onPress={() => locate(true)}>
          <Text style={styles.fabIcon}>◎</Text>
        </Pressable>
        {/* Ask AI needs accounts (Supabase + the Claude key on the server); hidden until then. */}
        {accountsEnabled && (
          <Pressable style={styles.fabAsk} onPress={() => setShowAsk(true)}>
            <Text style={styles.fabAskText}>✨ Ask AI</Text>
          </Pressable>
        )}
      </View>

      <BottomSheet
        peekHeight={peek}
        bottomInset={insets.bottom}
        openSignal={selectedId}
        header={
          selected ? null : (
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {rows.length} {rows.length === 1 ? 'deal' : 'deals'} {atLabel}
              </Text>
              <Text style={styles.sheetSub}>
                {rows[0]
                  ? `Best: ${rows[0].best.label} ${formatPrice(rows[0].best)} at ${rows[0].place.name} (${TIER_LABEL[rows[0].tier]})`
                  : 'Try another time or filter'}
              </Text>
            </View>
          )
        }
      >
        {selected ? (
          <PlaceDetails
            place={selected}
            active={selectedActive}
            at={at}
            travel={me ? travelMinutes(me, selected) : undefined}
            stats={stats.get(selected.id)}
            alreadyVerified={verified.has(selected.id)}
            needsSignIn={needsSignIn}
            onSignIn={() => setShowAccount(true)}
            onVerify={(a, r, d) => verify(selected, a, r, d)}
            onCheckIn={() => checkIn(selected)}
            checkInMessage={checkInMsg}
            onClose={() => setSelectedId(undefined)}
          />
        ) : (
          <DealList
            rows={rows}
            now={now}
            updatedLine={`Deals updated ${formatUpdatedAgo(feed.updatedAt, now)}`}
            refreshing={feed.refreshing}
            onRefresh={feed.canRefresh ? feed.refresh : undefined}
            onSelect={(r) => select(r.place)}
            empty={
              query
                ? `No deals matching "${query}" ${atLabel}.`
                : `Nothing on ${atLabel}. Tap the time chip to pick another time.`
            }
          />
        )}
      </BottomSheet>

      {showTime && (
        <TimePicker visible value={when} onChange={setWhen} onClose={() => setShowTime(false)} />
      )}
      <AccountSheet
        visible={showAccount}
        onClose={() => setShowAccount(false)}
        accountsEnabled={accountsEnabled}
        signedIn={signedIn}
        email={session?.user.email}
        credits={credits}
      />
      <AskAI
        visible={showAsk}
        onClose={() => setShowAsk(false)}
        credits={credits}
        blockedReason={askBlocked}
        onSignIn={() => {
          setShowAsk(false);
          setShowAccount(true);
        }}
        onAsk={ask}
      />
      <StatusBar style="dark" />
    </View>
  );
}

/** Check-ins count toward neighborhood levels by kind of outing. */
const CHECK_IN_CATEGORY: Record<Category, SpotCategory> = {
  'happy-hour': 'happy-hour',
  free: 'free-museum',
  'cheap-eats': 'cheap-eats',
  'all-day': 'happy-hour',
};

function matchesQuery(p: Place, q: string) {
  return (
    p.name.toLowerCase().includes(q) ||
    AREA_LABEL[p.area].toLowerCase().includes(q) ||
    CATEGORY_LABEL[categoryOf(p)].toLowerCase().includes(q) ||
    p.items.some((i) => i.label.toLowerCase().includes(q) || i.kind.includes(q))
  );
}

/** "4 PM" if it starts later today, else "Tue 4 PM". */
function laterLabel(next: Date, at: Date) {
  const sameDay = next.toDateString() === at.toDateString();
  return sameDay ? formatTime(next) : `${next.toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(next)}`;
}

/** Small grey pin for a spot that isn't on yet: shows when it starts. */
function LaterPin({ label }: { label: string }) {
  return (
    <View style={{ alignItems: 'center', opacity: 0.85 }}>
      <View style={styles.laterPin}>
        <Text style={styles.laterPinText}>{label}</Text>
      </View>
      <View style={[styles.pinTail, { borderTopColor: '#9AA0A6' }]} />
    </View>
  );
}

/** Price bubble pin, like "$5 beer". */
function DealPin({ label, color, selected }: { label: string; color: string; selected: boolean }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.pin, { backgroundColor: color }, selected && styles.pinSelected]}>
        <Text style={[styles.pinText, selected && styles.pinTextSelected]}>{label}</Text>
      </View>
      <View style={[styles.pinTail, { borderTopColor: color }]} />
    </View>
  );
}

const NeighborhoodShape = memo(
  function NeighborhoodShape({ neighborhood, level }: { neighborhood: Neighborhood; level: Level }) {
    return (
      <>
        {neighborhood.shapes.map((shape, i) => (
          <Polygon
            key={i}
            coordinates={shape.outer}
            holes={shape.holes.length ? shape.holes : undefined}
            fillColor={fillColor(neighborhood.borough, level)}
            strokeColor={strokeColor(neighborhood.borough, level)}
            strokeWidth={strokeWidth(level)}
          />
        ))}
      </>
    );
  },
  (a, b) => a.neighborhood === b.neighborhood && a.level === b.level,
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12, paddingTop: 6 },
  locNote: {
    alignSelf: 'flex-start',
    backgroundColor: 'white',
    color: '#5F6368',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  fabs: { position: 'absolute', right: 12, alignItems: 'flex-end', gap: 10 },
  fabSmall: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  fabIcon: { fontSize: 20, color: '#1A73E8' },
  fabAsk: {
    backgroundColor: '#1A73E8',
    borderRadius: 24,
    paddingHorizontal: 18,
    height: 48,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  fabAskText: { color: 'white', fontWeight: '800', fontSize: 16 },
  sheetHeader: { paddingHorizontal: 16, paddingBottom: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: '#202124' },
  sheetSub: { fontSize: 13, color: '#5F6368', marginTop: 2 },
  pin: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'white',
  },
  laterPin: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'white',
    backgroundColor: '#9AA0A6',
  },
  laterPinText: { color: 'white', fontWeight: '700', fontSize: 10 },
  pinSelected: { paddingHorizontal: 11, paddingVertical: 6, borderWidth: 2.5 },
  pinText: { color: 'white', fontWeight: '800', fontSize: 12 },
  pinTextSelected: { fontSize: 14 },
  pinTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
});

import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polygon, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useFonts } from 'expo-font';
import Svg, { Defs, LinearGradient, Rect, Stop as GradientStop } from 'react-native-svg';
import type { Session } from '@supabase/supabase-js';

import { CHECK_IN_RADIUS_M, DEALS_REGION, USE_GOOGLE_MAPS_ON_IOS } from './src/config';
import { AREA_LABEL, Category, Place } from './src/data/deals';
import type { Category as SpotCategory } from './src/data/spots';
import { CheckIn, loadCheckIns, saveCheckIns } from './src/lib/checkins';
import { LatLng, distanceMeters } from './src/lib/geo';
import { LEVEL_FILL, LEVEL_LABEL, LEVEL_STROKE, Level, levelFor } from './src/lib/levels';
import { nearView, pricePins } from './src/lib/pinLayout';
import { Neighborhood, findNeighborhood, loadNeighborhoods } from './src/lib/neighborhoods';
import {
  ActiveDeal,
  Filter,
  activeDeal,
  bestDrinkOn,
  isOnMap,
  CATEGORY_LABEL,
  categoryOf,
  describeWindows,
  formatPrice,
  formatTime,
  itemScore,
  itemsNamed,
  tierFor,
  matchesMapFilter,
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
import { BottomSheet, Stop } from './src/components/BottomSheet';
import { DealList, LaterRow, Row } from './src/components/DealList';
import { ACTIONS_H, ACTIONS_MESSAGE_H, PlaceActions, PlaceDetails, PlaceHeader } from './src/components/PlaceDetails';
import { MyMap, MyMapHeader } from './src/components/MyMap';
import { Icon, IconName } from './src/components/Icon';
import { TONE } from './src/components/PriceTag';
import { AccountSheet } from './src/components/AccountSheet';
import { AskAI } from './src/components/AskAI';
import { AgeGate } from './src/components/AgeGate';
import { C, F, FONT_FILES, floating } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  // Same blue as the icon and the 21+ screen while the fonts load (a moment).
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.blue }} />;
  return (
    <SafeAreaProvider>
      <MapScreen />
      <AgeGate />
    </SafeAreaProvider>
  );
}

const APPLE_MAPS = Platform.OS === 'ios' && !USE_GOOGLE_MAPS_ON_IOS;

const TIER_RANK = { steal: 0, great: 1, good: 2, deal: 3 } as const;

/** Is this point roughly in NYC? (Otherwise we don't center on you.) */
const inNYC = (p: LatLng) => distanceMeters(p, { latitude: 40.73, longitude: -73.95 }) < 40000;

function MapScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const { width: screenW, height: screenH } = useWindowDimensions();

  // ── Where you are (read while the app is open; never in the background) ──
  const [me, setMe] = useState<LatLng>();
  const [locNote, setLocNote] = useState<{ text: string; settings?: boolean }>();

  const locate = useCallback(async (recenter: boolean) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocNote({ text: 'Turn on location to see the closest deals', settings: true });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setMe(p);
      setLocNote(inNYC(p) ? undefined : { text: "You're outside NYC, so travel times are long" });
      if (recenter && inNYC(p)) {
        mapRef.current?.animateToRegion({ ...p, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 600);
      }
    } catch {
      setLocNote({ text: "Couldn't get your location" });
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
  const [hoodsFailed, setHoodsFailed] = useState(false);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  // Kept with the bar it's about, in case you've opened another one by then.
  const [checkInMsg, setCheckInMsg] = useState<{ id: string; text: string }>();

  useEffect(() => {
    loadCheckIns().then(setCheckIns);
    loadNeighborhoods().then(setNeighborhoods).catch(() => setHoodsFailed(true));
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
      const a = activeDeal(p, at, filter, true);
      if (!a) continue;
      if (!q || matchesPlace(p, q)) {
        out.push(a);
        continue;
      }
      // The search names a drink: show that drink and its price.
      const best = itemsNamed(a.items, q).find((i) => filter === 'best' || matchesMapFilter(i, filter));
      if (best) out.push({ ...a, best, tier: tierFor(best, categoryOf(p)) });
    }
    return out;
  }, [places, at, filter, query]);

  const countAt = (d: Date) => places.filter((p) => activeDeal(p, d, filter, true)).length;

  // Spots with no deal on at this time still get a small grey dot, so areas
  // never look empty late at night. The list shows which ones start next.
  const idle = useMemo(() => {
    const on = new Set(actives.map((x) => x.place.id));
    const q = query.trim().toLowerCase();
    return places.filter(
      (p) => !on.has(p.id) && p.items.some((i) => matchesMapFilter(i, filter)) && (!q || matchesQuery(p, q)),
    );
  }, [places, actives, query, filter]);

  const later = useMemo(() => {
    const out: LaterRow[] = [];
    const q = query.trim().toLowerCase();
    for (const place of idle) {
      const startsAt = nextStart(place, at);
      const day = startsAt?.getDay();
      const named =
        q && !matchesPlace(place, q)
          ? itemsNamed(
              place.items.filter((i) => !i.days || (day !== undefined && i.days.includes(day))),
              q,
            ).find((i) => filter === 'best' || matchesMapFilter(i, filter))
          : undefined;
      const best = startsAt && (named ?? bestDrinkOn(place, startsAt, filter));
      if (!startsAt || !best) continue;
      const t = me ? travelMinutes(me, place) : undefined;
      out.push({ place, best, startsAt, transitMin: t?.transit, walkMin: t?.walk });
    }
    return out
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || (a.transitMin ?? 0) - (b.transitMin ?? 0))
      .slice(0, 40);
  }, [idle, at, filter, me, query]);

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
    Keyboard.dismiss();
    setCheckInMsg(undefined);
    setSelectedId(place.id);
    // Put the pin in the middle of the strip of map between the chips and the sheet.
    const longitudeDelta = 0.015;
    const latitudeDelta = longitudeDelta * Math.cos((place.latitude * Math.PI) / 180) * (screenH / screenW);
    const pinY = (insets.top + CHIPS_BOTTOM + screenH - placeSheetHeight(screenH)) / 2 + 14;
    mapRef.current?.animateToRegion(
      {
        latitude: place.latitude - (0.5 - pinY / screenH) * latitudeDelta,
        longitude: place.longitude,
        latitudeDelta,
        longitudeDelta,
      },
      400,
    );
  };

  // ── Pins: a price where there's room, a dot where there isn't ──
  const [region, setRegion] = useState<Region>(DEALS_REGION);
  // Rounded, so panning (which wobbles the zoom a hair) doesn't reshuffle pins.
  const zoomStep = Math.round(Math.log2(screenH / region.latitudeDelta) * 5);
  const priced = useMemo(
    () => pricePins(rows.map((r) => r.place), 2 ** (zoomStep / 5)),
    [rows, zoomStep],
  );

  // Custom pins need to redraw once after the list changes, then freeze
  // (keeps the map smooth).
  const [pinsLive, setPinsLive] = useState(true);
  useEffect(() => {
    if (APPLE_MAPS) return; // Apple Maps redraws pins by itself
    setPinsLive(true);
    const t = setTimeout(() => setPinsLive(false), 800);
    return () => clearTimeout(t);
  }, [priced, region, selectedId, showHoods]);

  // ── Actions ──
  const verify = async (place: Place, answer: 'yes' | 'no', reason?: WrongReason, details?: string) => {
    const res = await submitVerification({ placeId: place.id, answer, reason, details, at: new Date().toISOString() });
    setCredits(res.balance);
    setVerified((v) => new Set(v).add(place.id));
    loadPlaceStats().then(setStats).catch(() => {});
    return res;
  };

  const checkIn = async (place: Place) => {
    const say = (text: string) => setCheckInMsg({ id: place.id, text });
    say('Checking where you are…');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return say('Location permission is needed to check in.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const meters = distanceMeters(pos.coords, place);
      // Dev builds skip the distance check so you can test from home.
      if (meters > CHECK_IN_RADIUS_M && !__DEV__) {
        return say(`You're about ${Math.round(meters)} m away. Get within ${CHECK_IN_RADIUS_M} m to check in.`);
      }
      const hood = findNeighborhood(place, neighborhoods);
      if (!hood) return say('Still loading neighborhoods. Try again in a moment.');
      const today = new Date().toDateString();
      if (checkIns.some((c) => c.spotId === place.id && new Date(c.at).toDateString() === today)) {
        return say('Already checked in here today.');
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
      say(
        `Checked in. ${hood.name} is now ${LEVEL_LABEL[lvl]} on your map.` + (meters > CHECK_IN_RADIUS_M ? ' (Test mode: distance skipped.)' : ''),
      );
    } catch (e) {
      say(`Couldn't check in: ${e instanceof Error ? e.message : e}`);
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
    ? 'Ask AI needs an account, which is coming in a later update.'
    : needsSignIn
      ? 'Sign in with Apple or Google to use your credits on Ask AI.'
      : credits !== undefined && credits < 1
        ? 'You are out of credits. Confirm a deal or two to earn more.'
        : undefined;

  // ── The sheet: a bar's profile, your map, or the list of deals ──
  const mode = selected ? 'place' : showHoods ? 'mymap' : 'list';
  const peek = (mode === 'place' ? 168 : mode === 'mymap' ? 128 : 154) + insets.bottom;
  const half = Math.round(mode === 'place' ? placeSheetHeight(screenH) : screenH * 0.46);
  // Where the list was left, so closing a bar puts you back there.
  const listStop = useRef<Stop>('peek');
  const [moves, setMoves] = useState(0);
  const moveSheet = () => setMoves((n) => n + 1);
  const goTo = {
    key: `${mode}:${selectedId ?? ''}:${moves}`,
    stop: mode === 'list' ? listStop.current : ('half' as const),
  };
  const atWords = when ? `at ${formatTime(at)}` : 'now';
  const checkInText = checkInMsg?.id === selectedId ? checkInMsg?.text : undefined;
  const title =
    rows.length === 0
      ? query
        ? `No matches on ${atWords}`
        : `Nothing on ${atWords}`
      : `${rows.length} ${rows.length === 1 ? 'bar' : 'bars'} with a deal ${atWords}`;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={DEALS_REGION}
        onRegionChangeComplete={setRegion}
        // Apple Maps' quieter colors, so the prices stand out.
        mapType={APPLE_MAPS ? 'mutedStandard' : 'standard'}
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
        {!showHoods &&
          idle.map((p) =>
            p.id === selectedId || !nearView(p, region) ? null : (
              <Marker
                key={`idle-${p.id}`}
                coordinate={p}
                anchor={CENTER}
                tracksViewChanges={false}
                zIndex={1}
                onPress={() => select(p)}
              >
                <Dot color={C.white} ring={C.off} size={9} />
              </Marker>
            ),
          )}

        {!showHoods &&
          actives.map((a) => {
            if (a.place.id === selectedId || !nearView(a.place, region)) return null;
            const isPriced = priced.has(a.place.id);
            const tone = TONE[a.tier === 'steal' ? 'super' : 'on'];
            return (
              <Marker
                // A new key when it switches between dot and price, so the map redraws it.
                key={`${isPriced ? 'price' : 'dot'}-${a.place.id}`}
                coordinate={a.place}
                anchor={isPriced ? BOTTOM : CENTER}
                centerOffset={isPriced ? PIN_UP : undefined}
                tracksViewChanges={pinsLive}
                zIndex={isPriced ? 20 - TIER_RANK[a.tier] : 5}
                onPress={() => select(a.place)}
              >
                {isPriced ? (
                  <PricePin label={formatPrice(a.best)} bg={tone.bg} fg={tone.fg} />
                ) : (
                  <Dot color={tone.bg} ring={C.white} size={12} />
                )}
              </Marker>
            );
          })}
        {selected && (
          <Marker key={`picked-${selected.id}`} coordinate={selected} anchor={BOTTOM} centerOffset={BIG_PIN_UP} tracksViewChanges={pinsLive} zIndex={1000}>
            <PricePin label={selectedActive ? pinLabel(selectedActive.best) : 'Not on now'} bg={C.ink} fg={C.white} big />
          </Marker>
        )}
      </MapView>

      {/* Quiets the pins behind the status bar and search field. */}
      <Svg style={styles.fade} width={screenW} height={insets.top + 90} pointerEvents="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <GradientStop offset="0.55" stopColor="#FFFFFF" stopOpacity="0.92" />
            <GradientStop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width={screenW} height={insets.top + 90} fill="url(#fade)" />
      </Svg>

      <SafeAreaView style={styles.top} edges={['top']} pointerEvents="box-none">
        <TopBar
          query={query}
          onQuery={setQuery}
          onFocus={() => {
            // Results show above the keyboard while you type.
            setSelectedId(undefined);
            setShowHoods(false);
            listStop.current = 'full';
            moveSheet();
          }}
          onSubmit={() => {
            Keyboard.dismiss();
            listStop.current = 'half';
            moveSheet();
          }}
          when={when}
          onPressWhen={() => setShowTime(true)}
          filter={filter}
          onFilter={setFilter}
          credits={credits}
          onPressAccount={() => setShowAccount(true)}
          showAccount={accountsEnabled}
          showChips={mode !== 'mymap'}
        />
        {locNote && (
          <View style={styles.locNote}>
            <Text
              style={[styles.locText, locNote.settings && { color: C.blue }]}
              onPress={locNote.settings ? () => Linking.openSettings() : undefined}
              accessibilityRole={locNote.settings ? 'button' : undefined}
            >
              {locNote.text}
            </Text>
            <Pressable onPress={() => setLocNote(undefined)} hitSlop={10} accessibilityLabel="Dismiss">
              <Icon name="close" size={15} color={C.muted} />
            </Pressable>
          </View>
        )}
      </SafeAreaView>

      <BottomSheet
        peek={peek}
        half={half}
        topGap={insets.top + CHIPS_BOTTOM + 6}
        goTo={goTo}
        onStop={(s) => {
          if (mode === 'list') listStop.current = s;
        }}
        floating={
          <>
            {mode === 'list' && <MapButton icon="map" label="My map" onPress={() => setShowHoods(true)} />}
            <View style={{ flex: 1 }} />
            {/* Ask AI needs accounts (Supabase + the Claude key on the server); hidden until then. */}
            {accountsEnabled && mode === 'list' && (
              <MapButton icon="chat" label="Ask" onPress={() => setShowAsk(true)} />
            )}
            <MapButton icon="locate" name="Go to my location" onPress={() => locate(true)} />
          </>
        }
        header={
          selected ? (
            <PlaceHeader place={selected} onClose={() => setSelectedId(undefined)} />
          ) : showHoods ? (
            <MyMapHeader onClose={() => setShowHoods(false)} />
          ) : (
            <Text style={styles.sheetTitle} accessibilityRole="header">
              {title}
            </Text>
          )
        }
        footerHeight={selected ? ACTIONS_H + (checkInText ? ACTIONS_MESSAGE_H : 0) + insets.bottom : 0}
        footer={
          selected && (
            <PlaceActions
              place={selected}
              travel={me ? travelMinutes(me, selected) : undefined}
              onCheckIn={() => checkIn(selected)}
              message={checkInText}
            />
          )
        }
      >
        {(scroll) => (
          <>
            {/* Hidden, not removed, so it keeps its place while you look at a bar. */}
            <View style={{ flex: 1, display: mode === 'list' ? 'flex' : 'none' }}>
              <DealList
                rows={rows}
                later={later}
                at={at}
                now={now}
                updatedLine={`Prices updated ${formatUpdatedAgo(feed.updatedAt, now)}`}
                refreshing={feed.refreshing}
                onRefresh={feed.canRefresh ? feed.refresh : undefined}
                onSelect={select}
                empty={query ? `Nothing here matches "${query}". Try a bar, a neighborhood or a drink.` : 'No bars to show.'}
                scroll={scroll}
              />
            </View>
            {selected ? (
              <PlaceDetails
                key={selected.id}
                place={selected}
                active={selectedActive}
                at={at}
                travel={me ? travelMinutes(me, selected) : undefined}
                stats={stats.get(selected.id)}
                alreadyVerified={verified.has(selected.id)}
                needsSignIn={needsSignIn}
                onSignIn={() => setShowAccount(true)}
                onVerify={(a, r, d) => verify(selected, a, r, d)}
                scroll={scroll}
              />
            ) : showHoods ? (
              <MyMap
                neighborhoods={neighborhoods}
                checkIns={checkIns}
                failed={hoodsFailed}
                onPick={(n) => {
                  moveSheet(); // down to half, so the map shows
                  mapRef.current?.animateToRegion(regionOf(n), 500);
                }}
                scroll={scroll}
              />
            ) : null}
          </>
        )}
      </BottomSheet>

      {showTime && (
        <TimePicker visible value={when} onChange={setWhen} onClose={() => setShowTime(false)} countAt={countAt} />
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

/** The search names the bar itself, its neighborhood, or "happy hour". */
function matchesPlace(p: Place, q: string) {
  return (
    p.name.toLowerCase().includes(q) ||
    AREA_LABEL[p.area].toLowerCase().includes(q) ||
    CATEGORY_LABEL[categoryOf(p)].toLowerCase().includes(q)
  );
}

const matchesQuery = (p: Place, q: string) => matchesPlace(p, q) || itemsNamed(p.items, q).length > 0;

/** Where the search field and chips end, below the status bar. */
const CHIPS_BOTTOM = 114;

/** A bar's profile opens tall enough for its prices, and leaves its pin showing. */
const placeSheetHeight = (screenH: number) => Math.round(Math.max(screenH * 0.56, Math.min(460, screenH - 270)));

const CENTER = { x: 0.5, y: 0.5 };
const BOTTOM = { x: 0.5, y: 1 };
// Apple Maps ignores `anchor`: it centers the pin, so lift it by half its height.
const PIN_UP = { x: 0, y: -14 };
const BIG_PIN_UP = { x: 0, y: -18 };

/** "$4", or "$4 beer" on the bar you picked. */
function PricePin({ label, bg, fg, big }: { label: string; bg: string; fg: string; big?: boolean }) {
  return (
    <View style={styles.pinWrap}>
      <View style={[styles.pin, big && styles.pinBig, { backgroundColor: bg }]}>
        <Text style={[styles.pinText, big && { fontSize: 20, lineHeight: 24 }, { color: fg }]} allowFontScaling={false}>
          {label}
        </Text>
      </View>
      <View style={[styles.pinTail, { borderTopColor: bg }]} />
    </View>
  );
}

/** Small dot with a bigger area to tap. */
function Dot({ color, ring, size }: { color: string; ring: string; size: number }) {
  return (
    <View style={styles.dotHit}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderWidth: 1.5, borderColor: ring }} />
    </View>
  );
}

/** A button that floats over the map, just above the sheet. */
function MapButton({ icon, label, name, onPress }: { icon: IconName; label?: string; name?: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.mapButton, !label && { width: 48, paddingHorizontal: 0 }, pressed && { backgroundColor: C.fill }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? name}
    >
      <Icon name={icon} size={21} color={C.blue} />
      {label && <Text style={styles.mapButtonText}>{label}</Text>}
    </Pressable>
  );
}

/** The part of the map that shows a whole neighborhood. */
function regionOf(n: Neighborhood): Region {
  const pts = n.shapes.flatMap((s) => s.outer);
  const lat = pts.map((p) => p.latitude);
  const lon = pts.map((p) => p.longitude);
  const [s, t, w, e] = [Math.min(...lat), Math.max(...lat), Math.min(...lon), Math.max(...lon)];
  const latitudeDelta = (t - s) * 2.4;
  return {
    latitude: (s + t) / 2 - latitudeDelta * 0.18, // above the sheet
    longitude: (w + e) / 2,
    latitudeDelta,
    longitudeDelta: (e - w) * 1.4,
  };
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
            fillColor={LEVEL_FILL[level]}
            strokeColor={LEVEL_STROKE[level]}
            strokeWidth={level === 'unvisited' ? 1 : 2}
          />
        ))}
      </>
    );
  },
  (a, b) => a.neighborhood === b.neighborhood && a.level === b.level,
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  fade: { position: 'absolute', top: 0, left: 0 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12, paddingTop: 6 },
  locNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    backgroundColor: C.white,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 10,
    ...floating,
  },
  locText: { color: C.text, fontSize: 14, fontWeight: '600' },
  sheetTitle: { fontFamily: F.bold, fontSize: 26, lineHeight: 30, color: C.ink, paddingHorizontal: 16, paddingBottom: 6 },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: C.white,
    ...floating,
  },
  mapButtonText: { fontSize: 15, fontWeight: '600', color: C.ink },
  pinWrap: { alignItems: 'center' },
  pin: { minWidth: 32, alignItems: 'center', paddingHorizontal: 6, borderRadius: 7, borderWidth: 1.5, borderColor: C.white },
  pinBig: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 9 },
  pinText: { fontFamily: F.bold, fontSize: 17, lineHeight: 21 },
  pinTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1.5,
  },
  dotHit: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});

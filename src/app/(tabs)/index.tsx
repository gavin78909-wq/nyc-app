// Discover: the map of cheap drinks, and the same bars as a list.

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, Linking, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';

import { AbeCircle } from '../../components/Abe';
import { AskAI } from '../../components/AskAI';
import { BarCard } from '../../components/BarCard';
import { BarShelf } from '../../components/BarShelf';
import { BottomSheet, Stop } from '../../components/BottomSheet';
import { DISCOVER_PEEK, DISCOVER_TOP_H, DiscoverTop } from '../../components/DiscoverTop';
import { Fade } from '../../components/Fade';
import { FilterSheet } from '../../components/FilterSheet';
import { Icon } from '../../components/Icon';
import { BIG_PIN_UP, BOTTOM, CENTER, Dot, PIN_UP, PricePin } from '../../components/Pins';
import { TONE } from '../../components/PriceTag';
import { useTabBarSpace } from '../../components/TabBar';
import { TimePicker } from '../../components/TimePicker';
import { TimeSlider } from '../../components/TimeSlider';
import { APPLE_MAPS, MAP_PROPS, ON_MAP, lookAt } from '../../components/mapLook';
import { RoundButton } from '../../components/ui';
import { DEALS_REGION } from '../../config';
import { AREA_LABEL, Place } from '../../data/deals';
import { useApp } from '../../lib/AppState';
import { AskContextDeal, askDeals } from '../../lib/ask';
import {
  CATEGORY_LABEL,
  Filters,
  NO_FILTERS,
  activeDeal,
  categoryOf,
  describeWindows,
  filterCount,
  formatPrice,
  formatTime,
  itemScore,
  nextStart,
  pinLabel,
  tierFor,
  travelMinutes,
} from '../../lib/deals';
import { formatUpdatedAgo, needsCheck } from '../../lib/feedCore';
import type { LatLng } from '../../lib/geo';
import { nearView, pricePins } from '../../lib/pinLayout';
import { keptPhoto } from '../../lib/photos';
import { BarRow, isOn, rowFor } from '../../lib/rows';
import { askEnabled } from '../../lib/supabase';
import { C, F, floating } from '../../theme';

const LEGEND_H = 96;
/** About how tall a bar's card is, for centering its pin above it. */
const CARD_H = 210;

/** Most of the card in view for a moment. */
const SEEN = { itemVisiblePercentThreshold: 60, minimumViewTime: 350 };

type ListItem = { kind: 'bar'; row: BarRow } | { kind: 'title'; text: string };

const openBar = (p: Place) => router.push(`/bar/${p.id}`);

export default function Discover() {
  const app = useApp();
  const { me, at, when, places } = app;
  const insets = useSafeAreaInsets();
  const { space } = useTabBarSpace();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const mapRef = useRef<MapView>(null);

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sheet, setSheet] = useState<'time' | 'filters' | 'ask'>();
  const [legend, setLegend] = useState(false);

  // ── Your location: the map goes there once, and when you ask ──
  const goToMe = (p: LatLng) =>
    mapRef.current?.animateToRegion({ ...p, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 600);
  const centered = useRef(false);
  useEffect(() => {
    if (!me || centered.current) return;
    centered.current = true;
    goToMe(me);
  }, [me]);

  // ── Bars: on at the chosen time, then the ones that start next ──
  const { on, later } = useMemo(() => {
    const rows = places.flatMap((p) => rowFor(p, at, me, filters, query) ?? []);
    const near = (r: BarRow) => r.transitMin ?? 0;
    const best = (a: BarRow, b: BarRow) =>
      Math.floor(itemScore(a.best)) - Math.floor(itemScore(b.best)) || near(a) - near(b) || itemScore(a.best) - itemScore(b.best);
    const order = {
      best,
      near: (a: BarRow, b: BarRow) => near(a) - near(b) || best(a, b),
      ending: (a: BarRow, b: BarRow) => a.endsAt!.getTime() - b.endsAt!.getTime() || best(a, b),
    }[filters.sort];
    return {
      on: rows.filter((r) => r.endsAt).sort(order),
      later: rows
        .filter((r) => !r.endsAt)
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || near(a) - near(b)),
    };
  }, [places, at, me, filters, query]);

  const list = useMemo((): ListItem[] => {
    const bar = (row: BarRow): ListItem => ({ kind: 'bar', row });
    const next = later.slice(0, 40).map(bar);
    return [...on.map(bar), ...(next.length ? [{ kind: 'title', text: 'Starting next' } as const] : []), ...next];
  }, [on, later]);

  // The row under the slider: bars with a photo of their own first.
  const shelf = useMemo(() => {
    const rows = on.length > 0 ? on : later;
    const has = rows.filter((r) => keptPhoto(r.place.id));
    return [...has, ...rows.filter((r) => !keptPhoto(r.place.id))].slice(0, 12);
  }, [on, later]);

  const onAt = useCallback((d: Date) => places.filter((p) => isOn(p, d, filters, query)).length, [places, filters, query]);

  // Photo loads are limited, so a card gets its photo once you've stopped on it.
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const onSeen = useCallback(({ viewableItems }: { viewableItems: { item: ListItem }[] }) => {
    const ids = viewableItems.flatMap(({ item }) => (item.kind === 'bar' ? [item.row.place.id] : []));
    setSeen((s) => (ids.every((id) => s.has(id)) ? s : new Set([...s, ...ids])));
  }, []);

  /** How many bars match at that time: on then, and starting later. */
  const count = (d: Date, f: Filters) => {
    const rows = places.flatMap((p) => rowFor(p, d, undefined, f, query) ?? []);
    const on = rows.filter((r) => r.endsAt).length;
    return { on, later: rows.length - on };
  };

  // ── The bar you tapped on the map ──
  const [pickedId, setPickedId] = useState<string>();
  const picked = useMemo(() => {
    const place = pickedId ? app.byId.get(pickedId) : undefined;
    return place && rowFor(place, at, me);
  }, [pickedId, app.byId, at, me]);

  const pick = (place: Place) => {
    Keyboard.dismiss();
    setPickedId(place.id);
    // Put the pin in the middle of the map that's left between the search and the card.
    const longitudeDelta = 0.015;
    const latitudeDelta = longitudeDelta * Math.cos((place.latitude * Math.PI) / 180) * (screenH / screenW);
    const pinY = (topH + screenH - space - CARD_H) / 2 + 14;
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

  // ── Day or night, at the time on the slider ──
  const look = lookAt(at);
  const onMap = ON_MAP[look];
  // The clock and battery sit on the map here, and on dark pages everywhere else.
  const darkBar = look === 'day' && (app.stage === 'tour' || app.stage === 'done');
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(darkBar ? 'dark' : 'light');
      return () => setStatusBarStyle('light');
    }, [darkBar]),
  );

  // ── Pins: a price where there's room, a dot where there isn't ──
  const [region, setRegion] = useState<Region>(DEALS_REGION);
  // Rounded, so panning (which wobbles the zoom a hair) doesn't reshuffle pins.
  const zoomStep = Math.round(Math.log2(screenH / region.latitudeDelta) * 5);
  // Best deals win the space, however the list is sorted.
  const priced = useMemo(
    () => pricePins([...on].sort((a, b) => itemScore(a.best) - itemScore(b.best)).map((r) => r.place), 2 ** (zoomStep / 5)),
    [on, zoomStep],
  );
  // Custom pins need to redraw once after a change, then freeze (keeps the map smooth).
  const [pinsLive, setPinsLive] = useState(true);
  useEffect(() => {
    if (APPLE_MAPS) return; // Apple Maps redraws pins by itself
    setPinsLive(true);
    const t = setTimeout(() => setPinsLive(false), 800);
    return () => clearTimeout(t);
  }, [priced, region, pickedId, look]);

  // Hundreds of pins, so they only redraw when they change.
  /** Apple Maps recolors its pins. Google Maps needs new ones. */
  const pinLook = APPLE_MAPS ? '' : look;
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const pins = useMemo(
    () => (
      <>
          {later.map(({ place: p }) =>
            p.id === pickedId || !nearView(p, region) ? null : (
              <Marker key={`later-${pinLook}-${p.id}`} coordinate={p} anchor={CENTER} tracksViewChanges={false} zIndex={1} onPress={() => pickRef.current(p)}>
                <Dot color={onMap.later} ring={onMap.edge} size={9} />
              </Marker>
            ),
          )}
          {on.map(({ place: p, best }) => {
            if (p.id === pickedId || !nearView(p, region)) return null;
            const isPriced = priced.has(p.id);
            const isSuper = tierFor(best) === 'steal';
            const tone = TONE[isSuper ? 'super' : 'on'];
            return (
              <Marker
                // A new key when it switches between dot and price, so the map redraws it.
                key={`${isPriced ? 'price' : 'dot'}-${pinLook}-${p.id}`}
                coordinate={p}
                anchor={isPriced ? BOTTOM : CENTER}
                centerOffset={isPriced ? PIN_UP : undefined}
                tracksViewChanges={pinsLive}
                zIndex={isPriced ? (isSuper ? 20 : 19) : 5}
                onPress={() => pickRef.current(p)}
              >
                {isPriced ? (
                  <PricePin label={formatPrice(best)} bg={tone.bg} fg={tone.fg} edge={onMap.edge} />
                ) : (
                  <Dot color={isSuper ? C.orange : onMap.on} ring={onMap.edge} size={11} glow />
                )}
              </Marker>
            );
          })}
      </>
    ),
    [on, later, region, priced, pickedId, pinsLive, onMap, pinLook],
  );

  // ── The list's sheet ──
  const topH = insets.top + 8 + DISCOVER_TOP_H;
  const [target, setTarget] = useState<{ key: string; stop: Stop }>({ key: '0', stop: 'peek' });
  const moveSheet = (to: Stop) => setTarget((t) => ({ key: String(Number(t.key) + 1), stop: to }));
  const note = app.locationProblem && LOCATION_NOTE[app.locationProblem];

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={DEALS_REGION}
        onRegionChangeComplete={setRegion}
        {...MAP_PROPS[look]}
        // Turning this on asks for your location, so not before onboarding has.
        showsUserLocation={app.stage === 'tour' || app.stage === 'done'}
        onPress={(e) => {
          if (e.nativeEvent.action !== 'marker-press') setPickedId(undefined);
        }}
      >
        {pins}
        {picked && (
          <Marker
            key={`picked-${pinLook}-${picked.place.id}`}
            coordinate={picked.place}
            anchor={BOTTOM}
            centerOffset={BIG_PIN_UP}
            tracksViewChanges={pinsLive}
            zIndex={1000}
          >
            <PricePin label={pinLabel(picked.best)} {...onMap.picked} edge={onMap.edge} big />
          </Marker>
        )}
      </MapView>

      {/* Quiets the pins behind the status bar and search field. */}
      <View style={[styles.fade, { height: topH + 40 }]} pointerEvents="none">
        <Fade top height={topH + 40} strength={0.92} color={onMap.edge} />
      </View>

      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <DiscoverTop
          query={query}
          onQuery={setQuery}
          onFocus={() => {
            // Results show above the keyboard while you type.
            setPickedId(undefined);
            moveSheet('full');
          }}
          onSubmit={() => {
            Keyboard.dismiss();
            moveSheet('half');
          }}
          filters={filterCount(filters)}
          onPressFilters={() => {
            Keyboard.dismiss();
            setSheet('filters');
          }}
        />
        {note && (
          <View style={styles.note}>
            <Text
              style={[styles.noteText, note.settings && { color: C.link }]}
              onPress={note.settings ? () => Linking.openSettings() : undefined}
              accessibilityRole={note.settings ? 'button' : undefined}
            >
              {note.text}
            </Text>
            <Pressable onPress={app.dismissLocationProblem} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss">
              <Icon name="close" size={15} color={C.muted} />
            </Pressable>
          </View>
        )}
      </View>

      {/* Hidden, not removed, so the list keeps its place while you look at a bar. */}
      <View style={[StyleSheet.absoluteFill, !!picked && { display: 'none' }]} pointerEvents="box-none">
        <BottomSheet
          peek={space + DISCOVER_PEEK}
          half={Math.max(Math.round(screenH * 0.62), space + DISCOVER_PEEK + 60)}
          topGap={topH + 10}
          goTo={target}
          floatingHeight={LEGEND_H}
          floating={
            <>
              <Legend open={legend} onToggle={() => setLegend(!legend)} />
              <View style={{ flex: 1 }} />
              {askEnabled && <RoundButton icon="chat" name="Ask AI" size={48} color={C.link} onPress={() => setSheet('ask')} />}
              <RoundButton icon="locate" name="Go to my location" size={48} color={C.link} onPress={async () => {
                const p = await app.locate();
                if (p) goToMe(p);
              }} />
            </>
          }
          header={
            <TimeSlider
              at={at}
              when={when}
              count={on.length}
              countAt={onAt}
              // The map can lag a step behind your finger, so sliding stays smooth.
              onPick={(d) => startTransition(() => app.setWhen(d))}
              onPressWhen={() => setSheet('time')}
            />
          }
          peekContent={shelf.length > 0 && <BarShelf rows={shelf} at={at} onPress={openBar} />}
        >
          {(scroll) => (
            <FlatList
              data={list}
              keyExtractor={(i) => (i.kind === 'title' ? i.text : i.row.place.id)}
              renderItem={({ item }) =>
                item.kind === 'title' ? (
                  <Text style={styles.section}>{item.text}</Text>
                ) : (
                  <BarCard
                    row={item.row}
                    at={at}
                    onPress={openBar}
                    planned={app.plan.ids.includes(item.row.place.id)}
                    onPlan={app.togglePlan}
                    wantPhoto={seen.has(item.row.place.id)}
                    priceMayBeOld={needsCheck(item.row.place, app.now)}
                  />
                )
              }
              contentContainerStyle={[styles.list, { paddingBottom: space + 8 }]}
              onViewableItemsChanged={onSeen}
              viewabilityConfig={SEEN}
              extraData={seen}
              initialNumToRender={4}
              maxToRenderPerBatch={4}
              windowSize={3}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              scrollEnabled={scroll.scrollEnabled}
              onScrollEndDrag={(e) => !app.feed.canRefresh && scroll.onDragEnd(e.nativeEvent.contentOffset.y)}
              refreshControl={
                app.feed.canRefresh ? (
                  <RefreshControl refreshing={app.feed.refreshing} onRefresh={app.feed.refresh} tintColor={C.muted} />
                ) : undefined
              }
              ListEmptyComponent={
                <View style={styles.none}>
                  <AbeCircle size={72} mood="unsure" />
                  <Text style={styles.empty}>
                    {query ? `Nothing here matches "${query}". Try a bar, an area or a drink.` : 'Abe looked. No bars match these filters.'}
                  </Text>
                </View>
              }
              ListFooterComponent={<Text style={styles.updated}>Prices updated {formatUpdatedAgo(app.feed.updatedAt, app.now)}</Text>}
            />
          )}
        </BottomSheet>
      </View>

      {picked && (
        <View style={[styles.picked, { bottom: space }]}>
          <View style={styles.pickedClose}>
            <RoundButton icon="close" name="Close" onPress={() => setPickedId(undefined)} />
          </View>
          <BarCard
            key={picked.place.id}
            row={picked}
            at={at}
            onPress={openBar}
            planned={app.plan.ids.includes(picked.place.id)}
            onPlan={app.togglePlan}
            priceMayBeOld={needsCheck(picked.place, app.now)}
            short
          />
        </View>
      )}

      {sheet === 'time' && (
        <TimePicker
          visible
          value={when}
          onChange={app.setWhen}
          onClose={() => setSheet(undefined)}
          countAt={(d) => count(d, filters).on}
        />
      )}
      {sheet === 'filters' && (
        <FilterSheet
          value={filters}
          onChange={(f) => {
            setFilters(f);
            // Nothing on now leaves only small dots on the map, so show the list instead.
            if (count(at, f).on === 0) {
              setPickedId(undefined);
              moveSheet('half');
            }
          }}
          onClose={() => setSheet(undefined)}
          count={(f) => count(at, f)}
        />
      )}
      {askEnabled && <Ask visible={sheet === 'ask'} onClose={() => setSheet(undefined)} />}
    </View>
  );
}

const LOCATION_NOTE = {
  off: { text: 'Turn on location to see the closest deals', settings: true },
  outside: { text: "You're outside NYC, so distances are hidden", settings: false },
  failed: { text: "Couldn't get your location", settings: false },
};

/** What the pin colors mean. */
function Legend({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <Pressable
      style={styles.legend}
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={open ? 'Orange, Super deal. Blue, on now. Grey, later. Hide the key' : 'Show what the pin colors mean'}
    >
      {open &&
        (
          [
            [C.orange, C.orange, 'Super deal'],
            [C.link, C.link, 'On now'],
            [C.off, C.off, 'Later'],
          ] as const
        ).map(([color, ring, label]) => (
          <View key={label} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: color, borderColor: ring }]} />
            <Text style={styles.legendText} maxFontSizeMultiplier={1.1}>
              {label}
            </Text>
          </View>
        ))}
      <Text style={styles.legendHide} maxFontSizeMultiplier={1.1}>
        {open ? 'Hide' : 'Key'}
      </Text>
    </Pressable>
  );
}

function Ask({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { places, at, me, credits, setCredits, needsSignIn } = useApp();

  const ask = async (question: string) => {
    const context: AskContextDeal[] = places
      .map((p) => {
        const a = activeDeal(p, at, 'best', true);
        const t = me && travelMinutes(me, p);
        const next = a ? undefined : nextStart(p, at);
        return {
          name: p.name,
          category: CATEGORY_LABEL[categoryOf(p)],
          area: AREA_LABEL[p.area],
          address: p.address,
          minutesAway: t ? Math.round(Math.min(t.transit, t.walk)) : undefined,
          activeNow: !!a,
          hours: describeWindows(p.windows) + (a ? ` (ends ${formatTime(a.endsAt)})` : ''),
          nextStarts: next ? `${next.toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(next)}` : undefined,
          items: p.items.map((i) => [i.label, formatPrice(i)].filter(Boolean).join(' ')),
          source: p.sourceUrl,
        };
      })
      .sort((x, y) => Number(y.activeNow) - Number(x.activeNow) || (x.minutesAway ?? 0) - (y.minutesAway ?? 0))
      .slice(0, 60);
    const res = await askDeals(question, context, at);
    setCredits(res.balance);
    return res.answer;
  };

  return (
    <AskAI
      visible={visible}
      onClose={onClose}
      credits={credits}
      blockedReason={
        needsSignIn
          ? 'Sign in with Apple or Google to use Ask AI.'
          : credits !== undefined && credits < 1
            ? 'You are out of questions. Confirm a price or two to earn more.'
            : undefined
      }
      onSignIn={() => {
        onClose();
        router.push('/sign-in');
      }}
      onAsk={ask}
    />
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', top: 0, left: 0, right: 0 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 14, gap: 8 },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    backgroundColor: C.card,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 12,
    ...floating,
  },
  noteText: { color: C.text, fontSize: 14, fontWeight: '600' },
  legend: { alignSelf: 'flex-end', backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, gap: 4, ...floating },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 11, height: 11, borderRadius: 6, borderWidth: 1.5 },
  legendText: { fontSize: 13, lineHeight: 16, fontWeight: '500', color: C.ink },
  legendHide: { fontSize: 13, lineHeight: 16, color: C.muted },
  list: { paddingHorizontal: 14, paddingTop: 4, gap: 14 },
  section: { fontFamily: F.bold, fontSize: 24, lineHeight: 28, color: C.ink, marginTop: 10, marginLeft: 4 },
  none: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  empty: { flex: 1, color: C.text, fontSize: 16, lineHeight: 22 },
  updated: { fontSize: 13, color: C.muted, marginLeft: 4 },
  picked: { position: 'absolute', left: 14, right: 14 },
  pickedClose: { alignSelf: 'flex-end', marginBottom: 10 },
});

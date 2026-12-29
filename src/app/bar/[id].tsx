// A bar's page: is the deal on, what it costs each day, how to get there,
// where the info came from, and what else is close.

import { ReactNode, useMemo, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AbeCircle } from '../../components/Abe';
import { BarCard, startWords, travelWords } from '../../components/BarCard';
import { Button } from '../../components/Button';
import { Fade } from '../../components/Fade';
import { Icon } from '../../components/Icon';
import { BIG_PIN_UP, BOTTOM, PricePin } from '../../components/Pins';
import { VerifyCard } from '../../components/VerifyCard';
import { MAP_PROPS, ON_MAP, lookAt } from '../../components/mapLook';
import { Card, RoundButton, Section } from '../../components/ui';
import { AREA_LABEL, DealItem, Place } from '../../data/deals';
import { useApp } from '../../lib/AppState';
import {
  abesFor,
  activeDeal,
  categoryOf,
  describeWindows,
  formatDuration,
  formatPrice,
  formatTime,
  isCheapDrink,
  itemScore,
  itemsOn,
  onDay,
  pinLabel,
  tierFor,
  travelMinutes,
  windowHours,
} from '../../lib/deals';
import { isStale, needsCheck } from '../../lib/feedCore';
import { distanceMeters } from '../../lib/geo';
import { directions, open, ride, shareBar, shortDate } from '../../lib/links';
import { usePhoto } from '../../lib/photos';
import { rowFor } from '../../lib/rows';
import { C, F, resting } from '../../theme';

export default function BarScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const place = useApp().byId.get(id);
  if (place) return <BarPage key={id} place={place} />;
  return (
    <View style={styles.gone}>
      <View style={{ alignItems: 'center' }}>
        <AbeCircle size={150} mood="unsure" />
      </View>
      <Text style={styles.goneText}>This bar isn't on the map anymore.</Text>
      <Button label="Back to the map" onPress={close} />
    </View>
  );
}

const openBar = (p: Place) => router.push(`/bar/${p.id}`);

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

function BarPage({ place }: { place: Place }) {
  const app = useApp();
  const { at, me } = app;
  const look = lookAt(at);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // iPhone shows this as a card below the status bar, so it needs no room for it.
  const top = Platform.OS === 'ios' ? 14 : insets.top + 8;

  const cat = categoryOf(place);
  const row = rowFor(place, at, me);
  const travel = me && travelMinutes(me, place);
  const walk = !!travel && (travel.walk <= 15 || travel.walk <= travel.transit);
  const { photo, loading } = usePhoto(place);
  const saved = app.saved.includes(place.id);
  const planned = app.plan.ids.includes(place.id);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [checking, setChecking] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // ── The day being shown: the next time it's that weekday ──
  const running = activeDeal(place, at, 'best', true);
  const today = running?.startsAt ?? at;
  const week = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const date = new Date(today);
    date.setDate(date.getDate() + ((d - today.getDay() + 7) % 7));
    return date;
  });
  const [weekday, setWeekday] = useState((row?.startsAt ?? today).getDay());
  const day = week.find((d) => d.getDay() === weekday)!;
  const isToday = day.toDateString() === today.toDateString();
  const windows = place.windows.filter((w) => onDay(w, day));
  const items = itemsOn(place, day).sort((a, b) => itemScore(a, cat) - itemScore(b, cat));

  // ── Close by, on now or soonest ──
  const nearby = useMemo(
    () =>
      app.places
        .filter((p) => p.id !== place.id && distanceMeters(p, place) < 900)
        .flatMap((p) => rowFor(p, at, me) ?? [])
        .sort(
          (a, b) =>
            Number(!!b.endsAt) - Number(!!a.endsAt) ||
            (a.endsAt ? 0 : a.startsAt.getTime() - b.startsAt.getTime()) ||
            distanceMeters(a.place, place) - distanceMeters(b.place, place),
        )
        .slice(0, 3),
    [app.places, place, at, me],
  );

  // The drink on top can stop before the window does.
  const endsAt = row?.endsAt ?? running?.endsAt;
  const status = endsAt
    ? `${cat === 'all-day' ? 'Open' : 'On now'} until ${formatTime(endsAt)}, ${formatDuration((endsAt.getTime() - at.getTime()) / 60000)} left`
    : row
      ? startWords(row.startsAt, at)
      : 'Not on right now';

  const abes = row && abesFor(row.best);
  const isSuper = !!row && tierFor(row.best) === 'steal';
  // The photos are square. Without one, the page starts with the bar's name.
  const hasHero = !!photo || loading;
  const heroH = hasHero ? Math.min(width, Math.round(height * 0.5)) : top + 56;

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        scrollEventThrottle={32}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > heroH - 70)}
      >
        <View style={{ height: heroH }}>
          {photo && (
            <>
              <Image source={photo.hero} style={styles.hero} resizeMode="cover" accessibilityLabel={`${place.name} from the street or inside`} />
              <Fade top height={top + 80} strength={0.6} />
              <Fade height={Math.round(heroH * 0.42)} />
            </>
          )}
        </View>

        <View style={[styles.sheet, hasHero && { marginTop: -46 }]}>
          <Text style={styles.name} accessibilityRole="header">
            {place.name}
          </Text>
          <Text style={styles.meta}>
            {[place.address.split(',')[0], AREA_LABEL[place.area], row && travelWords(row)].filter(Boolean).join(', ')}
          </Text>
          {row && (
            <View style={styles.lead}>
              {!!formatPrice(row.best) && (
                <Text style={styles.leadPrice} maxFontSizeMultiplier={1.1}>
                  {formatPrice(row.best)}
                </Text>
              )}
              <View style={{ flex: 1 }}>
                {isSuper && <Text style={styles.leadSuper}>Super deal</Text>}
                <Text style={styles.leadDrink} numberOfLines={3} maxFontSizeMultiplier={1.3}>
                  {row.best.label}
                </Text>
              </View>
            </View>
          )}
          <Text style={[styles.status, { color: running ? C.link : C.text }]}>{status}</Text>
          {abes && (
            <Text style={styles.abes}>
              {abes.title}. {abes.text}
            </Text>
          )}

          <Section right={`Checked ${shortDate(place.lastChecked)}`}>{cat === 'all-day' ? 'Prices' : 'Happy hour'}</Section>
          <View style={styles.week}>
            {week.map((d) => {
              const on = place.windows.some((w) => onDay(w, d));
              const picked = d.getDay() === weekday;
              const now = d.toDateString() === today.toDateString();
              return (
                <Pressable
                  key={d.getDay()}
                  style={[styles.day, picked && styles.dayPicked]}
                  onPress={() => setWeekday(d.getDay())}
                  accessibilityRole="button"
                  accessibilityState={{ selected: picked }}
                  accessibilityLabel={`${d.toLocaleDateString('en-US', { weekday: 'long' })}${on ? '' : ', no deal'}`}
                >
                  <Text style={[styles.dayText, picked && { color: C.white }, !on && !picked && { color: C.off }]} maxFontSizeMultiplier={1.1}>
                    {d.toLocaleDateString('en-US', { weekday: 'short' })}
                  </Text>
                  {now ? (
                    <Text style={[styles.today, picked && { color: C.white }]} maxFontSizeMultiplier={1}>
                      {d.toDateString() === at.toDateString() ? 'Today' : 'On now'}
                    </Text>
                  ) : (
                    <View style={[styles.dayDot, { backgroundColor: !on ? 'transparent' : picked ? C.white : C.link }]} />
                  )}
                </Pressable>
              );
            })}
          </View>

          <Card style={{ marginTop: 12 }}>
            {windows.length === 0 ? (
              <Text style={styles.noDeal}>
                {cat === 'all-day' ? 'Closed' : 'No deal'} on {day.toLocaleDateString('en-US', { weekday: 'long' })}s.
              </Text>
            ) : (
              <>
                {windows.map((w) => {
                  const live =
                    isToday &&
                    !!running &&
                    formatTime(running.startsAt) === formatTime(timeOn(day, w.start)) &&
                    formatTime(running.endsAt) === formatTime(timeOn(day, w.end));
                  return (
                    <View key={`${w.start}-${w.end}`} style={styles.window}>
                      <Text style={styles.hours}>{windowHours(w)}</Text>
                      {live && (
                        <View style={styles.live}>
                          <Text style={styles.liveText}>On now</Text>
                        </View>
                      )}
                    </View>
                  );
                })}
                <View style={styles.menu}>
                  {items.filter(isCheapDrink).map((i) => (
                    <MenuLine key={i.label} item={i} big sup={tierFor(i, cat) === 'steal'} />
                  ))}
                  {items
                    .filter((i) => !isCheapDrink(i))
                    .map((i) => (
                      <MenuLine key={i.label} item={i} />
                    ))}
                  {!!place.note && <Text style={styles.fine}>{place.note}</Text>}
                </View>
              </>
            )}
            <Pressable style={styles.source} onPress={() => open(place.sourceUrl)} accessibilityRole="link">
              <Text style={styles.sourceText}>
                From <Text style={{ color: C.link, fontWeight: '600' }}>{place.sourceName}</Text>
              </Text>
              <Icon name="link" size={17} color={C.link} />
            </Pressable>
          </Card>

          <Warning place={place} yes={app.stats.get(place.id)?.yes7d ?? 0} />

          <VerifyCard
            alreadyToday={app.verified.has(place.id)}
            needsSignIn={app.needsSignIn}
            onSignIn={() => router.push('/sign-in')}
            onSubmit={(answer, reason, details) => app.verify(place, { answer, reason, details })}
          >
            <Votes place={place} yes={app.stats.get(place.id)?.yes7d ?? 0} no={app.stats.get(place.id)?.no7d ?? 0} />
          </VerifyCard>

          <Section>Getting there</Section>
          <Card>
            <View style={styles.map} pointerEvents="none">
              <MapView
                style={StyleSheet.absoluteFill}
                initialRegion={{ latitude: place.latitude, longitude: place.longitude, latitudeDelta: 0.008, longitudeDelta: 0.008 }}
                {...MAP_PROPS[look]}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
              >
                <Marker coordinate={place} anchor={BOTTOM} centerOffset={BIG_PIN_UP}>
                  <PricePin label={row ? pinLabel(row.best) : place.name} {...ON_MAP[look].picked} edge={ON_MAP[look].edge} big />
                </Marker>
              </MapView>
            </View>
            <InfoLine icon="pin">
              <Text style={styles.info} selectable>
                {place.address}
              </Text>
            </InfoLine>
            <InfoLine icon="clock" last={!travel}>
              <Text style={styles.info}>{describeWindows(place.windows).split(' · ').join('\n')}</Text>
            </InfoLine>
            {travel && (
              <View style={styles.modes}>
                <Mode name="Walk" min={travel.walk} onPress={() => directions(place, 'walk')} />
                {/* Short hops are quicker on foot, so the train isn't offered. */}
                {travel.transit < travel.walk && <Mode name="Transit" min={travel.transit} onPress={() => directions(place, 'transit')} />}
                <Mode name="Bike" min={travel.bike} onPress={() => directions(place, 'bike')} />
              </View>
            )}
          </Card>
          <Button
            label="Check in when you get here"
            icon="pin"
            kind="secondary"
            disabled={checking}
            onPress={async () => {
              setChecking(true);
              setMessage({ ok: false, text: 'Checking where you are…' });
              setMessage(await app.checkIn(place));
              setChecking(false);
            }}
            style={{ marginTop: 12 }}
          />
          <View style={styles.rides}>
            <Button label="Uber" kind="secondary" onPress={() => ride('uber', place)} style={{ flex: 1 }} />
            <Button label="Lyft" kind="secondary" onPress={() => ride('lyft', place)} style={{ flex: 1 }} />
          </View>

          {!!photo?.creditLong && (
            <Text style={styles.credit} onPress={photo.creditUrl ? () => open(photo.creditUrl!) : undefined} accessibilityRole={photo.creditUrl ? 'link' : undefined}>
              {photo.creditLong}
            </Text>
          )}

          {nearby.length > 0 && (
            <>
              <Section>Close by</Section>
              <View style={{ gap: 14 }}>
                {nearby.map((r) => (
                  <BarCard
                    key={r.place.id}
                    row={r}
                    at={at}
                    onPress={openBar}
                    planned={app.plan.ids.includes(r.place.id)}
                    onPlan={app.togglePlan}
                    // They're below the fold, so these stick to prices.
                    wantPhoto={false}
                    priceMayBeOld={needsCheck(r.place, app.now)}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bar, { paddingTop: top }, scrolled && styles.barSolid]} pointerEvents="box-none">
        <RoundButton icon="close" name="Close" onPress={close} />
        {scrolled ? (
          <Text style={styles.barTitle} numberOfLines={1}>
            {place.name}
          </Text>
        ) : (
          <View style={{ flex: 1 }} pointerEvents="none" />
        )}
        <RoundButton
          icon="share"
          name="Share"
          onPress={() => shareBar(place, itemsOn(place, day).filter(isCheapDrink).map((i) => `${formatPrice(i)} ${i.label}`))}
        />
        <RoundButton
          icon="heart"
          name={saved ? 'Saved. Tap to remove' : 'Save'}
          onPress={() => app.toggleSaved(place.id)}
          color={saved ? C.link : C.ink}
          fill={saved ? C.link : undefined}
          selected={saved}
        />
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {!!message && (
          <View style={styles.message}>
            {message.ok && <AbeCircle size={44} mood="happy" />}
            <Text style={styles.messageText} maxFontSizeMultiplier={1.3} accessibilityLiveRegion="polite">
              {message.text}
            </Text>
          </View>
        )}
        <View style={styles.actions}>
          <Button
            label={travel ? `Directions, ${formatDuration(walk ? travel.walk : travel.transit)}` : 'Directions'}
            icon="directions"
            onPress={() => directions(place, walk ? 'walk' : 'transit')}
            style={{ flex: 1.5 }}
          />
          <Button
            label={planned ? 'On plan' : 'Add to plan'}
            icon={planned ? 'check' : 'plus'}
            kind="secondary"
            onPress={() => app.togglePlan(place.id)}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </View>
  );
}

/** "17:30" on that day. */
function timeOn(day: Date, hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

/** One warning at a time: people's reports, then a changed source page, then "just old". */
function Warning({ place, yes }: { place: Place; yes: number }) {
  const f = place.freshness;
  const [title, detail] =
    f?.status === 'reported'
      ? [`People say this changed${f.note ? `: ${f.note}` : '.'}`]
      : f?.status === 'changed'
        ? ['The source page changed, so prices may be different.', f.note]
        : isStale(place, new Date()) && !yes
          ? [`Last confirmed ${shortDate(place.lastChecked)}. Prices may have changed.`]
          : [];
  if (!title) return null;
  return (
    <View style={styles.warning}>
      <Text style={styles.warningText}>{title}</Text>
      {!!detail && <Text style={styles.warningText}>{detail}</Text>}
    </View>
  );
}

/** Live answers win; the daily job's weekly count is the fallback. */
function Votes({ place, yes, no }: { place: Place; yes: number; no: number }) {
  const y = yes || (place.freshness?.yes7d ?? 0);
  const n = place.freshness?.status !== 'reported' ? no : 0;
  return (
    <>
      {y > 0 && (
        <Text style={styles.votes}>
          {y} {y === 1 ? 'person' : 'people'} confirmed it this week.
        </Text>
      )}
      {n > 0 && <Text style={styles.votes}>{n} said something changed this week.</Text>}
    </>
  );
}

function MenuLine({ item, big, sup }: { item: DealItem; big?: boolean; sup?: boolean }) {
  return (
    <View style={styles.menuLine}>
      <Text style={big ? styles.priceBig : styles.price}>{formatPrice(item) || 'Deal'}</Text>
      <Text style={big ? styles.itemBig : styles.item}>{item.label}</Text>
      {sup && (
        <View style={styles.super}>
          <Text style={styles.superText}>Super deal</Text>
        </View>
      )}
    </View>
  );
}

function InfoLine({ icon, last, children }: { icon: 'pin' | 'clock'; last?: boolean; children: ReactNode }) {
  return (
    <View style={styles.infoLine}>
      <Icon name={icon} size={21} color={C.link} />
      <View style={[styles.infoBody, last && { borderBottomWidth: 0 }]}>{children}</View>
    </View>
  );
}

function Mode({ name, min, onPress }: { name: string; min: number; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.mode, pressed && { backgroundColor: C.line }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name} directions, about ${formatDuration(min)}`}
    >
      <Text style={styles.modeTime}>{formatDuration(min)}</Text>
      <Text style={styles.modeName}>{name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  abes: { fontSize: 14, lineHeight: 19, color: C.muted, marginTop: 4 },
  gone: { flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: C.page },
  goneText: { fontSize: 18, textAlign: 'center', color: C.ink },
  hero: { width: '100%', height: '100%' },
  lead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  leadPrice: { fontFamily: F.bold, fontSize: 68, lineHeight: 70, color: C.ink },
  leadSuper: { fontSize: 15, fontWeight: '700', color: C.orangeText },
  leadDrink: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: C.ink },
  credit: { fontSize: 13, lineHeight: 18, color: C.muted, marginTop: 16 },
  sheet: { paddingHorizontal: 18 },
  name: { fontFamily: F.bold, fontSize: 40, lineHeight: 42, color: C.ink },
  meta: { fontSize: 16, lineHeight: 21, color: C.muted, marginTop: 3 },
  status: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  week: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, padding: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, ...resting },
  day: { flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dayPicked: { backgroundColor: C.blue },
  dayText: { fontSize: 14, fontWeight: '600', color: C.ink },
  today: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: C.link },
  dayDot: { width: 5, height: 5, borderRadius: 3, marginVertical: 3.5 },
  noDeal: { fontSize: 16, color: C.muted, padding: 16 },
  window: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14 },
  hours: { fontSize: 19, fontWeight: '700', color: C.ink },
  live: { backgroundColor: C.blueSoft, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 4 },
  liveText: { fontSize: 13, fontWeight: '700', color: C.link },
  menu: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  menuLine: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  priceBig: { fontFamily: F.bold, fontSize: 27, lineHeight: 31, color: C.ink, minWidth: 46 },
  itemBig: { flex: 1, fontSize: 17, color: C.ink },
  price: { fontFamily: F.semi, fontSize: 20, lineHeight: 24, color: C.muted, minWidth: 46 },
  item: { flex: 1, fontSize: 15, color: C.muted },
  super: { backgroundColor: C.orange, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  superText: { fontSize: 12, fontWeight: '700', color: C.onOrange },
  fine: { fontSize: 14, lineHeight: 20, color: C.muted, marginTop: 8 },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    minHeight: 48,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  sourceText: { flex: 1, fontSize: 14, color: C.muted },
  warning: { backgroundColor: C.warnFill, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, marginTop: 12 },
  warningText: { fontSize: 14, lineHeight: 19, color: C.warnText },
  votes: { fontSize: 14, color: C.muted, marginTop: 2 },
  map: { height: 170, backgroundColor: C.fill },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  infoBody: { flex: 1, paddingVertical: 13, paddingRight: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  info: { fontSize: 15, lineHeight: 21, color: C.ink },
  modes: { flexDirection: 'row', gap: 8, padding: 12 },
  mode: { flex: 1, backgroundColor: C.fill, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12 },
  modeTime: { fontSize: 15, fontWeight: '600', color: C.ink },
  modeName: { fontSize: 13, color: C.muted, marginTop: 1 },
  rides: { flexDirection: 'row', gap: 10, marginTop: 12 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  barSolid: { backgroundColor: C.page, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  barTitle: { flex: 1, fontFamily: F.bold, fontSize: 23, color: C.ink },
  footer: { backgroundColor: C.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, paddingHorizontal: 16, paddingTop: 10 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  messageText: { flex: 1, fontSize: 14, lineHeight: 19, color: C.ink, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10 },
});

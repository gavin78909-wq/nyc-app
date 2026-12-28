// A bar's page: is the deal on, what it costs each day, how to get there,
// where the info came from, and what else is close.

import { ReactNode, useMemo, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AbeCircle } from '../../components/Abe';
import { BarCard, startWords, travelWords } from '../../components/BarCard';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Pint } from '../../components/Pint';
import { BIG_PIN_UP, BOTTOM, PricePin } from '../../components/Pins';
import { TONE } from '../../components/PriceTag';
import { VerifyCard } from '../../components/VerifyCard';
import { Card, RoundButton, Section } from '../../components/ui';
import { USE_GOOGLE_MAPS_ON_IOS } from '../../config';
import { AREA_LABEL, DealItem, Place } from '../../data/deals';
import { useApp } from '../../lib/AppState';
import {
  CATEGORY_LABEL,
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
  const insets = useSafeAreaInsets();
  // iPhone shows this as a card below the status bar, so it needs no room for it.
  const top = Platform.OS === 'ios' ? 14 : insets.top + 8;

  const cat = categoryOf(place);
  const row = rowFor(place, at, me);
  const travel = me && travelMinutes(me, place);
  const walk = !!travel && (travel.walk <= 15 || travel.walk <= travel.transit);
  const photo = usePhoto(place);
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
  const tone = running ? TONE[isSuper ? 'super' : 'on'] : { bg: C.ink, fg: C.white };

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        scrollEventThrottle={32}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > HERO_H - 90)}
      >
        <View style={[styles.hero, { height: HERO_H + top, paddingTop: top + 16, backgroundColor: tone.bg }]}>
          {photo ? (
            <>
              <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              {!!photo.author && (
                <Text
                  style={styles.credit}
                  numberOfLines={1}
                  onPress={photo.authorUri ? () => open(photo.authorUri!) : undefined}
                >
                  Photo: {photo.author}, Google
                </Text>
              )}
            </>
          ) : (
            row && (
              <>
                <View style={styles.art}>
                  <Pint
                    size={210}
                    level={row.left}
                    beer={running && isSuper ? C.white : C.orange}
                    foam={running && isSuper ? C.ink : C.white}
                    glass={running && isSuper ? 'rgba(20,32,43,0.55)' : undefined}
                  />
                </View>
                <Text style={[styles.heroPrice, { color: tone.fg }]} maxFontSizeMultiplier={1.1}>
                  {formatPrice(row.best)}
                </Text>
                <Text style={[styles.heroDrink, { color: tone.fg }]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                  {row.best.label}
                </Text>
              </>
            )
          )}
        </View>

        <View style={styles.sheet}>
          <Text style={styles.name} accessibilityRole="header">
            {place.name}
          </Text>
          <Text style={styles.meta}>
            {[AREA_LABEL[place.area], CATEGORY_LABEL[cat], row && travelWords(row)].filter(Boolean).join(' · ')}
          </Text>
          <Text style={[styles.status, { color: running ? C.blue : C.text }]}>{status}</Text>

          {abes && (
            <View style={styles.abes} accessible>
              <AbeCircle size={54} />
              <View style={{ flex: 1 }}>
                <Text style={styles.abesTitle}>{abes.title}</Text>
                <Text style={styles.abesText}>{abes.text}</Text>
              </View>
            </View>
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
                    <View style={[styles.dayDot, { backgroundColor: !on ? 'transparent' : picked ? C.white : C.blue }]} />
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
                From <Text style={{ color: C.blue, fontWeight: '600' }}>{place.sourceName}</Text>
              </Text>
              <Icon name="link" size={17} color={C.blue} />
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
                provider={USE_GOOGLE_MAPS_ON_IOS ? PROVIDER_GOOGLE : undefined}
                mapType={Platform.OS === 'ios' && !USE_GOOGLE_MAPS_ON_IOS ? 'mutedStandard' : 'standard'}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
              >
                <Marker coordinate={place} anchor={BOTTOM} centerOffset={BIG_PIN_UP}>
                  <PricePin label={row ? pinLabel(row.best) : place.name} bg={C.ink} fg={C.white} big />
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
          <View style={styles.rides}>
            <Button label="Uber" kind="secondary" onPress={() => ride('uber', place)} style={{ flex: 1 }} />
            <Button label="Lyft" kind="secondary" onPress={() => ride('lyft', place)} style={{ flex: 1 }} />
          </View>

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
          color={saved ? C.blue : C.ink}
          fill={saved ? C.blue : undefined}
          selected={saved}
        />
        <RoundButton
          icon={planned ? 'check' : 'plus'}
          name={planned ? 'On your plan. Tap to remove' : 'Add to your plan'}
          onPress={() => app.togglePlan(place.id)}
          color={planned ? C.white : C.ink}
          bg={planned ? C.ink : C.white}
          selected={planned}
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
            label="Check in"
            icon="pin"
            kind="secondary"
            disabled={checking}
            onPress={async () => {
              setChecking(true);
              setMessage({ ok: false, text: 'Checking where you are…' });
              setMessage(await app.checkIn(place));
              setChecking(false);
            }}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </View>
  );
}

const HERO_H = 256;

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
      <Icon name={icon} size={21} color={C.blue} />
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
  abes: {
    ...resting,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: C.white,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 16,
  },
  abesTitle: { fontFamily: F.bold, fontSize: 23, lineHeight: 27, color: C.ink },
  abesText: { fontSize: 14, lineHeight: 19, color: C.text },
  gone: { flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: C.page },
  goneText: { fontSize: 18, textAlign: 'center', color: C.ink },
  hero: { justifyContent: 'center', paddingLeft: 20, overflow: 'hidden' },
  art: { position: 'absolute', right: -6, bottom: 6 },
  heroPrice: { fontFamily: F.bold, fontSize: 104, lineHeight: 104 },
  heroDrink: { fontSize: 19, fontWeight: '600', maxWidth: '50%' },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 22,
    maxWidth: '75%',
    fontSize: 11,
    color: C.white,
    backgroundColor: 'rgba(20,32,43,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sheet: {
    marginTop: -22,
    backgroundColor: C.page,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  name: { fontFamily: F.bold, fontSize: 36, lineHeight: 40, color: C.ink },
  meta: { fontSize: 16, lineHeight: 21, color: C.muted, marginTop: 3 },
  status: { fontSize: 16, fontWeight: '700', marginTop: 5 },
  week: { flexDirection: 'row', backgroundColor: C.white, borderRadius: 16, padding: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, ...resting },
  day: { flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dayPicked: { backgroundColor: C.blue },
  dayText: { fontSize: 14, fontWeight: '600', color: C.ink },
  today: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: C.blue },
  dayDot: { width: 5, height: 5, borderRadius: 3, marginVertical: 3.5 },
  noDeal: { fontSize: 16, color: C.muted, padding: 16 },
  window: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14 },
  hours: { fontSize: 19, fontWeight: '700', color: C.ink },
  live: { backgroundColor: C.blueSoft, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 4 },
  liveText: { fontSize: 13, fontWeight: '700', color: C.blue },
  menu: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  menuLine: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  priceBig: { fontFamily: F.bold, fontSize: 27, lineHeight: 31, color: C.ink, minWidth: 46 },
  itemBig: { flex: 1, fontSize: 17, color: C.ink },
  price: { fontFamily: F.semi, fontSize: 20, lineHeight: 24, color: C.muted, minWidth: 46 },
  item: { flex: 1, fontSize: 15, color: C.muted },
  super: { backgroundColor: C.orange, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  superText: { fontSize: 12, fontWeight: '700', color: C.ink },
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
  barSolid: { backgroundColor: C.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  barTitle: { flex: 1, fontFamily: F.bold, fontSize: 23, color: C.ink },
  footer: { backgroundColor: C.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, paddingHorizontal: 16, paddingTop: 10 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  messageText: { flex: 1, fontSize: 14, lineHeight: 19, color: C.ink, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10 },
});

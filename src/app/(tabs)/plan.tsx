// Plan: the bars for one night, in the order their deals start, and the bars
// you've saved.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { AbeCircle } from '../../components/Abe';
import { BarCard } from '../../components/BarCard';
import { BarPicture } from '../../components/BarPicture';
import { Button } from '../../components/Button';
import { CENTER } from '../../components/Pins';
import { useTabBarSpace } from '../../components/TabBar';
import { MAP_PROPS, ON_MAP, lookAt } from '../../components/mapLook';
import { Empty, PageHeader, RoundButton, Segments } from '../../components/ui';
import { AREA_LABEL, Place } from '../../data/deals';
import { useApp } from '../../lib/AppState';
import { dealOnNight, formatDuration, formatPrice, formatTime, tierFor, travelMinutes } from '../../lib/deals';
import { needsCheck } from '../../lib/feedCore';
import { sharePlan } from '../../lib/links';
import { dayOf, nightName } from '../../lib/nights';
import { rowFor } from '../../lib/rows';
import { C, F } from '../../theme';

const openBar = (p: Place) => router.push(`/bar/${p.id}`);

export default function Plan() {
  const { plan, now } = useApp();
  const [tab, setTab] = useState<'plan' | 'saved'>('plan');
  const { space } = useTabBarSpace();
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <PageHeader title="Plan">
        <Segments
          options={[
            { key: 'plan', label: nightName(plan.night, now) },
            { key: 'saved', label: 'Saved' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </PageHeader>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: space + 10 }]}>
        {tab === 'plan' ? <Night /> : <Saved />}
      </ScrollView>
    </View>
  );
}

function Night() {
  const { plan, byId, clearPlan, togglePlan, now } = useApp();
  const places = plan.ids.flatMap((id) => byId.get(id) ?? []);
  const day = dayOf(plan.night);
  const stops = places
    .flatMap((p) => dealOnNight(p, day, now) ?? [])
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.endsAt.getTime() - b.endsAt.getTime());
  const others = places.filter((p) => !stops.some((s) => s.place.id === p.id));
  const name = nightName(plan.night, now);

  if (places.length === 0) {
    return (
      <Empty
        art={<AbeCircle size={190} />}
        title="Put Abe to work tonight"
        lines={[
          ['plus', 'Tap + on a bar to add it'],
          ['clock', "We'll put them in happy hour order"],
          ['share', 'Send the list to your friends'],
        ]}
      >
        <Button label="Find bars" onPress={() => router.navigate('/')} style={{ alignSelf: 'stretch' }} />
      </Empty>
    );
  }

  return (
    <>
      {stops.length > 0 && <Route stops={stops.map((s) => s.place)} />}
      <Text style={styles.title} accessibilityRole="header">
        {name}, {places.length} {places.length === 1 ? 'bar' : 'bars'}
      </Text>
      <Text style={styles.date}>
        {day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        {stops.length > 1 && ', earliest first'}
      </Text>
      {stops.map((s, i) => {
        const before = stops[i - 1]?.place;
        return (
          <View key={s.place.id}>
            {before && <Text style={styles.hop}>{hopWords(before, s.place)}</Text>}
            <Stop
              place={s.place}
              time={`${formatTime(s.startsAt)} to ${formatTime(s.endsAt)}`}
              price={formatPrice(s.best)}
              isSuper={tierFor(s.best) === 'steal'}
              drink={s.best.label}
              number={i + 1}
              over={s.endsAt <= now}
              onRemove={() => togglePlan(s.place.id)}
            />
          </View>
        );
      })}
      {others.map((p) => (
        <View key={p.id} style={{ marginTop: 14 }}>
          <Stop place={p} time={`No deal on ${day.toLocaleDateString('en-US', { weekday: 'long' })}s`} onRemove={() => togglePlan(p.id)} />
        </View>
      ))}
      <Button label="Share with friends" icon="share" onPress={() => sharePlan(name, stops, others)} style={{ marginTop: 22 }} />
      <Pressable onPress={clearPlan} style={styles.clear} accessibilityRole="button">
        <Text style={styles.clearText}>Clear the plan</Text>
      </Pressable>
    </>
  );
}

/** "8 min walk", or the train when it's far. */
function hopWords(from: Place, to: Place) {
  const t = travelMinutes(from, to);
  return t.walk <= 20 || t.walk <= t.transit ? `${formatDuration(t.walk)} walk` : `${formatDuration(t.transit)} by transit`;
}

/** The night on a map: numbered stops, joined in order. */
function Route({ stops }: { stops: Place[] }) {
  const look = lookAt(useApp().now);
  const lat = stops.map((p) => p.latitude);
  const lon = stops.map((p) => p.longitude);
  const [s, n, w, e] = [Math.min(...lat), Math.max(...lat), Math.min(...lon), Math.max(...lon)];
  const region = {
    latitude: (s + n) / 2,
    longitude: (w + e) / 2,
    latitudeDelta: Math.max((n - s) * 1.7, 0.012),
    longitudeDelta: Math.max((e - w) * 1.4, 0.012),
  };
  return (
    <View style={styles.map} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={`Map of ${stops.map((p) => p.name).join(', then ')}`}>
      <MapView
        // A new map when the stops change, so all of them are in view.
        key={stops.map((p) => p.id).join()}
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        {...MAP_PROPS[look]}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
      >
        {stops.length > 1 && (
          <Polyline
            coordinates={stops.map(({ latitude, longitude }) => ({ latitude, longitude }))}
            strokeColor={ON_MAP[look].route}
            strokeWidth={2}
            lineDashPattern={[2, 6]}
          />
        )}
        {stops.map((p, i) => (
          <Marker key={p.id} coordinate={p} anchor={CENTER}>
            <View style={styles.pin}>
              <Text style={styles.pinText} allowFontScaling={false}>
                {i + 1}
              </Text>
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

type StopProps = {
  place: Place;
  time: string;
  price?: string;
  isSuper?: boolean;
  drink?: string;
  number?: number;
  over?: boolean;
  onRemove: () => void;
};

function Stop({ place, time, price = '', isSuper, drink, number, over, onRemove }: StopProps) {
  const off = !drink || over;
  return (
    <View style={styles.stop}>
      <Pressable
        style={styles.stopMain}
        onPress={() => openBar(place)}
        accessibilityRole="button"
        accessibilityLabel={`${number ? `Stop ${number}, ` : ''}${place.name}. ${time}. ${price} ${drink ?? ''}`}
      >
        <BarPicture id={place.id} price={drink ? price : 'None'} tone={off ? 'off' : isSuper ? 'super' : 'on'} size={84} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.time, !drink && { color: C.warnText }]}>{over ? `Ended, was ${time}` : time}</Text>
          <Text style={styles.name} numberOfLines={2}>
            {place.name}
          </Text>
          <Text style={styles.sub} numberOfLines={2}>
            {[drink && `${price} ${drink}`.trim(), AREA_LABEL[place.area]].filter(Boolean).join(', ')}
          </Text>
        </View>
      </Pressable>
      <RoundButton icon="close" name={`Remove ${place.name}`} size={32} bg={C.fill} color={C.muted} onPress={onRemove} />
    </View>
  );
}

function Saved() {
  const { saved, byId, at, me, now, plan, togglePlan } = useApp();
  const rows = saved.flatMap((id) => {
    const p = byId.get(id);
    return (p && rowFor(p, at, me)) ?? [];
  });
  if (rows.length === 0) {
    return (
      <Empty
        art={<AbeCircle size={150} mood="happy" />}
        title="Abe never forgets a bar"
        lines={[
          ['heart', "Tap the heart on a bar's page"],
          ['bell', 'Get a heads up before its deal starts'],
        ]}
      >
        <Button label="Find bars" onPress={() => router.navigate('/')} style={{ alignSelf: 'stretch' }} />
      </Empty>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      {rows.map((r) => (
        <BarCard
          key={r.place.id}
          row={r}
          at={at}
          onPress={openBar}
          planned={plan.ids.includes(r.place.id)}
          onPlan={togglePlan}
          priceMayBeOld={needsCheck(r.place, now)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, padding: 16 },
  map: { height: 210, borderRadius: 20, overflow: 'hidden', marginBottom: 18, backgroundColor: C.card },
  pin: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C.white, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  pinText: { fontFamily: F.bold, fontSize: 19, lineHeight: 23, color: C.white },
  title: { fontFamily: F.bold, fontSize: 38, lineHeight: 42, color: C.ink },
  date: { fontSize: 16, lineHeight: 21, color: C.muted, marginTop: 2, marginBottom: 18 },
  stop: { flexDirection: 'row', alignItems: 'center' },
  stopMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 10 },
  time: { fontSize: 14, fontWeight: '700', color: C.link },
  name: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 1 },
  sub: { fontSize: 14, lineHeight: 19, color: C.muted, marginTop: 1 },
  hop: { fontSize: 13, color: C.muted, marginLeft: 41, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: C.raised, paddingVertical: 4, marginVertical: 5 },
  clear: { alignItems: 'center', paddingVertical: 16 },
  clearText: { fontSize: 16, fontWeight: '600', color: C.muted },
});

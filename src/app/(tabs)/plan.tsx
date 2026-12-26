// Plan: the bars for one night, in the order their deals start, and the bars
// you've saved.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Abe } from '../../components/Abe';
import { BarCard } from '../../components/BarCard';
import { Button } from '../../components/Button';
import { useTabBarSpace } from '../../components/TabBar';
import { Card, Empty, PageHeader, RoundButton, Segments } from '../../components/ui';
import { AREA_LABEL, Place } from '../../data/deals';
import { useApp } from '../../lib/AppState';
import { dealOnNight, formatDuration, formatPrice, formatTime, travelMinutes } from '../../lib/deals';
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
        art={
          <View style={styles.abe}>
            <Abe height={170} />
          </View>
        }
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
      <Text style={styles.date}>
        {day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}, {places.length}{' '}
        {places.length === 1 ? 'bar' : 'bars'}
      </Text>
      <Card>
        {stops.map((s, i) => {
          const before = stops[i - 1]?.place;
          return (
            <View key={s.place.id}>
              {before && <Text style={styles.hop}>{hopWords(before, s.place)}</Text>}
              <Stop
                place={s.place}
                time={`${formatTime(s.startsAt)} to ${formatTime(s.endsAt)}`}
                deal={`${formatPrice(s.best)} ${s.best.label}`}
                number={i + 1}
                over={s.endsAt <= now}
                onRemove={() => togglePlan(s.place.id)}
              />
            </View>
          );
        })}
        {others.map((p) => (
          <Stop
            key={p.id}
            place={p}
            time={`No deal on ${day.toLocaleDateString('en-US', { weekday: 'long' })}s`}
            onRemove={() => togglePlan(p.id)}
          />
        ))}
      </Card>
      <Button label="Share with friends" icon="share" onPress={() => sharePlan(name, stops, others)} style={{ marginTop: 16 }} />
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

type StopProps = { place: Place; time: string; deal?: string; number?: number; over?: boolean; onRemove: () => void };

function Stop({ place, time, deal, number, over, onRemove }: StopProps) {
  return (
    <View style={styles.stop}>
      <Pressable style={styles.stopMain} onPress={() => openBar(place)} accessibilityRole="button">
        <View style={[styles.number, (!deal || over) && { backgroundColor: C.off }]}>
          <Text style={styles.numberText} maxFontSizeMultiplier={1.1}>
            {number ?? '!'}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.time, !deal && { color: C.warnText }]}>{over ? `Ended, was ${time}` : time}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {place.name}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {[deal, AREA_LABEL[place.area]].filter(Boolean).join(' · ')}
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
        icon="heart"
        title="Keep your favorites"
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
  abe: {
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: C.blue,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  page: { flexGrow: 1, padding: 16 },
  date: { fontSize: 15, color: C.muted, marginBottom: 10, marginLeft: 2 },
  stop: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
  stopMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  number: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: F.bold, fontSize: 19, lineHeight: 23, color: C.white },
  time: { fontSize: 14, fontWeight: '700', color: C.blue },
  name: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 1 },
  sub: { fontSize: 14, color: C.muted, marginTop: 1 },
  hop: { fontSize: 13, color: C.muted, marginLeft: 31, paddingLeft: 32, borderLeftWidth: 2, borderLeftColor: C.line, paddingVertical: 5 },
  clear: { alignItems: 'center', paddingVertical: 16 },
  clearText: { fontSize: 16, fontWeight: '600', color: C.muted },
});

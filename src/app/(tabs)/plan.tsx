// Plan: build a night out, bar by bar, and find the bars you've saved.

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { AbeCircle } from '../../components/Abe';
import { BarCard } from '../../components/BarCard';
import { Button } from '../../components/Button';
import { CENTER } from '../../components/Pins';
import { PlanBuilder, Setup, barsAt, bestWhere, inWhere } from '../../components/PlanBuilder';
import { PlanStopRow, hopWords } from '../../components/PlanStopRow';
import { StopPicker } from '../../components/StopPicker';
import { useTabBarSpace } from '../../components/TabBar';
import { TimePicker } from '../../components/TimePicker';
import { NIGHT_MAP } from '../../components/nightMap';
import { Empty, PageHeader, Segments } from '../../components/ui';
import { Place } from '../../data/deals';
import { useApp } from '../../lib/AppState';
import { formatDuration, formatTime } from '../../lib/deals';
import { needsCheck } from '../../lib/feedCore';
import { sharePlan } from '../../lib/links';
import { dayOf, nightName, nightOf } from '../../lib/nights';
import { DEFAULT_START, NightPlan, STAY_MIN, betterOrder, buildNight, costOf, defaultTime, optionsAfter, schedule } from '../../lib/plan';
import { rowFor } from '../../lib/rows';
import { minutesFor, timeOnDay } from '../../lib/times';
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
            { key: 'plan', label: plan.ids.length ? nightName(plan.night, now) : 'Your night' },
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
  const { plan, setPlan, clearPlan, togglePlan, places, byId, saved, me, now, when } = useApp();
  const stops = useMemo(() => schedule(plan, plan.ids.flatMap((id) => byId.get(id) ?? [])), [plan, byId]);

  const order = stops.map((s) => s.place.id);

  // ── What Abe was asked for. Until you choose, it follows Discover's time and where you are ──
  const [chosen, setChosen] = useState<Partial<Setup>>({});
  const late = now.getTime() - 30 * 60000;
  const time = [chosen.time, when].find((t) => t && t.getTime() > late) ?? defaultTime(now);
  const drink = chosen.drink ?? 'best';
  const guess = useMemo(
    () => (plan.ids.length ? 'near' : bestWhere(barsAt(places, new Date(time.getTime()), drink), me)),
    // `time` is a new date each minute, but only a new time matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan.ids.length === 0, places, time.getTime(), drink, me],
  );
  const setup: Setup = { time, where: chosen.where ?? guess, drink, stops: chosen.stops ?? 3 };

  /** The bars Abe has already shown, and what he was asked for when he did. */
  const [shown, setShown] = useState<{ setup: Setup; ids: string[]; found: number; same: boolean }>();
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState<number>();
  const [timing, setTiming] = useState(false);

  const taste = { drink: plan.drink ?? 'best', saved, unsure: (p: Place) => needsCheck(p, now) };

  const build = (s: Setup, seen: string[]) => {
    const at = { night: nightOf(s.time), start: minutesFor(s.time) };
    const ids = buildNight(at, inWhere(places, s.where, me), places, s.stops, { ...taste, drink: s.drink, seen: new Set(seen) });
    if (!ids.length) return;
    setShown({ setup: s, ids: [...seen, ...ids], found: ids.length, same: ids.join() === order.join() });
    setEditing(false);
    setPlan({ ...at, ids, drink: s.drink });
  };

  const startOver = () => {
    setShown(undefined);
    setEditing(false);
    clearPlan();
  };

  // ── Picking a bar for stop `picking`: a new last one, or instead of the one that's there ──
  const base: NightPlan = plan.ids.length ? plan : { night: nightOf(time), start: minutesFor(time), ids: [], drink };
  const picker = picking !== undefined && (
    <Picking
      stops={stops}
      index={picking}
      base={base}
      // The first bar can be anywhere, but start with the area you chose.
      closeTo={plan.ids.length ? [] : inWhere(places, setup.where, me).map((p) => p.id)}
      onPick={(p) => {
        setShown((s) => s && { ...s, same: false });
        setPlan({ ...base, ids: [...order.slice(0, picking), p.id, ...order.slice(picking + 1)] });
        setPicking(undefined);
      }}
      onClose={() => setPicking(undefined)}
    />
  );

  if (stops.length === 0) {
    return (
      <>
        <PlanBuilder
          setup={setup}
          onChange={(s) => setChosen((c) => ({ ...c, ...s }))}
          places={places}
          me={me}
          now={now}
          onBuild={() => build(setup, [])}
          onPick={() => setPicking(0)}
        />
        {picker}
      </>
    );
  }

  const day = dayOf(plan.night);
  const name = nightName(plan.night, now);
  const last = stops[stops.length - 1];
  const leave = (i: number) => new Date(stops[i].arrive.getTime() + STAY_MIN * 60000);
  const cost = costOf(stops);
  const better = betterOrder(plan, byId);
  const move = (i: number) => {
    const ids = [...order];
    [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
    setPlan({ ...plan, ids });
  };

  return (
    <>
      <Route stops={stops.map((s) => s.place)} />
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {name}, {stops.length} {stops.length === 1 ? 'bar' : 'bars'}
        </Text>
        <Pressable onPress={() => setEditing(!editing)} hitSlop={12} accessibilityRole="button">
          <Text style={styles.link}>{editing ? 'Done' : 'Edit'}</Text>
        </Pressable>
      </View>
      <Text style={styles.date}>
        {day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}, {formatTime(stops[0].arrive)} to about{' '}
        {formatTime(leave(stops.length - 1))}.{cost > 0 && ` One drink at each is $${Number.isInteger(cost) ? cost : cost.toFixed(2)} before tip.`}
      </Text>
      <Pressable onPress={() => setTiming(true)} hitSlop={8} style={styles.when} accessibilityRole="button">
        <Text style={styles.link}>Change the time</Text>
      </Pressable>

      {shown && !shown.same && shown.found < shown.setup.stops && shown.found === stops.length && (
        <Text style={styles.note}>
          Abe only found {stops.length === 1 ? 'one bar' : `${stops.length} bars`} that fit. An earlier start usually finds more.
        </Text>
      )}
      {shown?.same && <Text style={styles.note}>That's the best Abe can do for then and there. Another time or neighborhood gives him more to work with.</Text>}
      {better && (
        <View style={styles.fix}>
          <Text style={styles.fixText}>A different order catches more of these deals.</Text>
          <Pressable onPress={() => setPlan({ ...plan, ids: better })} hitSlop={12} accessibilityRole="button">
            <Text style={styles.link}>Fix the order</Text>
          </Pressable>
        </View>
      )}

      {stops.map((s, i) => (
        <View key={s.place.id}>
          {s.hop && (
            <Text style={styles.hop}>
              {hopWords(s.hop)}
              {s.wait >= 10 && `, then ${formatDuration(s.wait)} until its deal starts`}
            </Text>
          )}
          <PlanStopRow
            stop={s}
            number={i + 1}
            over={leave(i) <= now}
            editing={editing}
            onOpen={() => openBar(s.place)}
            onSwap={() => setPicking(i)}
            onRemove={() => togglePlan(s.place.id)}
            onEarlier={i > 0 ? () => move(i) : undefined}
          />
        </View>
      ))}

      <Button label="Add a bar" icon="plus" kind="secondary" onPress={() => setPicking(stops.length)} style={{ marginTop: 22 }} />
      <Button label="Share with friends" icon="share" onPress={() => sharePlan(name, stops)} style={{ marginTop: 10 }} />
      <View style={styles.bottom}>
        {shown && (
          <Pressable onPress={() => build(shown.setup, shown.ids)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.link}>Try different bars</Text>
          </Pressable>
        )}
        <Pressable onPress={startOver} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.link, { color: C.muted }]}>Start over</Text>
        </Pressable>
      </View>

      {picker}
      {timing && (
        <TimePicker
          visible
          value={timeOnDay(day, plan.start ?? DEFAULT_START)}
          onChange={(d) => setPlan({ ...plan, night: nightOf(d ?? now), start: minutesFor(d ?? now) })}
          onClose={() => setTiming(false)}
          countAt={(d) =>
            d.getTime() < late ? 0 : schedule({ ...plan, night: nightOf(d), start: minutesFor(d) }, stops.map((s) => s.place)).filter((s) => s.best).length
          }
          action={(n) => (n === stops.length ? 'Start then, every deal is on' : `Start then, ${n} of ${stops.length} deals on`)}
        />
      )}
    </>
  );
}

type PickingProps = {
  stops: ReturnType<typeof schedule>;
  index: number;
  base: NightPlan;
  /** Bars to list first. */
  closeTo: string[];
  onPick: (p: Place) => void;
  onClose: () => void;
};

function Picking({ stops, index, base, closeTo, onPick, onClose }: PickingProps) {
  const { places, saved, now } = useApp();
  const before = stops[index - 1];
  const options = useMemo(() => {
    const taken = new Set(base.ids);
    const all = optionsAfter(
      before,
      base,
      places.filter((p) => !taken.has(p.id)),
      { drink: base.drink ?? 'best', saved, unsure: (p) => needsCheck(p, now) },
    );
    const first = new Set(closeTo);
    return first.size ? [...all.filter((o) => first.has(o.place.id)), ...all.filter((o) => !first.has(o.place.id))] : all;
    // Worked out once: the list shouldn't move while you're reading it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <StopPicker
      title={stops[index] ? `Instead of ${stops[index].place.name}` : before ? 'Where next?' : 'Where first?'}
      sub={before ? `Cheap when you'd get there from ${before.place.name}` : `Cheap at ${formatTime(timeOnDay(dayOf(base.night), base.start ?? DEFAULT_START))}, best first`}
      options={options}
      onPick={onPick}
      onClose={onClose}
    />
  );
}

/** The night on a map: numbered stops, joined in order. */
function Route({ stops }: { stops: Place[] }) {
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
        {...NIGHT_MAP}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
      >
        {stops.length > 1 && (
          <Polyline
            coordinates={stops.map(({ latitude, longitude }) => ({ latitude, longitude }))}
            strokeColor={C.white}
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
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  title: { flex: 1, fontFamily: F.bold, fontSize: 38, lineHeight: 42, color: C.ink },
  date: { fontSize: 16, lineHeight: 22, color: C.muted, marginTop: 2 },
  when: { alignSelf: 'flex-start', marginTop: 6, marginBottom: 20 },
  link: { fontSize: 16, fontWeight: '600', color: C.link },
  note: { fontSize: 15, lineHeight: 20, color: C.text, marginBottom: 16 },
  fix: { backgroundColor: C.warnFill, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, gap: 6, marginBottom: 18 },
  fixText: { fontSize: 15, lineHeight: 20, color: C.warnText },
  hop: { fontSize: 13, color: C.muted, marginLeft: 41, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: C.raised, paddingVertical: 4, marginVertical: 5 },
  bottom: { flexDirection: 'row', justifyContent: 'center', gap: 32, paddingVertical: 18 },
});

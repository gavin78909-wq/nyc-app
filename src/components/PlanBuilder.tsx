// The Plan tab before there's a plan: say when, where and what, and Abe picks
// the bars.

import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, Area, Place } from '../data/deals';
import { formatTime, searchable } from '../lib/deals';
import type { LatLng } from '../lib/geo';
import { nightName, nightOf } from '../lib/nights';
import { Option, PlanDrink, nearTo, optionsAfter } from '../lib/plan';
import { minutesFor } from '../lib/times';
import { C, F } from '../theme';
import { AbeCircle } from './Abe';
import { Button } from './Button';
import { Choice } from './FilterSheet';
import { Icon } from './Icon';
import { ListModal } from './ListModal';
import { TimePicker } from './TimePicker';
import { Card, Row } from './ui';

export type Where = 'near' | Area;
export type Setup = { time: Date; where: Where; drink: PlanDrink; stops: number };

const DRINKS = [
  { key: 'best', label: 'Either' },
  { key: 'beer', label: 'Beer' },
  { key: 'cocktails', label: 'Cocktails' },
] as const;
const STOPS = [
  { key: '2', label: '2' },
  { key: '3', label: '3' },
  { key: '4', label: '4' },
] as const;

/** Every bar with something cheap at that time. */
export const barsAt = (places: Place[], time: Date, drink: PlanDrink) =>
  optionsAfter(undefined, { night: nightOf(time), start: minutesFor(time) }, places, { drink });

/** The bars a night can start at. */
export const inWhere = (places: Place[], where: Where, me?: LatLng) =>
  where === 'near' ? (me ? nearTo(me, places) : []) : places.filter((p) => p.area === where);

/** Near you if there's something on, or the neighborhood with the most. */
export function bestWhere(on: Option[], me?: LatLng): Where {
  if (me && nearTo(me, on.map((o) => o.place)).length >= 3) return 'near';
  return countAreas(on)[0]?.area ?? 'east-village';
}

function countAreas(on: Option[]) {
  const n = new Map<Area, number>();
  for (const o of on) n.set(o.place.area, (n.get(o.place.area) ?? 0) + 1);
  return [...n].map(([area, count]) => ({ area, count })).sort((a, b) => b.count - a.count || AREA_LABEL[a.area].localeCompare(AREA_LABEL[b.area]));
}

const bars = (n: number) => `${n} ${n === 1 ? 'bar' : 'bars'}`;

type Props = {
  setup: Setup;
  onChange: (s: Partial<Setup>) => void;
  places: Place[];
  me?: LatLng;
  now: Date;
  onBuild: () => void;
  /** Pick the first bar yourself. */
  onPick: () => void;
};

export function PlanBuilder({ setup, onChange, places, me, now, onBuild, onPick }: Props) {
  const { time, where, drink, stops } = setup;
  const [open, setOpen] = useState<'time' | 'where'>();
  const on = useMemo(() => barsAt(places, time, drink), [places, time, drink]);
  const here = inWhere(on.map((o) => o.place), where, me).length;
  const isPast = (d: Date) => d.getTime() < now.getTime() - 30 * 60000;

  return (
    <>
      <View style={styles.top}>
        <AbeCircle size={76} mood="happy" />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} accessibilityRole="header">
            Put Abe to work
          </Text>
          <Text style={styles.text}>He'll line up bars a short walk apart, each with a cheap drink on when you get there.</Text>
        </View>
      </View>

      <Card style={{ marginTop: 20 }}>
        <Row icon="clock" label={`${nightName(nightOf(time), now)}, ${formatTime(time)}`} sub="When you're starting" onPress={() => setOpen('time')} />
        <Row icon="pin" label={where === 'near' ? 'Near me' : AREA_LABEL[where]} sub={here ? `${bars(here)} with a cheap drink then` : 'Nothing cheap there then'} onPress={() => setOpen('where')} last />
      </Card>

      <Text style={styles.label}>Drink</Text>
      <Choice options={DRINKS} value={drink} onChange={(drink) => onChange({ drink })} />
      <Text style={styles.label}>How many bars</Text>
      <Choice options={STOPS} value={String(stops) as '2' | '3' | '4'} onChange={(n) => onChange({ stops: Number(n) })} />

      <Button label="Build my night" onPress={onBuild} disabled={!here} style={{ marginTop: 26 }} />
      <Pressable onPress={onPick} style={styles.pick} accessibilityRole="button">
        <Text style={styles.pickText}>Pick the bars myself</Text>
      </Pressable>

      {open === 'time' && (
        <TimePicker
          visible
          value={time}
          onChange={(d) => onChange({ time: d ?? now })}
          onClose={() => setOpen(undefined)}
          countAt={(d) => (isPast(d) ? 0 : inWhere(barsAt(places, d, drink).map((o) => o.place), where, me).length)}
          action={(n) => `Start then, ${bars(n)} on`}
        />
      )}
      {open === 'where' && (
        <ListModal
          title="Where to?"
          sub={`Bars with a cheap drink at ${formatTime(time)}`}
          placeholder="Neighborhood"
          onClose={() => setOpen(undefined)}
          find={(query) => {
            const q = searchable(query);
            const near = me && !q ? [{ area: 'near' as Where, count: inWhere(on.map((o) => o.place), 'near', me).length }] : [];
            return [...near, ...countAreas(on).filter((a) => searchable(AREA_LABEL[a.area]).includes(q))];
          }}
          keyOf={(a) => a.area}
          none={(q) => (q ? `Nothing on then in "${q}".` : 'Nothing cheap is on then. Try another time.')}
          render={(a) => (
            <Pressable
              style={({ pressed }) => [styles.area, pressed && { opacity: 0.7 }]}
              onPress={() => {
                onChange({ where: a.area });
                setOpen(undefined);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: a.area === where }}
            >
              <Text style={styles.areaName}>{a.area === 'near' ? 'Near me' : AREA_LABEL[a.area]}</Text>
              <Text style={styles.areaCount}>{bars(a.count)}</Text>
              <View style={{ width: 20 }}>{a.area === where && <Icon name="check" size={20} color={C.link} />}</View>
            </Pressable>
          )}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4 },
  title: { fontFamily: F.bold, fontSize: 30, lineHeight: 34, color: C.ink },
  text: { fontSize: 15, lineHeight: 20, color: C.text, marginTop: 2 },
  label: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 20, marginBottom: 8 },
  pick: { alignItems: 'center', paddingVertical: 16 },
  pickText: { fontSize: 16, fontWeight: '600', color: C.link },
  area: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  areaName: { flex: 1, fontSize: 17, fontWeight: '600', color: C.ink },
  areaCount: { fontSize: 15, color: C.muted },
});

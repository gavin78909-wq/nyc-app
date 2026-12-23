// "When are you going?" sheet: pick a day and a time, or go back to Now.
// Only spots with a deal running at that moment stay on the map.

import { ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTime } from '../lib/deals';
import { C, F } from '../theme';
import { Button } from './Button';

type Props = {
  visible: boolean;
  value: Date | null;
  onChange: (d: Date | null) => void;
  onClose: () => void;
  /** How many bars have a deal on at that time. */
  countAt: (d: Date) => number;
};

// 11 AM to 2 AM, every 30 minutes. Minutes after midnight.
const TIMES: number[] = [];
for (let m = 11 * 60; m <= 26 * 60; m += 30) TIMES.push(m);

export function TimePicker({ visible, value, onChange, onClose, countAt }: Props) {
  // Before 4 AM it's still last night, so the list starts there.
  const lateNight = new Date().getHours() < 4;
  const days = nextDays(7, lateNight ? -1 : 0);
  const initialDay = value ? dayIndexFor(value, days) : 0;
  const initialMin = value ? minutesFor(value) : roundedNow();
  const [day, setDay] = useState(initialDay);
  const [minute, setMinute] = useState(initialMin);

  const picked = new Date(days[day]);
  // Times after midnight belong to the same night (Fri 1 AM = Sat 1 AM).
  picked.setHours(0, minute, 0, 0);
  const count = countAt(picked);
  const times = useRef<ComponentRef<typeof ScrollView>>(null);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <View style={styles.top}>
          <Text style={styles.title}>When are you going?</Text>
          <Pressable
            hitSlop={12}
            accessibilityRole="button"
            onPress={() => {
              onChange(null);
              onClose();
            }}
          >
            <Text style={styles.now}>Use now</Text>
          </Pressable>
        </View>

        <View style={styles.days}>
          {days.map((d, i) => (
            <Pressable
              key={i}
              onPress={() => setDay(i)}
              style={[styles.day, day === i && styles.picked]}
              accessibilityRole="button"
              accessibilityState={{ selected: day === i }}
              accessibilityLabel={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            >
              <Text style={[styles.dayName, day === i && styles.pickedText]} maxFontSizeMultiplier={1.2}>
                {i === 0 ? (lateNight ? 'Tonight' : 'Today') : d.toLocaleDateString('en-US', { weekday: 'short' })}
              </Text>
              <Text style={[styles.dayNumber, day === i && styles.pickedText]} maxFontSizeMultiplier={1.2}>
                {d.getDate()}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView
          ref={times}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.timeRow}
          contentContainerStyle={styles.times}
          // Start with the picked time in view.
          onLayout={() =>
            times.current?.scrollTo({ x: Math.max(0, (TIMES.indexOf(minute) - 1.5) * TIME_STEP), animated: false })
          }
        >
          {TIMES.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMinute(m)}
              style={[styles.time, minute === m && styles.picked]}
              accessibilityRole="button"
              accessibilityState={{ selected: minute === m }}
            >
              <Text style={[styles.timeText, minute === m && styles.pickedText]} maxFontSizeMultiplier={1.2}>
                {labelFor(m)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Button
          label={count === 0 ? 'Nothing on then' : `Show ${count} ${count === 1 ? 'bar' : 'bars'}`}
          disabled={count === 0}
          onPress={() => {
            onChange(picked);
            onClose();
          }}
        />
      </View>
    </Modal>
  );
}

function nextDays(n: number, from: number) {
  const out: Date[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + from + i);
    out.push(d);
  }
  return out;
}

function labelFor(m: number) {
  const d = new Date(2000, 0, 1, 0, m);
  return formatTime(d);
}

function roundedNow() {
  const now = new Date();
  let m = now.getHours() * 60 + now.getMinutes();
  if (m < 4 * 60) m += 24 * 60; // after midnight counts as last night
  m = Math.ceil(m / 30) * 30;
  return Math.min(Math.max(m, TIMES[0]), TIMES[TIMES.length - 1]);
}

function minutesFor(d: Date) {
  let m = d.getHours() * 60 + d.getMinutes();
  if (m < 4 * 60) m += 24 * 60;
  return m;
}

function dayIndexFor(d: Date, days: Date[]) {
  const night = new Date(d);
  if (d.getHours() < 4) night.setDate(night.getDate() - 1);
  const i = days.findIndex((x) => x.toDateString() === night.toDateString());
  return i < 0 ? 0 : i;
}

const TIME_W = 84;
const TIME_STEP = TIME_W + 8;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,32,43,0.4)' },
  sheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: F.bold, fontSize: 28, color: C.ink },
  now: { fontSize: 16, fontWeight: '600', color: C.blue },
  days: { flexDirection: 'row', gap: 4, marginTop: 14 },
  day: { flex: 1, alignItems: 'center', borderRadius: 10, paddingVertical: 8 },
  dayName: { fontSize: 13, color: C.muted },
  dayNumber: { fontFamily: F.semi, fontSize: 24, lineHeight: 28, color: C.ink },
  picked: { backgroundColor: C.blue },
  pickedText: { color: C.white },
  timeRow: { marginHorizontal: -16, marginTop: 12, marginBottom: 20, flexGrow: 0 },
  times: { gap: 8, paddingHorizontal: 16 },
  time: {
    width: TIME_W,
    height: 44,
    borderRadius: 10,
    backgroundColor: C.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: { fontSize: 15, fontWeight: '600', color: C.ink },
});

// "When are you going?" sheet: pick a day and a time, or go back to Now.
// Only spots with a deal running at that moment stay on the map.

import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatTime } from '../lib/deals';

type Props = {
  visible: boolean;
  value: Date | null;
  onChange: (d: Date | null) => void;
  onClose: () => void;
};

// 11 AM to 2 AM, every 30 minutes. Minutes after midnight.
const TIMES: number[] = [];
for (let m = 11 * 60; m <= 26 * 60; m += 30) TIMES.push(m);

export function TimePicker({ visible, value, onChange, onClose }: Props) {
  const days = nextDays(7);
  const initialDay = value ? dayIndexFor(value, days) : 0;
  const initialMin = value ? minutesFor(value) : roundedNow();
  const [day, setDay] = useState(initialDay);
  const [minute, setMinute] = useState(initialMin);

  const apply = (d = day, m = minute) => {
    const date = new Date(days[d]);
    // Times after midnight belong to the same night (Fri 1 AM = Sat 1 AM).
    date.setHours(0, m, 0, 0);
    onChange(date);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>When are you going?</Text>

        <Text style={styles.label}>Day</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {days.map((d, i) => (
            <Pill
              key={i}
              label={i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long' })}
              active={day === i}
              onPress={() => setDay(i)}
            />
          ))}
        </ScrollView>

        <Text style={styles.label}>Time</Text>
        <View style={styles.grid}>
          {TIMES.map((m) => (
            <Pill key={m} label={labelFor(m)} active={minute === m} onPress={() => setMinute(m)} small />
          ))}
        </View>

        <View style={styles.buttons}>
          <Pressable
            style={[styles.button, styles.secondary]}
            onPress={() => {
              onChange(null);
              onClose();
            }}
          >
            <Text style={styles.secondaryText}>Use now</Text>
          </Pressable>
          <Pressable
            style={[styles.button, styles.primary]}
            onPress={() => {
              apply();
              onClose();
            }}
          >
            <Text style={styles.primaryText}>Show deals</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Pill({ label, active, onPress, small }: { label: string; active: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.pill, small && styles.pillSmall, active && styles.pillActive]}>
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function nextDays(n: number) {
  const out: Date[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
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

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  sheet: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    paddingBottom: 34,
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#DADCE0', marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#202124' },
  label: { fontSize: 13, color: '#5F6368', marginTop: 16, marginBottom: 8, fontWeight: '600' },
  row: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    borderWidth: 1,
    borderColor: '#DADCE0',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillSmall: { paddingHorizontal: 10, paddingVertical: 6 },
  pillActive: { backgroundColor: '#1A73E8', borderColor: '#1A73E8' },
  pillText: { fontSize: 14, color: '#3C4043' },
  pillTextActive: { color: 'white', fontWeight: '700' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20 },
  button: { flex: 1, borderRadius: 24, paddingVertical: 12, alignItems: 'center' },
  primary: { backgroundColor: '#1A73E8' },
  primaryText: { color: 'white', fontWeight: '700', fontSize: 16 },
  secondary: { borderWidth: 1, borderColor: '#DADCE0' },
  secondaryText: { color: '#1A73E8', fontWeight: '700', fontSize: 16 },
});

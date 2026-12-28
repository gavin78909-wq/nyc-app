// The top of the Discover sheet: how many bars are on, and a night you can
// slide through. Each line is half an hour, as tall as the number of bars on.

import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime } from '../lib/deals';
import { TIMES, dayFor, slotFor, timeOnDay } from '../lib/times';
import { C, F } from '../theme';
import { Icon } from './Icon';

/** How tall this is, for the sheet and the tour. */
export const TIME_SLIDER_H = 154;
const CHART_H = 44;

type Props = {
  at: Date;
  /** null = now */
  when: Date | null;
  /** Bars on at `at`. */
  count: number;
  /** Bars on at any time. Give it a new identity when the filters change. */
  countAt: (d: Date) => number;
  onPick: (d: Date | null) => void;
  /** To pick another day. */
  onPressWhen: () => void;
};

export function TimeSlider({ at, when, count, countAt, onPick, onPressWhen }: Props) {
  const dayKey = dayFor(at).getTime();
  const day = useMemo(() => new Date(dayKey), [dayKey]);

  // Counting a whole night takes a moment, so it waits until the page is drawn.
  const [counts, setCounts] = useState<number[]>();
  useEffect(() => {
    const t = setTimeout(() => setCounts(TIMES.map((m) => countAt(timeOnDay(day, m)))), 60);
    return () => clearTimeout(t);
  }, [day, countAt]);
  const most = Math.max(1, ...(counts ?? []));

  // The line under your finger moves at once. The map catches up.
  const [held, setHeld] = useState<number>();
  const slot = held ?? slotFor(at);
  const shown = held === undefined ? at : timeOnDay(day, TIMES[held]);
  const shownCount = held === undefined ? count : (counts?.[held] ?? count);

  const width = useRef(1);
  const latest = useRef({ day, onPick, startX: 0, held: undefined as number | undefined });
  latest.current.day = day;
  latest.current.onPick = onPick;
  const pan = useMemo(() => {
    const move = (x: number) => {
      const i = Math.min(TIMES.length - 1, Math.max(0, Math.floor((x / width.current) * TIMES.length)));
      if (latest.current.held === i) return;
      latest.current.held = i;
      setHeld(i);
      latest.current.onPick(timeOnDay(latest.current.day, TIMES[i]));
    };
    const end = () => {
      latest.current.held = undefined;
      setHeld(undefined);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        latest.current.startX = e.nativeEvent.locationX;
      },
      onPanResponderMove: (_, g) => Math.abs(g.dx) > 3 && move(latest.current.startX + g.dx),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) <= 3 && Math.abs(g.dy) <= 6) move(latest.current.startX);
        end();
      },
      onPanResponderTerminate: end,
      // Pulling up or down still moves the sheet, until you've started sliding.
      onPanResponderTerminationRequest: () => latest.current.held === undefined,
    });
  }, []);

  const step = (by: number) => {
    const i = Math.min(TIMES.length - 1, Math.max(0, (slot ?? 0) + by));
    onPick(timeOnDay(day, TIMES[i]));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <View accessible accessibilityRole="header">
          <Text style={styles.count} maxFontSizeMultiplier={1.1}>
            {shownCount}
          </Text>
          <Text style={styles.words} maxFontSizeMultiplier={1.1}>
            {shownCount === 1 ? 'bar' : 'bars'} {when || held !== undefined ? 'on then' : 'on now'}
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        {when && (
          <Pressable style={styles.now} onPress={() => onPick(null)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.nowText} maxFontSizeMultiplier={1.1}>
              Use now
            </Text>
          </Pressable>
        )}
        <Pressable
          onPress={onPressWhen}
          hitSlop={8}
          style={({ pressed }) => [{ alignItems: 'flex-end' }, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`${formatTime(shown)}, ${dayWords(day)}. Pick a day and time`}
        >
          <Text style={styles.time} maxFontSizeMultiplier={1.1}>
            {formatTime(shown)}
          </Text>
          <View style={styles.dayLine}>
            <Text style={styles.day} maxFontSizeMultiplier={1.1}>
              {dayWords(day)}
            </Text>
            <Icon name="calendar" size={16} color={C.link} />
          </View>
        </Pressable>
      </View>

      <View
        style={styles.chart}
        onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Time"
        accessibilityValue={{ text: `${formatTime(shown)}, ${shownCount} bars` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        {...pan.panHandlers}
      >
        {TIMES.map((m, i) => (
          // The lines don't take touches, so where you touch is measured from the chart.
          <View key={m} style={styles.slot} pointerEvents="none">
            <View style={[styles.line, { height: 4 + ((counts?.[i] ?? 0) / most) * (CHART_H - 4) }, i === slot && styles.lineOn]} />
          </View>
        ))}
      </View>
      <View style={styles.hours} pointerEvents="none">
        {TIMES.map((m, i) =>
          i % 8 ? null : (
            <Text key={m} style={[styles.hour, { left: `${(i / TIMES.length) * 100}%` }]} maxFontSizeMultiplier={1}>
              {formatTime(timeOnDay(day, m))}
            </Text>
          ),
        )}
      </View>
    </View>
  );
}

function dayWords(day: Date) {
  return day.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  wrap: { height: TIME_SLIDER_H, paddingHorizontal: 18 },
  top: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  count: { fontFamily: F.bold, fontSize: 50, lineHeight: 50, color: C.ink },
  words: { fontSize: 15, lineHeight: 19, fontWeight: '600', color: C.ink },
  now: { height: 30, borderRadius: 15, paddingHorizontal: 12, backgroundColor: C.blueSoft, justifyContent: 'center', marginBottom: 2 },
  nowText: { fontSize: 14, fontWeight: '600', color: C.link },
  time: { fontFamily: F.bold, fontSize: 32, lineHeight: 36, color: C.ink },
  dayLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  day: { fontSize: 15, lineHeight: 19, color: C.muted },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: CHART_H + 8, marginTop: 8 },
  slot: { flex: 1, height: CHART_H, justifyContent: 'flex-end', paddingHorizontal: 1.5 },
  line: { borderRadius: 2, backgroundColor: '#2A6791' },
  lineOn: { backgroundColor: C.white },
  hours: { height: 18, marginTop: 4 },
  hour: { position: 'absolute', fontSize: 12, color: C.muted },
});

// Your map: the neighborhoods you've filled in by checking in at bars.

import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { CheckIn } from '../lib/checkins';
import { LEVEL_FILL, LEVEL_LABEL, LEVEL_STROKE, Level, levelFor, toNextLevel } from '../lib/levels';
import type { Neighborhood } from '../lib/neighborhoods';
import { C, F } from '../theme';
import type { SheetScroll } from './BottomSheet';
import { CloseButton } from './PlaceDetails';

export function MyMapHeader({ onClose }: { onClose: () => void }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        My map
      </Text>
      <CloseButton onPress={onClose} />
    </View>
  );
}

type Props = {
  neighborhoods: Neighborhood[];
  checkIns: CheckIn[];
  /** The city's neighborhood shapes didn't download. */
  failed: boolean;
  onPick: (n: Neighborhood) => void;
  scroll: SheetScroll;
};

export function MyMap({ neighborhoods, checkIns, failed, onPick, scroll }: Props) {
  const visited = neighborhoods
    .map((n) => ({ n, visits: checkIns.filter((c) => c.neighborhoodCode === n.code) }))
    .filter((v) => v.visits.length > 0)
    .sort((a, b) => b.visits.length - a.visits.length || a.n.name.localeCompare(b.n.name));
  const bars = new Set(checkIns.map((c) => c.spotId)).size;
  const spent = checkIns.reduce((s, c) => s + c.pricePaid, 0);

  return (
    <FlatList
      data={visited}
      keyExtractor={(v) => v.n.code}
      scrollEnabled={scroll.scrollEnabled}
      onScrollEndDrag={(e) => scroll.onDragEnd(e.nativeEvent.contentOffset.y)}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      ListHeaderComponent={
        <>
          <View style={styles.stats}>
            <Stat value={String(visited.length)} label={neighborhoods.length ? `of ${neighborhoods.length} areas` : 'areas'} />
            <Stat value={String(bars)} label={bars === 1 ? 'bar' : 'bars'} />
            <Stat value={`$${Math.round(spent)}`} label="at listed prices" />
          </View>
          <View style={styles.key}>
            {(['spark', 'regular', 'local'] as Level[]).map((l) => (
              <View key={l} style={styles.keyItem}>
                <Swatch level={l} />
                <Text style={styles.keyText}>
                  {LEVEL_LABEL[l]}, {KEY_TEXT[l]}
                </Text>
              </View>
            ))}
          </View>
          {failed && <Text style={styles.empty}>The neighborhood map didn't load. Check your connection and reopen.</Text>}
        </>
      }
      ListEmptyComponent={
        failed ? undefined : (
          <Text style={styles.empty}>
            Pick a bar, go there and tap Check in. Its neighborhood fills in on the map.
          </Text>
        )
      }
      renderItem={({ item: { n, visits } }) => {
        const level = levelFor(visits);
        return (
          <Pressable style={styles.row} onPress={() => onPick(n)} accessibilityRole="button">
            <Swatch level={level} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{n.name}</Text>
              <Text style={styles.sub}>{toNextLevel(visits) ?? 'Top level'}</Text>
            </View>
            <Text style={styles.level}>{LEVEL_LABEL[level]}</Text>
          </Pressable>
        );
      }}
    />
  );
}

const KEY_TEXT: Record<Level, string> = { unvisited: '', spark: '1 bar', regular: '3 bars', local: '6 visits' };

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }} accessible>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const Swatch = ({ level }: { level: Level }) => (
  <View style={[styles.swatch, { backgroundColor: LEVEL_FILL[level], borderColor: LEVEL_STROKE[level] }]} />
);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 6 },
  title: { fontFamily: F.bold, fontSize: 30, lineHeight: 34, color: C.ink },
  stats: { flexDirection: 'row', gap: 12 },
  statValue: { fontFamily: F.bold, fontSize: 40, lineHeight: 44, color: C.blue },
  statLabel: { fontSize: 13, color: C.muted },
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14, marginBottom: 8 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyText: { fontSize: 13, color: C.text },
  swatch: { width: 14, height: 14, borderRadius: 4, borderWidth: 1.5 },
  empty: { fontSize: 15, lineHeight: 21, color: C.text, marginTop: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  name: { fontSize: 16, fontWeight: '600', color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginTop: 1 },
  level: { fontSize: 14, fontWeight: '600', color: C.text },
});

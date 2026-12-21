// The list in the bottom sheet: what's on (best and closest first), then
// what starts next. Pull down to check for new deal data.

import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, DealItem, Place } from '../data/deals';
import { ActiveDeal, formatDuration, formatPrice, formatTime } from '../lib/deals';
import { needsCheck } from '../lib/feedCore';
import { C } from '../theme';
import type { SheetScroll } from './BottomSheet';
import { PriceTag } from './PriceTag';

type Travel = { transitMin?: number; walkMin?: number };
export type Row = ActiveDeal & Travel;
export type LaterRow = { place: Place; best: DealItem; startsAt: Date } & Travel;

type Item = { kind: 'on'; row: Row } | { kind: 'title'; text: string } | { kind: 'later'; row: LaterRow };

type Props = {
  rows: Row[];
  later: LaterRow[];
  onSelect: (p: Place) => void;
  /** Shown when there is nothing at all to list. */
  empty: string;
  at: Date;
  now: Date;
  /** "Prices updated 3h ago" */
  updatedLine: string;
  refreshing: boolean;
  /** Leave out when there's no live feed (pull-to-refresh is hidden). */
  onRefresh?: () => void;
  scroll: SheetScroll;
};

export function DealList({ rows, later, onSelect, empty, at, now, updatedLine, refreshing, onRefresh, scroll }: Props) {
  const items: Item[] = [
    ...rows.map((row): Item => ({ kind: 'on', row })),
    ...(later.length ? [{ kind: 'title', text: 'Starting next' } as Item] : []),
    ...later.map((row): Item => ({ kind: 'later', row })),
  ];
  return (
    <FlatList
      data={items}
      keyExtractor={(i) => (i.kind === 'title' ? i.text : i.row.place.id)}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEnabled={scroll.scrollEnabled}
      onScrollEndDrag={(e) => !onRefresh && scroll.onDragEnd(e.nativeEvent.contentOffset.y)}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.muted} /> : undefined
      }
      ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
      ListFooterComponent={<Text style={styles.updated}>{updatedLine}</Text>}
      renderItem={({ item }) => {
        if (item.kind === 'title') return <Text style={styles.section}>{item.text}</Text>;
        const { place, best } = item.row;
        const time = item.kind === 'on' ? `Until ${formatTime(item.row.endsAt)}` : startWords(item.row.startsAt, at);
        const soon = item.kind === 'on' && item.row.endsAt.getTime() - at.getTime() <= 30 * 60000;
        return (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.fill }]}
            onPress={() => onSelect(place)}
            accessibilityRole="button"
          >
            <PriceTag
              price={formatPrice(best)}
              tone={item.kind === 'later' ? 'off' : item.row.tier === 'steal' ? 'super' : 'on'}
            />
            <View style={styles.middle}>
              <View style={styles.line}>
                <Text style={styles.name} numberOfLines={1}>
                  {place.name}
                </Text>
                <Text style={styles.travel}>{travelWords(item.row)}</Text>
              </View>
              <Text style={styles.deal} numberOfLines={1}>
                {best.label}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                <Text style={soon && styles.soon}>{soon ? `Ends ${formatTime((item.row as Row).endsAt)}` : time}</Text>
                {` · ${AREA_LABEL[place.area]}`}
                {needsCheck(place, now) && ' · Price may be old'}
              </Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

function travelWords(t: Travel) {
  if (t.walkMin !== undefined && t.walkMin <= 15) return `${formatDuration(t.walkMin)} walk`;
  if (t.transitMin !== undefined) return `${formatDuration(t.transitMin)} transit`;
  return '';
}

/** "From 4 PM", "From 4 PM tomorrow", "From 4 PM Thu". */
export function startWords(start: Date, at: Date) {
  const day = new Date(at);
  if (start.toDateString() === day.toDateString()) return `From ${formatTime(start)}`;
  day.setDate(day.getDate() + 1);
  if (start.toDateString() === day.toDateString()) return `From ${formatTime(start)} tomorrow`;
  return `From ${formatTime(start)} ${start.toLocaleDateString('en-US', { weekday: 'short' })}`;
}

const styles = StyleSheet.create({
  empty: { paddingHorizontal: 16, paddingVertical: 20, color: C.muted, fontSize: 15 },
  section: { fontSize: 15, fontWeight: '700', color: C.ink, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 12 },
  middle: {
    flex: 1,
    paddingVertical: 11,
    paddingRight: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  name: { flex: 1, fontSize: 16, fontWeight: '600', color: C.ink },
  travel: { fontSize: 13, color: C.muted },
  deal: { fontSize: 15, color: C.text, marginTop: 1 },
  meta: { fontSize: 13, color: C.muted, marginTop: 2 },
  soon: { color: C.warnText, fontWeight: '600' },
  updated: { fontSize: 13, color: C.muted, padding: 16 },
});

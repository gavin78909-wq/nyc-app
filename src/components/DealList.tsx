// The list of deals in the bottom sheet, best and closest first.
// Pull down to check for new deal data.

import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL } from '../data/deals';
import {
  ActiveDeal,
  TIER_COLOR,
  TIER_LABEL,
  TRAVEL_ICON,
  CATEGORY_EMOJI,
  categoryOf,
  formatDuration,
  formatPrice,
  untilText,
} from '../lib/deals';
import { needsCheck } from '../lib/feedCore';

export type Row = ActiveDeal & { transitMin?: number; walkMin?: number };

type Props = {
  rows: Row[];
  onSelect: (r: Row) => void;
  empty: string;
  now: Date;
  /** "Deals updated 3h ago" */
  updatedLine: string;
  refreshing: boolean;
  /** Leave out when there's no live feed (pull-to-refresh is hidden). */
  onRefresh?: () => void;
};

export function DealList({ rows, onSelect, empty, now, updatedLine, refreshing, onRefresh }: Props) {
  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.place.id}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5F6368" /> : undefined
      }
      ListHeaderComponent={<Text style={styles.updated}>{updatedLine}</Text>}
      ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
      ItemSeparatorComponent={() => <View style={styles.sep} />}
      renderItem={({ item: r }) => {
        const travel =
          r.walkMin !== undefined && r.walkMin <= 15
            ? `${TRAVEL_ICON.walk} ${formatDuration(r.walkMin)}`
            : r.transitMin !== undefined
              ? `${TRAVEL_ICON.transit} ${formatDuration(r.transitMin)}`
              : '';
        const cat = categoryOf(r.place);
        return (
          <Pressable style={styles.row} onPress={() => onSelect(r)}>
            <View style={[styles.price, { backgroundColor: TIER_COLOR[r.tier] }]}>
              <Text style={styles.priceText}>{formatPrice(r.best) || '%'}</Text>
            </View>
            <View style={styles.middle}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {r.place.name}
                </Text>
                {needsCheck(r.place, now) && <Text style={styles.checkTag}>Needs a check</Text>}
              </View>
              <Text style={styles.deal} numberOfLines={1}>
                {r.best.label}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                <Text style={{ color: TIER_COLOR[r.tier], fontWeight: '700' }}>{TIER_LABEL[r.tier]}</Text>
                {` · ${CATEGORY_EMOJI[cat]} ${untilText(cat, r.endsAt)} · ${AREA_LABEL[r.place.area]}`}
              </Text>
            </View>
            {!!travel && <Text style={styles.travel}>{travel}</Text>}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  empty: { padding: 20, color: '#5F6368', fontSize: 15, textAlign: 'center' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: '#E8EAED', marginLeft: 76 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  price: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  priceText: { color: 'white', fontWeight: '800', fontSize: 15 },
  middle: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '600', color: '#202124', flexShrink: 1 },
  checkTag: {
    fontSize: 11,
    color: '#5F6368',
    backgroundColor: '#F1F3F4',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 6,
    overflow: 'hidden',
  },
  updated: { fontSize: 12, color: '#80868B', paddingHorizontal: 16, paddingTop: 2, paddingBottom: 4 },
  deal: { fontSize: 14, color: '#3C4043', marginTop: 1 },
  meta: { fontSize: 13, color: '#5F6368', marginTop: 2 },
  travel: { fontSize: 13, color: '#3C4043', marginLeft: 8 },
});

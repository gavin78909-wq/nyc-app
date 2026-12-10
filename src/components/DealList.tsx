// The list of deals in the bottom sheet, best and closest first.

import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL } from '../data/deals';
import {
  ActiveDeal,
  TIER_COLOR,
  TIER_LABEL,
  TRAVEL_ICON,
  formatDuration,
  formatPrice,
  formatTime,
} from '../lib/deals';

export type Row = ActiveDeal & { transitMin?: number; walkMin?: number };

export function DealList({ rows, onSelect, empty }: { rows: Row[]; onSelect: (r: Row) => void; empty: string }) {
  if (rows.length === 0) {
    return <Text style={styles.empty}>{empty}</Text>;
  }
  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.place.id}
      keyboardShouldPersistTaps="handled"
      ItemSeparatorComponent={() => <View style={styles.sep} />}
      renderItem={({ item: r }) => {
        const travel =
          r.walkMin !== undefined && r.walkMin <= 15
            ? `${TRAVEL_ICON.walk} ${formatDuration(r.walkMin)}`
            : r.transitMin !== undefined
              ? `${TRAVEL_ICON.transit} ${formatDuration(r.transitMin)}`
              : '';
        return (
          <Pressable style={styles.row} onPress={() => onSelect(r)}>
            <View style={[styles.price, { backgroundColor: TIER_COLOR[r.tier] }]}>
              <Text style={styles.priceText}>{formatPrice(r.best) || '%'}</Text>
            </View>
            <View style={styles.middle}>
              <Text style={styles.name} numberOfLines={1}>
                {r.place.name}
              </Text>
              <Text style={styles.deal} numberOfLines={1}>
                {r.best.label}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                <Text style={{ color: TIER_COLOR[r.tier], fontWeight: '700' }}>{TIER_LABEL[r.tier]}</Text>
                {` · until ${formatTime(r.endsAt)} · ${AREA_LABEL[r.place.area]}`}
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
  name: { fontSize: 16, fontWeight: '600', color: '#202124' },
  deal: { fontSize: 14, color: '#3C4043', marginTop: 1 },
  meta: { fontSize: 13, color: '#5F6368', marginTop: 2 },
  travel: { fontSize: 13, color: '#3C4043', marginLeft: 8 },
});

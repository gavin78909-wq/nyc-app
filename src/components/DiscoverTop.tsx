// Over the map: a search field and the Filters button.

import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, floating } from '../theme';
import { BAR_SHELF_H } from './BarShelf';
import { Icon } from './Icon';
import { TIME_SLIDER_H } from './TimeSlider';

/** What shows of the sheet below when it's down: its handle, the time slider and a row of bars. */
export const DISCOVER_PEEK = 21 + TIME_SLIDER_H + BAR_SHELF_H;
/** How tall this is, for the map and the tour. */
export const DISCOVER_TOP_H = 48;

type Props = {
  query: string;
  onQuery: (q: string) => void;
  /** The field was tapped. */
  onFocus: () => void;
  /** Keyboard's Search key. */
  onSubmit: () => void;
  filters: number;
  onPressFilters: () => void;
};

export function DiscoverTop(p: Props) {
  return (
      <View style={styles.line}>
        <View style={[styles.box, { flex: 1 }]}>
          <Icon name="search" color={C.muted} />
          <TextInput
            value={p.query}
            onChangeText={p.onQuery}
            onFocus={p.onFocus}
            onSubmitEditing={p.onSubmit}
            placeholder="Bar, area or drink"
            placeholderTextColor={C.muted}
            style={styles.input}
            returnKeyType="search"
            autoCorrect={false}
          />
          {!!p.query && (
            <Pressable onPress={() => p.onQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
              <Icon name="close" size={18} color={C.muted} />
            </Pressable>
          )}
        </View>
        <Pressable
          style={({ pressed }) => [styles.box, pressed && { backgroundColor: C.fill }]}
          onPress={p.onPressFilters}
          accessibilityRole="button"
          accessibilityLabel={p.filters ? `Filters, ${p.filters} on` : 'Filters'}
        >
          <Icon name="filters" size={20} color={C.ink} />
          <Text style={styles.text}>Filters</Text>
          {p.filters > 0 && (
            <View style={styles.count}>
              <Text style={styles.countText}>{p.filters}</Text>
            </View>
          )}
        </Pressable>
      </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: 8 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: C.card,
    ...floating,
  },
  text: { fontSize: 16, fontWeight: '600', color: C.ink },
  input: { flex: 1, height: 48, fontSize: 16, color: C.ink, padding: 0 },
  count: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  countText: { color: C.white, fontSize: 12, fontWeight: '700' },
});

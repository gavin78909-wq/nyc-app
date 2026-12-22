// Over the map: which day and time, a search field, and the Filters button.

import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatTime } from '../lib/deals';
import { C, floating } from '../theme';
import { Icon, IconName } from './Icon';

/** How tall this is, for the map and the tour. */
export const DISCOVER_TOP_H = 48 + 8 + 48;

type Props = {
  when: Date | null; // null = now
  now: Date;
  onPressWhen: () => void;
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
  const at = p.when ?? p.now;
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.line}>
        <Box
          label={at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
          name="Pick a day"
          icon="calendar"
          onPress={p.onPressWhen}
          picked={!!p.when}
        />
        <Box
          label={p.when ? formatTime(p.when) : 'Now'}
          name="Pick a time"
          icon="clock"
          onPress={p.onPressWhen}
          picked={!!p.when}
        />
      </View>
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
    </View>
  );
}

function Box({ label, name, icon, onPress, picked }: { label: string; name: string; icon: IconName; onPress: () => void; picked: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.box, styles.spread, pressed && { backgroundColor: C.fill }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${label}`}
    >
      <Text style={[styles.text, picked && { color: C.blue }]}>{label}</Text>
      <Icon name={icon} size={20} color={C.blue} />
    </Pressable>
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
    backgroundColor: C.white,
    ...floating,
  },
  spread: { flex: 1, justifyContent: 'space-between' },
  text: { fontSize: 16, fontWeight: '600', color: C.ink },
  input: { flex: 1, height: 48, fontSize: 16, color: C.ink, padding: 0 },
  count: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  countText: { color: C.white, fontSize: 12, fontWeight: '700' },
});

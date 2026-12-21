// Search field and filter chips across the top of the map.

import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FILTERS, Filter, formatTime } from '../lib/deals';
import { C, floating } from '../theme';
import { Icon, IconName } from './Icon';

type Props = {
  query: string;
  onQuery: (q: string) => void;
  /** The field was tapped. */
  onFocus: () => void;
  /** Keyboard's Search key. */
  onSubmit: () => void;
  when: Date | null; // null = now
  onPressWhen: () => void;
  filter: Filter;
  onFilter: (f: Filter) => void;
  credits?: number;
  onPressAccount: () => void;
  /** False on My map, where filters do nothing. */
  showChips?: boolean;
  showAccount?: boolean; // false hides the account button (v1 ships without accounts)
};

export function TopBar(p: Props) {
  return (
    <View>
      <View style={styles.search}>
        <Icon name="search" color={C.muted} />
        <TextInput
          value={p.query}
          onChangeText={p.onQuery}
          onFocus={p.onFocus}
          onSubmitEditing={p.onSubmit}
          placeholder="Bar, neighborhood or drink"
          placeholderTextColor={C.muted}
          style={styles.input}
          returnKeyType="search"
          autoCorrect={false}
        />
        {!!p.query && (
          <Pressable onPress={() => p.onQuery('')} hitSlop={10} style={styles.clear} accessibilityLabel="Clear search">
            <Icon name="close" size={18} color={C.muted} />
          </Pressable>
        )}
        {p.showAccount !== false && (
          <Pressable
            onPress={p.onPressAccount}
            style={styles.account}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Account${p.credits !== undefined ? `, ${p.credits} credits` : ''}`}
          >
            <Icon name="user" size={19} color={C.blue} />
            {p.credits !== undefined && <Text style={styles.credits}>{p.credits}</Text>}
          </Pressable>
        )}
      </View>

      {p.showChips !== false && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipRow}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label={p.when ? `${dayWord(p.when)} ${formatTime(p.when)}` : 'Now'}
            icon="clock"
            menu
            active={!!p.when}
            onPress={p.onPressWhen}
          />
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              swatch={f.key === 'super' ? C.orange : undefined}
              active={p.filter === f.key}
              onPress={() => p.onFilter(p.filter === f.key ? 'best' : f.key)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function dayWord(d: Date) {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

type ChipProps = {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Opens something (shows a small arrow). */
  menu?: boolean;
  /** Color key for the map pins this chip keeps. */
  swatch?: string;
};

function Chip({ label, active, onPress, icon, menu, swatch }: ChipProps) {
  const color = active ? C.white : C.ink;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 5, bottom: 5 }}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
    >
      {icon && <Icon name={icon} size={16} color={color} />}
      {swatch && <View style={[styles.swatch, { backgroundColor: swatch }]} />}
      <Text style={[styles.chipText, { color }]}>{label}</Text>
      {menu && <Icon name="down" size={14} color={color} weight={2.5} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.white,
    borderRadius: 12,
    height: 48,
    paddingLeft: 14,
    paddingRight: 8,
    ...floating,
  },
  input: { flex: 1, height: 48, fontSize: 16, color: C.ink, padding: 0 },
  clear: { padding: 6 },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: C.blueSoft,
  },
  credits: { color: C.blue, fontSize: 14, fontWeight: '700' },
  // Full bleed, so chips slide under the screen edge instead of being cut off.
  chipRow: { marginHorizontal: -12 },
  chips: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.white,
    borderRadius: 10,
    paddingHorizontal: 9,
    height: 36,
    ...floating,
    shadowOpacity: 0.12,
    shadowRadius: 5,
  },
  chipActive: { backgroundColor: C.ink },
  chipText: { fontSize: 14, fontWeight: '600' },
  swatch: { width: 9, height: 9, borderRadius: 5 },
});

// Search bar + filter chips across the top, Google Maps style.

import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FILTERS, Filter, formatTime } from '../lib/deals';

type Props = {
  query: string;
  onQuery: (q: string) => void;
  when: Date | null; // null = now
  onPressWhen: () => void;
  filter: Filter;
  onFilter: (f: Filter) => void;
  credits?: number;
  signedIn: boolean;
  onPressAccount: () => void;
  showAccount?: boolean; // false hides the account button (v1 ships without accounts)
};

export function TopBar(p: Props) {
  return (
    <View>
      <View style={styles.search}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          value={p.query}
          onChangeText={p.onQuery}
          placeholder="Search bars, areas, drinks (margarita…)"
          placeholderTextColor="#70757A"
          style={styles.input}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {p.showAccount !== false && (
        <Pressable onPress={p.onPressAccount} style={styles.avatar} hitSlop={8}>
          <Text style={styles.avatarText}>{p.signedIn ? '🙂' : '👤'}</Text>
          {p.credits !== undefined && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{p.credits}</Text>
            </View>
          )}
        </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label={p.when ? `🕖 ${dayWord(p.when)} ${formatTime(p.when)} ▾` : '🕖 Now ▾'}
          active={!!p.when}
          onPress={p.onPressWhen}
        />
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            active={p.filter === f.key && f.key !== 'best'}
            onPress={() => p.onFilter(p.filter === f.key ? 'best' : f.key)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function dayWord(d: Date) {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === tomorrow.toDateString()) return 'Tmrw';
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.18,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 4,
};

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 28,
    height: 50,
    paddingLeft: 16,
    paddingRight: 6,
    ...shadow,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  input: { flex: 1, fontSize: 16, color: '#202124' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E8F0FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20 },
  badge: {
    position: 'absolute',
    right: -4,
    top: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: '#0B8043',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  badgeText: { color: 'white', fontSize: 10, fontWeight: '800' },
  chips: { paddingVertical: 10, gap: 8, paddingRight: 12 },
  chip: {
    backgroundColor: 'white',
    borderRadius: 18,
    paddingHorizontal: 14,
    height: 34,
    justifyContent: 'center',
    ...shadow,
    shadowOpacity: 0.12,
  },
  chipActive: { backgroundColor: '#E8F0FE' },
  chipText: { fontSize: 14, color: '#3C4043', fontWeight: '500' },
  chipTextActive: { color: '#1967D2', fontWeight: '700' },
});

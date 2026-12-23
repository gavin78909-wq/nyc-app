// The Filters sheet: which drinks, Super deals only, and the order of the list.

import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Filters, NO_FILTERS } from '../lib/deals';
import { C, F } from '../theme';
import { Button } from './Button';

type Props = {
  value: Filters;
  onChange: (f: Filters) => void;
  onClose: () => void;
  /** How many bars would show. */
  count: (f: Filters) => number;
};

const DRINKS = [
  { key: 'best', label: 'Any' },
  { key: 'beer', label: 'Beer' },
  { key: 'cocktails', label: 'Cocktails' },
] as const;

const SORTS = [
  { key: 'best', label: 'Best deal' },
  { key: 'near', label: 'Closest' },
  { key: 'ending', label: 'Ends first' },
] as const;

export function FilterSheet({ value, onChange, onClose, count }: Props) {
  const [f, setF] = useState(value);
  const n = count(f);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <View style={styles.top}>
          <Text style={styles.title}>Filters</Text>
          <Pressable hitSlop={12} accessibilityRole="button" onPress={() => setF(NO_FILTERS)}>
            <Text style={styles.reset}>Reset</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Drink</Text>
        <Choice options={DRINKS} value={f.drink} onChange={(drink) => setF({ ...f, drink })} />

        <View style={styles.toggle}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleText}>Super deals only</Text>
            <Text style={styles.toggleSub}>Beer under $5, cocktails under $8</Text>
          </View>
          <Switch
            value={f.superOnly}
            onValueChange={(superOnly) => setF({ ...f, superOnly })}
            trackColor={{ true: C.orange, false: undefined }}
            accessibilityLabel="Super deals only"
          />
        </View>

        <Text style={styles.label}>Sort the list by</Text>
        <Choice options={SORTS} value={f.sort} onChange={(sort) => setF({ ...f, sort })} />

        <Button
          label={n === 0 ? 'No bars match' : `Show ${n} ${n === 1 ? 'bar' : 'bars'}`}
          onPress={() => {
            onChange(f);
            onClose();
          }}
          disabled={n === 0}
          style={{ marginTop: 24 }}
        />
      </View>
    </Modal>
  );
}

type ChoiceProps<T extends string> = { options: readonly { key: T; label: string }[]; value: T; onChange: (k: T) => void };

function Choice<T extends string>({ options, value, onChange }: ChoiceProps<T>) {
  return (
    <View style={styles.choices}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            style={[styles.choice, on && { backgroundColor: C.blue }]}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.choiceText, on && { color: C.white }]} maxFontSizeMultiplier={1.2}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,32,43,0.4)' },
  sheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 40,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: F.bold, fontSize: 30, lineHeight: 36, color: C.ink },
  reset: { fontSize: 16, fontWeight: '600', color: C.blue },
  label: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 18, marginBottom: 8 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: { flex: 1, height: 46, borderRadius: 12, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 15, fontWeight: '600', color: C.ink },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  toggleText: { fontSize: 16, fontWeight: '600', color: C.ink },
  toggleSub: { fontSize: 14, color: C.muted, marginTop: 1 },
});

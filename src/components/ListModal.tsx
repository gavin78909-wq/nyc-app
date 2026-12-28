// A full-height page with a search field and a list, for picking one thing.

import { ReactElement, useState } from 'react';
import { FlatList, Modal, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { Icon } from './Icon';
import { RoundButton } from './ui';

type Props<T> = {
  title: string;
  sub?: string;
  placeholder: string;
  /** What to list for what's typed. */
  find: (query: string) => T[];
  keyOf: (item: T) => string;
  render: (item: T) => ReactElement;
  /** Said when nothing matches. */
  none: (query: string) => string;
  onClose: () => void;
};

export function ListModal<T>({ title, sub, placeholder, find, keyOf, render, none, onClose }: Props<T>) {
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {/* iPhone shows this as a card below the status bar, so it needs no room for it. */}
      <View style={[styles.page, { paddingTop: Platform.OS === 'ios' ? 18 : insets.top + 12 }]}>
        <View style={styles.top}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <RoundButton icon="close" name="Close" onPress={onClose} />
        </View>
        {!!sub && <Text style={styles.sub}>{sub}</Text>}
        <View style={styles.box}>
          <Icon name="search" color={C.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor={C.muted}
            style={styles.input}
            returnKeyType="search"
            autoCorrect={false}
          />
        </View>
        <FlatList
          data={find(query)}
          keyExtractor={keyOf}
          renderItem={({ item }) => render(item)}
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={10}
          ListEmptyComponent={<Text style={styles.none}>{none(query)}</Text>}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: F.bold, fontSize: 30, lineHeight: 36, color: C.ink },
  sub: { fontSize: 15, lineHeight: 20, color: C.muted, marginTop: 2 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: C.card,
    marginTop: 14,
    marginBottom: 6,
  },
  input: { flex: 1, height: 48, fontSize: 16, color: C.ink, padding: 0 },
  none: { fontSize: 16, lineHeight: 22, color: C.text, paddingVertical: 20 },
});

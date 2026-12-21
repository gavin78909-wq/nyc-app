// First-launch check that the person is old enough to drink in New York (21).
// The answer is saved on the phone, so it is asked only once.

import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'age-ok-v1';

export function AgeGate() {
  const [state, setState] = useState<'loading' | 'ask' | 'under' | 'ok'>('loading');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setState(v === 'yes' ? 'ok' : 'ask'))
      .catch(() => setState('ask'));
  }, []);

  if (state === 'ok' || state === 'loading') return null;

  const confirm = () => {
    setState('ok');
    AsyncStorage.setItem(KEY, 'yes').catch(() => {});
  };

  return (
    <Modal visible animationType="fade" transparent={false}>
      <View style={styles.wrap}>
        <Text style={styles.emoji}>🍻</Text>
        {state === 'ask' ? (
          <>
            <Text style={styles.title}>Are you 21 or older?</Text>
            <Text style={styles.body}>This app lists bar and drink deals, so it's for people of legal drinking age.</Text>
            <Pressable style={styles.primary} onPress={confirm}>
              <Text style={styles.primaryText}>Yes, I'm 21+</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={() => setState('under')}>
              <Text style={styles.secondaryText}>No</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.title}>Come back when you're 21</Text>
            <Text style={styles.body}>Sorry, this app is only for people of legal drinking age.</Text>
          </>
        )}
        <Text style={styles.small}>Please drink responsibly.</Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#006BB6', alignItems: 'center', justifyContent: 'center', padding: 32 },
  emoji: { fontSize: 56, marginBottom: 16 },
  title: { fontSize: 26, fontWeight: '700', color: '#fff', textAlign: 'center' },
  body: { fontSize: 16, color: '#D6DEEA', textAlign: 'center', marginTop: 12, lineHeight: 22 },
  primary: { marginTop: 32, backgroundColor: '#FF8200', borderRadius: 26, paddingVertical: 14, alignSelf: 'stretch', alignItems: 'center' },
  primaryText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  secondary: { marginTop: 12, paddingVertical: 12, alignSelf: 'stretch', alignItems: 'center' },
  secondaryText: { fontSize: 16, color: '#D6DEEA' },
  small: { position: 'absolute', bottom: 48, fontSize: 13, color: '#D6DEEA' },
});

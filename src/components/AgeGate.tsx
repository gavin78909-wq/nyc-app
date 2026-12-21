// First-launch check that the person is old enough to drink in New York (21).
// The answer is saved on the phone, so it is asked only once.

import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';
import { MAX_BEER, MAX_COCKTAIL } from '../lib/deals';
import { Pint } from './Pint';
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
        <View style={styles.middle}>
          <Pint size={168} />
          <Text style={styles.brand}>Five Dollar Pint</Text>
          <Text style={styles.tag}>
            Beer for ${MAX_BEER} or less and cocktails for ${MAX_COCKTAIL} or less, across New York.
          </Text>
        </View>
        {state === 'ask' ? (
          <>
            <Text style={styles.title}>Are you 21 or older?</Text>
            <Pressable accessibilityRole="button" style={styles.primary} onPress={confirm}>
              <Text style={styles.primaryText}>Yes, I'm 21 or older</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => setState('under')}>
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
  wrap: { flex: 1, backgroundColor: C.blue, paddingHorizontal: 24, paddingBottom: 48 },
  middle: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  brand: { fontFamily: F.bold, fontSize: 48, lineHeight: 52, color: C.white, marginTop: 8 },
  tag: { fontSize: 17, lineHeight: 24, color: C.white, textAlign: 'center', marginTop: 8, maxWidth: 290 },
  title: { fontSize: 20, fontWeight: '700', color: C.white, textAlign: 'center' },
  body: { fontSize: 16, lineHeight: 22, color: C.white, textAlign: 'center', marginTop: 8 },
  primary: {
    marginTop: 16,
    backgroundColor: C.orange,
    borderRadius: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 17, fontWeight: '700', color: C.ink },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 17, fontWeight: '600', color: C.white },
  small: { fontSize: 13, color: C.white, textAlign: 'center', marginTop: 12 },
});

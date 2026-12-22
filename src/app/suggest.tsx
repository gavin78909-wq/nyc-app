// Suggest a bar that should be on the map. Every deal needs a source, so a
// link is required.

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { RoundButton } from '../components/ui';
import { useApp } from '../lib/AppState';
import { POINTS } from '../lib/points';
import { C, F } from '../theme';

export default function Suggest() {
  const { suggest } = useApp();
  const [bar, setBar] = useState('');
  const [area, setArea] = useState('');
  const [deal, setDeal] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [state, setState] = useState<'form' | 'busy' | 'sent'>('form');
  const [error, setError] = useState<string>();
  const filled = bar.trim().length > 1 && deal.trim().length > 1 && sourceUrl.trim().length > 3;

  const send = async () => {
    setState('busy');
    setError(undefined);
    const link = sourceUrl.trim();
    try {
      await suggest({ bar, area, deal, sourceUrl: /^https?:\/\//i.test(link) ? link : `https://${link}` });
      setState('sent');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState('form');
    }
  };

  return (
    <ScrollView style={{ backgroundColor: C.page }} contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <RoundButton icon="close" name="Close" onPress={() => router.back()} />
      {state === 'sent' ? (
        <>
          <Text style={styles.title}>Thanks, got it</Text>
          <Text style={styles.text}>
            You earned {POINTS.suggest} points. We check the source before a bar goes on the map.
          </Text>
          <Button label="Done" onPress={() => router.back()} />
        </>
      ) : (
        <>
          <Text style={styles.title}>Suggest a bar</Text>
          <Text style={styles.text}>Beer for $5 or less, or cocktails for $10 or less, anywhere in New York.</Text>
          <Field label="Bar" value={bar} onChangeText={setBar} maxLength={120} autoCapitalize="words" />
          <Field label="Neighborhood" optional value={area} onChangeText={setArea} maxLength={120} autoCapitalize="words" />
          <Field label="The deal" value={deal} onChangeText={setDeal} placeholder="$4 drafts, Mon to Fri 4 to 7 PM" maxLength={500} />
          <Field
            label="Where you saw it"
            value={sourceUrl}
            onChangeText={setSourceUrl}
            placeholder="A link to their site or menu"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={490}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Button label={state === 'busy' ? 'Sending…' : `Send for ${POINTS.suggest} points`} disabled={!filled || state === 'busy'} onPress={send} style={{ marginTop: 20 }} />
        </>
      )}
    </ScrollView>
  );
}

function Field({ label, optional, ...input }: { label: string; optional?: boolean } & TextInputProps) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={styles.label}>
        {label}
        {optional && <Text style={{ color: C.muted, fontWeight: '400' }}> (optional)</Text>}
      </Text>
      <TextInput style={styles.input} placeholderTextColor={C.muted} accessibilityLabel={label} {...input} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 40 },
  title: { fontFamily: F.bold, fontSize: 36, lineHeight: 42, color: C.ink, marginTop: 18 },
  text: { fontSize: 16, lineHeight: 22, color: C.text, marginTop: 4, marginBottom: 10 },
  label: { fontSize: 15, fontWeight: '600', color: C.ink, marginBottom: 6 },
  input: { height: 50, borderRadius: 14, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontSize: 16, color: C.ink },
  error: { fontSize: 14, color: C.red, marginTop: 12 },
});

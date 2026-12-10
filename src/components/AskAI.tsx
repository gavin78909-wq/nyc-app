// Ask AI: "I'm looking for margarita deals near me" → an answer from our
// deals data. Costs 1 credit per question.

import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { REWARD } from '../lib/credits';

const EXAMPLES = [
  'Cheapest margarita near me?',
  'Where can I get a beer under $5 right now?',
  'Best oyster happy hour tonight?',
  'Cocktails under $10 in Greenpoint after 6?',
];

type Props = {
  visible: boolean;
  onClose: () => void;
  credits?: number;
  /** Why it can't be used yet, if it can't. */
  blockedReason?: string;
  onSignIn: () => void;
  onAsk: (q: string) => Promise<string>;
};

export function AskAI({ visible, onClose, credits, blockedReason, onSignIn, onAsk }: Props) {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const ask = async (text: string) => {
    if (!text.trim()) return;
    setQ(text);
    setBusy(true);
    setError(undefined);
    setAnswer(undefined);
    try {
      setAnswer(await onAsk(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={styles.title}>✨ Ask AI</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <Text style={styles.sub}>
          {credits ?? '…'} credits · {REWARD.askCost} per question · answers only from deals we have sources for
        </Text>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 16 }} keyboardShouldPersistTaps="handled">
          {blockedReason ? (
            <View style={styles.blocked}>
              <Text style={styles.blockedText}>{blockedReason}</Text>
              {/sign in/i.test(blockedReason) && (
                <Pressable style={styles.button} onPress={onSignIn}>
                  <Text style={styles.buttonText}>Sign in</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              {!answer && !busy && (
                <View style={{ gap: 8 }}>
                  {EXAMPLES.map((e) => (
                    <Pressable key={e} style={styles.example} onPress={() => ask(e)}>
                      <Text style={styles.exampleText}>{e}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {busy && <ActivityIndicator style={{ marginTop: 24 }} />}
              {answer && <Text style={styles.answer}>{answer}</Text>}
              {error && <Text style={styles.error}>{error}</Text>}
            </>
          )}
        </ScrollView>

        {!blockedReason && (
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={q}
              onChangeText={setQ}
              placeholder="I'm looking for margarita deals…"
              placeholderTextColor="#9AA0A6"
              returnKeyType="send"
              onSubmitEditing={() => ask(q)}
              maxLength={500}
            />
            <Pressable style={styles.send} disabled={busy} onPress={() => ask(q)}>
              <Text style={styles.sendText}>↑</Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 16, paddingBottom: 30, backgroundColor: 'white' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: '#202124' },
  done: { color: '#1A73E8', fontWeight: '700', fontSize: 16 },
  sub: { fontSize: 13, color: '#5F6368', marginTop: 4 },
  example: { backgroundColor: '#F1F3F4', borderRadius: 16, padding: 12 },
  exampleText: { fontSize: 15, color: '#202124' },
  answer: { fontSize: 16, color: '#202124', lineHeight: 23 },
  error: { color: '#C5221F', marginTop: 12 },
  blocked: { backgroundColor: '#FEF7E0', borderRadius: 12, padding: 14 },
  blockedText: { fontSize: 15, color: '#3C4043', lineHeight: 21 },
  button: { backgroundColor: '#1A73E8', borderRadius: 22, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 15 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#DADCE0',
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 46,
    fontSize: 15,
    color: '#202124',
  },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#1A73E8', alignItems: 'center', justifyContent: 'center' },
  sendText: { color: 'white', fontSize: 20, fontWeight: '800' },
});

// "Is this deal still right?" Yes / No. A No asks what changed.
// Every answer earns AI credits.

import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { REWARD, WRONG_REASONS, WrongReason, rewardFor } from '../lib/credits';
import { accountsEnabled } from '../lib/supabase';

// Credits only matter once accounts and Ask AI are on, so v1 doesn't mention them.
const showCredits = accountsEnabled;

type Props = {
  alreadyToday: boolean;
  /** Accounts are on but you're signed out: ask to sign in first. */
  needsSignIn: boolean;
  onSignIn: () => void;
  onSubmit: (answer: 'yes' | 'no', reason?: WrongReason, details?: string) => Promise<{ earned: number }>;
};

type Step = 'ask' | 'reason' | 'details' | 'done';

const DETAIL_PROMPT: Record<WrongReason, string> = {
  price: "What's the price now? e.g. \"beer is $7, cocktails $12\"",
  hours: 'When does it run now? e.g. "Mon to Fri 5 to 7 PM"',
  gone: 'Anything else we should know? (optional)',
  closed: 'Anything else we should know? (optional)',
};

export function VerifyCard({ alreadyToday, needsSignIn, onSignIn, onSubmit }: Props) {
  const [step, setStep] = useState<Step>('ask');
  const [reason, setReason] = useState<WrongReason>();
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>();
  const [error, setError] = useState<string>();

  if (alreadyToday && step !== 'done') {
    return (
      <View style={styles.card}>
        <Text style={styles.doneText}>✓ You checked this spot today. Thanks!</Text>
      </View>
    );
  }

  const send = async (answer: 'yes' | 'no', r?: WrongReason, d?: string) => {
    setBusy(true);
    setError(undefined);
    try {
      const { earned } = await onSubmit(answer, r, d);
      setResult(showCredits ? `Thanks! +${earned} credits` : 'Thanks! Saved on this phone.');
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      {step === 'ask' && (
        <>
          <Text style={styles.title}>Is this deal still right?</Text>
          <Text style={styles.sub}>
            {showCredits ? `Earn ${REWARD.verify} AI credits for answering.` : 'Your answer is saved on this phone.'}
          </Text>
          {needsSignIn ? (
            <Pressable style={[styles.big, styles.blue]} onPress={onSignIn}>
              <Text style={styles.bigTextWhite}>Sign in to answer and earn credits</Text>
            </Pressable>
          ) : (
            <View style={styles.row}>
              <Pressable style={[styles.big, styles.yes]} disabled={busy} onPress={() => send('yes')}>
                <Text style={styles.bigTextWhite}>👍 Yes</Text>
              </Pressable>
              <Pressable style={[styles.big, styles.no]} disabled={busy} onPress={() => setStep('reason')}>
                <Text style={styles.bigTextDark}>👎 No</Text>
              </Pressable>
            </View>
          )}
        </>
      )}

      {step === 'reason' && (
        <>
          <Text style={styles.title}>What's wrong?</Text>
          {WRONG_REASONS.map((r) => (
            <Pressable
              key={r.key}
              style={styles.option}
              onPress={() => {
                setReason(r.key);
                setStep('details');
              }}
            >
              <Text style={styles.optionText}>{r.label}</Text>
              <Text style={styles.chev}>›</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setStep('ask')}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
        </>
      )}

      {step === 'details' && reason && (
        <>
          <Text style={styles.title}>{WRONG_REASONS.find((r) => r.key === reason)?.label}</Text>
          <Text style={styles.sub}>
            {showCredits
              ? `Add the new details for ${REWARD.correction} credits instead of ${REWARD.verify}.`
              : 'Add the new details (optional).'}
          </Text>
          <TextInput
            style={styles.input}
            value={details}
            onChangeText={setDetails}
            placeholder={DETAIL_PROMPT[reason]}
            placeholderTextColor="#9AA0A6"
            multiline
            maxLength={500}
          />
          <Pressable style={[styles.big, styles.blue]} disabled={busy} onPress={() => send('no', reason, details)}>
            <Text style={styles.bigTextWhite}>
              {showCredits ? `Send · +${rewardFor({ answer: 'no', details })} credits` : 'Save'}
            </Text>
          </Pressable>
          <Pressable onPress={() => setStep('reason')}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
        </>
      )}

      {step === 'done' && <Text style={styles.doneText}>🎉 {result}</Text>}
      {busy && <ActivityIndicator style={{ marginTop: 8 }} />}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#F8F9FA', borderRadius: 14, padding: 14, marginTop: 16 },
  title: { fontSize: 17, fontWeight: '700', color: '#202124' },
  sub: { fontSize: 13, color: '#5F6368', marginTop: 2 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  big: { flex: 1, borderRadius: 24, paddingVertical: 12, alignItems: 'center', marginTop: 12 },
  yes: { backgroundColor: '#0B8043', marginTop: 0 },
  no: { backgroundColor: 'white', borderWidth: 1, borderColor: '#DADCE0', marginTop: 0 },
  blue: { backgroundColor: '#1A73E8', flex: 0 },
  bigTextWhite: { color: 'white', fontWeight: '700', fontSize: 16 },
  bigTextDark: { color: '#202124', fontWeight: '700', fontSize: 16 },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  optionText: { fontSize: 15, color: '#202124' },
  chev: { fontSize: 18, color: '#9AA0A6' },
  input: {
    backgroundColor: 'white',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DADCE0',
    padding: 10,
    minHeight: 60,
    marginTop: 10,
    fontSize: 15,
    color: '#202124',
  },
  back: { color: '#1A73E8', textAlign: 'center', marginTop: 10, fontWeight: '600' },
  doneText: { fontSize: 15, color: '#0B8043', fontWeight: '600' },
  error: { color: '#C5221F', marginTop: 8 },
});

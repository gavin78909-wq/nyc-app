// "Is this deal still right?" Yes / No. A No asks what changed.
// Every answer earns AI credits.

import { ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { REWARD, WRONG_REASONS, WrongReason, rewardFor } from '../lib/credits';
import { accountsEnabled } from '../lib/supabase';
import { C } from '../theme';
import { Button } from './Button';
import { Icon } from './Icon';

// Credits only matter once accounts and Ask AI are on, so v1 doesn't mention them.
const showCredits = accountsEnabled;

type Props = {
  alreadyToday: boolean;
  /** Accounts are on but you're signed out: ask to sign in first. */
  needsSignIn: boolean;
  onSignIn: () => void;
  onSubmit: (answer: 'yes' | 'no', reason?: WrongReason, details?: string) => Promise<{ earned: number }>;
  /** What other people said this week. */
  children?: ReactNode;
};

type Step = 'ask' | 'reason' | 'details' | 'done';

const DETAIL_PROMPT: Record<WrongReason, string> = {
  price: "What's the price now? e.g. \"beer is $7, cocktails $12\"",
  hours: 'When does it run now? e.g. "Mon to Fri 5 to 7 PM"',
  gone: 'Anything else we should know? (optional)',
  closed: 'Anything else we should know? (optional)',
};

export function VerifyCard({ alreadyToday, needsSignIn, onSignIn, onSubmit, children }: Props) {
  const [step, setStep] = useState<Step>('ask');
  const [reason, setReason] = useState<WrongReason>();
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>();
  const [error, setError] = useState<string>();

  if (alreadyToday && step !== 'done') {
    return (
      <View style={styles.card}>
        <Text style={styles.doneText}>You checked this bar today. Thanks!</Text>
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
          {children}
          {showCredits && <Text style={styles.sub}>Earn {REWARD.verify} credits for answering.</Text>}
          {needsSignIn ? (
            <Button label="Sign in to answer" onPress={onSignIn} style={styles.gap} />
          ) : (
            <View style={styles.row}>
              <Button label="Yes" kind="secondary" disabled={busy} onPress={() => send('yes')} style={{ flex: 1 }} />
              <Button
                label="No, it changed"
                kind="secondary"
                disabled={busy}
                onPress={() => setStep('reason')}
                style={{ flex: 1 }}
              />
            </View>
          )}
        </>
      )}

      {step === 'reason' && (
        <>
          <Text style={styles.title}>What changed?</Text>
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
              <Icon name="right" size={18} color={C.off} />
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
            placeholderTextColor={C.muted}
            multiline
            maxLength={500}
          />
          <Button
            label={showCredits ? `Send for ${rewardFor({ answer: 'no', details })} credits` : 'Save'}
            disabled={busy}
            onPress={() => send('no', reason, details)}
            style={styles.gap}
          />
          <Pressable onPress={() => setStep('reason')}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
        </>
      )}

      {step === 'done' && <Text style={styles.doneText}>{result}</Text>}
      {busy && <ActivityIndicator style={{ marginTop: 8 }} />}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 24,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  title: { fontSize: 17, fontWeight: '700', color: C.ink },
  sub: { fontSize: 14, color: C.muted, marginTop: 2 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  gap: { marginTop: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  optionText: { fontSize: 16, color: C.ink },
  input: {
    backgroundColor: C.fill,
    borderRadius: 10,
    padding: 12,
    minHeight: 72,
    marginTop: 10,
    fontSize: 16,
    color: C.ink,
    textAlignVertical: 'top',
  },
  back: { color: C.blue, fontSize: 16, textAlign: 'center', paddingVertical: 12, fontWeight: '600' },
  doneText: { fontSize: 16, color: C.ink, fontWeight: '600' },
  error: { color: C.red, marginTop: 8 },
});

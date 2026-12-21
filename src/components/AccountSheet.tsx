// Account + credits sheet: sign in with Apple or Google, see your credits.

import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { appleSignInAvailable, deleteAccount, signInWithApple, signInWithGoogle, signOut } from '../lib/auth';
import { REWARD } from '../lib/credits';

type Props = {
  visible: boolean;
  onClose: () => void;
  accountsEnabled: boolean;
  email?: string;
  signedIn: boolean;
  credits?: number;
};

export function AccountSheet({ visible, onClose, accountsEnabled, email, signedIn, credits }: Props) {
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    appleSignInAvailable().then(setApple).catch(() => setApple(false));
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Closing the Apple sheet isn't an error worth showing.
      if (!/cancel/i.test(msg)) setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.credits}>✨ {credits ?? '…'} AI credits</Text>
        <Text style={styles.how}>
          Earn {REWARD.verify} credits each time you confirm a deal (one per spot per day), or {REWARD.correction} when
          you tell us what changed. Each Ask AI question costs {REWARD.askCost}.
        </Text>

        {!accountsEnabled && (
          <Text style={styles.note}>
            Your credits are saved on this phone. Sign-in and Ask AI are coming in a later update.
          </Text>
        )}

        {accountsEnabled && signedIn && (
          <>
            <Text style={styles.who}>Signed in{email ? ` as ${email}` : ''}</Text>
            <Pressable style={styles.outline} onPress={() => run(signOut)}>
              <Text style={styles.outlineText}>Sign out</Text>
            </Pressable>
            <Pressable
              style={styles.danger}
              onPress={() =>
                Alert.alert(
                  'Delete your account?',
                  'This permanently deletes your account, credits and verifications. It cannot be undone.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => run(deleteAccount) },
                  ],
                )
              }
            >
              <Text style={styles.dangerText}>Delete account</Text>
            </Pressable>
          </>
        )}

        {accountsEnabled && !signedIn && (
          <View style={{ marginTop: 16, gap: 10 }}>
            {apple && Platform.OS === 'ios' && (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={24}
                style={{ height: 48 }}
                onPress={() => run(signInWithApple)}
              />
            )}
            <Pressable style={styles.google} onPress={() => run(signInWithGoogle)}>
              <Text style={styles.googleText}>Continue with Google</Text>
            </Pressable>
          </View>
        )}

        {busy && <ActivityIndicator style={{ marginTop: 12 }} />}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  sheet: { backgroundColor: 'white', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 40 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#DADCE0', marginBottom: 14 },
  credits: { fontSize: 24, fontWeight: '800', color: '#202124' },
  how: { fontSize: 14, color: '#5F6368', marginTop: 6, lineHeight: 20 },
  danger: { marginTop: 10, paddingVertical: 12, alignItems: 'center' },
  dangerText: { fontSize: 15, color: '#C62828', fontWeight: '600' },
  note: { fontSize: 13, color: '#B06000', marginTop: 14, lineHeight: 19 },
  who: { fontSize: 15, color: '#202124', marginTop: 16 },
  outline: { borderWidth: 1, borderColor: '#DADCE0', borderRadius: 24, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  outlineText: { color: '#1A73E8', fontWeight: '700', fontSize: 16 },
  google: { borderWidth: 1, borderColor: '#DADCE0', borderRadius: 24, height: 48, alignItems: 'center', justifyContent: 'center' },
  googleText: { color: '#3C4043', fontWeight: '700', fontSize: 16 },
  error: { color: '#C5221F', marginTop: 10 },
});

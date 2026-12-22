// Continue with Apple / Google, and what went wrong if it didn't work.

import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import Svg, { Path } from 'react-native-svg';
import { appleSignInAvailable, signInWithApple, signInWithGoogle } from '../lib/auth';
import { C } from '../theme';

export function SignInButtons({ onDone, onDark }: { onDone?: () => void; onDark?: boolean }) {
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    appleSignInAvailable().then(setApple).catch(() => setApple(false));
  }, []);

  const run = async (signIn: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      if (await signIn()) onDone?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Closing the Apple sheet isn't an error worth showing.
      if (!/cancel/i.test(msg)) setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      {apple && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={
            onDark
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
          cornerRadius={14}
          style={{ height: 52 }}
          onPress={() => run(signInWithApple)}
        />
      )}
      <Pressable
        style={({ pressed }) => [styles.google, pressed && { backgroundColor: C.fill }]}
        onPress={() => run(signInWithGoogle)}
        accessibilityRole="button"
      >
        <GoogleG />
        <Text style={styles.googleText}>Continue with Google</Text>
      </Pressable>
      {busy && <ActivityIndicator color={onDark ? C.white : C.blue} />}
      {error && <Text style={[styles.error, onDark && { color: C.white }]}>{error}</Text>}
    </View>
  );
}

/** Google's own mark, in its own colors, as its rules ask. */
const GoogleG = () => (
  <Svg width={19} height={19} viewBox="0 0 48 48">
    <Path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <Path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <Path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <Path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </Svg>
);

const styles = StyleSheet.create({
  google: {
    height: 52,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.white,
  },
  googleText: { fontSize: 19, fontWeight: '600', color: C.ink },
  error: { fontSize: 14, lineHeight: 19, color: C.red, textAlign: 'center' },
});

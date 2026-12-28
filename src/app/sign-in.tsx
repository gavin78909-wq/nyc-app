import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AbeCircle } from '../components/Abe';
import { SignInButtons } from '../components/SignInButtons';
import { RoundButton } from '../components/ui';
import { C, F } from '../theme';

export default function SignIn() {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: bottom + 24 }]}>
      <RoundButton icon="close" name="Close" onPress={() => router.back()} />
      <View style={styles.middle}>
        <AbeCircle size={170} mood="happy" />
        <Text style={styles.title}>Sign in to pitch in</Text>
        <Text style={styles.text}>
          Your price checks and suggestions reach everyone, and your saved bars, plans and points follow you to a new phone.
        </Text>
      </View>
      <SignInButtons onDone={() => router.back()} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.page, padding: 20 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.bold, fontSize: 38, lineHeight: 44, color: C.white, marginTop: 36 },
  text: { fontSize: 17, lineHeight: 24, color: C.text, textAlign: 'center', marginTop: 8, maxWidth: 320 },
});

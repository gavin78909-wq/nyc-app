import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bill, Lathe } from '../components/Bill';
import { SignInButtons } from '../components/SignInButtons';
import { RoundButton } from '../components/ui';
import { C, F } from '../theme';

export default function SignIn() {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.wrap, { paddingBottom: bottom + 24 }]}>
      <Lathe />
      <RoundButton icon="close" name="Close" onPress={() => router.back()} />
      <View style={styles.middle}>
        <Bill width={Math.min(width - 40, 360)} />
        <Text style={styles.title}>Sign in to pitch in</Text>
        <Text style={styles.text}>
          Your price checks and suggestions reach everyone, and your saved bars, plans and points follow you to a new phone.
        </Text>
      </View>
      <SignInButtons onDark onDone={() => router.back()} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.blue, padding: 20 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.bold, fontSize: 38, lineHeight: 44, color: C.white, marginTop: 36 },
  text: { fontSize: 17, lineHeight: 24, color: C.white, textAlign: 'center', marginTop: 8, maxWidth: 320 },
});

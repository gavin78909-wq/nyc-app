// The app's frame: fonts, shared state, the tabs, and pages that slide up
// over them. Onboarding covers everything until it's done.

import { useEffect } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Stack, router } from 'expo-router';
import { Onboarding } from '../components/Onboarding';
import { AppProvider, useApp } from '../lib/AppState';
import { onAlertTapped } from '../lib/alerts';
import { C, FONT_FILES } from '../theme';

// A link straight to a bar still has the map behind it.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  // Same blue as the icon and the first screen while the fonts load (a moment).
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.blue }} />;
  return (
    <AppProvider>
      <Frame />
    </AppProvider>
  );
}

function Frame() {
  const { stage } = useApp();
  const done = stage === 'done';
  useEffect(() => {
    if (done) return onAlertTapped((id) => router.push(`/bar/${id}`));
  }, [done]);
  // Wait for the saved answer, or a link to a bar would be turned away below.
  if (stage === 'loading') return <View style={{ flex: 1, backgroundColor: C.blue }} />;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.page } }}>
        <Stack.Screen name="(tabs)" />
        {/* These open above onboarding, so a link can't reach them before the 21+ question. */}
        <Stack.Protected guard={stage === 'tour' || stage === 'done'}>
          <Stack.Screen name="bar/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="suggest" options={{ presentation: 'modal' }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
      <Onboarding />
      <StatusBar style={stage === 'tour' || stage === 'done' ? 'dark' : 'light'} />
    </View>
  );
}

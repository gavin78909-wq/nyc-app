// Profile: your account, alerts, and the app's small print.

import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Icon } from '../../components/Icon';
import { LevelCard } from '../../components/LevelCard';
import { SignInButtons } from '../../components/SignInButtons';
import { useTabBarSpace } from '../../components/TabBar';
import { Card, PageHeader, Row, Section } from '../../components/ui';
import { useApp } from '../../lib/AppState';
import { PRIVACY_URL, TERMS_URL, open, rateApp, shareApp } from '../../lib/links';
import { C, F } from '../../theme';

export default function Profile() {
  const app = useApp();
  const { space } = useTabBarSpace();
  const [busy, setBusy] = useState(false);

  const run = async (what: () => Promise<void>, failed: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await what();
    } catch {
      Alert.alert(failed, 'Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const changeAlerts = async (on: boolean) => {
    if (await app.changeAlerts(on)) return;
    Alert.alert('Alerts are off for this app', 'Turn them on in your phone settings.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => Linking.openSettings() },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <PageHeader title="Profile" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: space + 10 }}>
        {app.signedIn && (
          <View style={styles.who}>
            <View style={styles.avatar}>
              <Icon name="user" size={28} color={C.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {app.name ?? 'Signed in'}
              </Text>
              {!!app.email && (
                <Text style={styles.email} numberOfLines={1}>
                  {app.email}
                </Text>
              )}
            </View>
          </View>
        )}
        {app.needsSignIn && (
          <Card style={styles.signIn}>
            <Text style={styles.name}>Keep it all on any phone</Text>
            <Text style={styles.signInText}>Sign in to back up your saved bars, plans and points.</Text>
            <SignInButtons />
          </Card>
        )}
        <LevelCard points={app.points} />

        <Section>Settings</Section>
        <Card>
          <Row
            icon="bell"
            label="Deal alerts"
            sub="30 minutes before a saved or planned bar's deal starts"
            right={<Switch value={app.alerts} onValueChange={changeAlerts} trackColor={{ true: C.blue, false: undefined }} accessibilityLabel="Deal alerts" />}
          />
          <Row icon="locate" label="Location" sub="Only used while the app is open" onPress={() => Linking.openSettings()} last />
        </Card>

        <Section>Five Dollar Pint</Section>
        <Card>
          <Row icon="share" label="Tell a friend" onPress={shareApp} />
          <Row icon="star" label="Rate the app" onPress={rateApp} />
          <Row
            icon="map"
            label="Replay the tour"
            onPress={() => {
              router.navigate('/');
              app.setStage('tour');
            }}
          />
          <Row icon="chat" label="Help and privacy" onPress={() => open(PRIVACY_URL)} />
          <Row icon="link" label="Terms" onPress={() => open(TERMS_URL)} last />
        </Card>

        {app.signedIn && (
          <Card style={{ marginTop: 16 }}>
            <Row icon="user" label="Sign out" right={<View />} onPress={() => run(app.signOut, "Couldn't sign out")} />
            <Row
              icon="close"
              label="Delete account"
              color={C.red}
              right={<View />}
              last
              onPress={() =>
                Alert.alert(
                  'Delete your account?',
                  'This deletes your account, saved bars, plan, check-ins, points and price checks for good.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => run(app.deleteAccount, "Couldn't delete your account") },
                  ],
                )
              }
            />
          </Card>
        )}
        <Text style={styles.small}>Version {Constants.expoConfig?.version}. Please drink responsibly.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: F.bold, fontSize: 26, lineHeight: 31, color: C.ink },
  email: { fontSize: 15, color: C.muted },
  signIn: { padding: 18, marginBottom: 16 },
  signInText: { fontSize: 16, lineHeight: 22, color: C.text, marginTop: 2, marginBottom: 16 },
  small: { fontSize: 13, color: C.muted, textAlign: 'center', marginTop: 20 },
});

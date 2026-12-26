// Rewards: points for keeping prices right, and the map you fill in.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Abe } from '../../components/Abe';
import { Icon, IconName } from '../../components/Icon';
import { LevelCard } from '../../components/LevelCard';
import { MyMap } from '../../components/MyMap';
import { useTabBarSpace } from '../../components/TabBar';
import { PageHeader, Section, Segments } from '../../components/ui';
import { useApp } from '../../lib/AppState';
import { Badge, POINTS, badgesFor } from '../../lib/points';
import { C, F } from '../../theme';

export default function Rewards() {
  const [tab, setTab] = useState<'points' | 'map'>('points');
  const { space } = useTabBarSpace();
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <PageHeader title="Rewards">
        <Segments
          options={[
            { key: 'points', label: 'Points' },
            { key: 'map', label: 'My map' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </PageHeader>
      {tab === 'points' ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: space + 10 }}>
          <Points />
        </ScrollView>
      ) : (
        <MyMap bottomSpace={space} />
      )}
    </View>
  );
}

function Points() {
  const { points, activity, accountsEnabled, signedIn } = useApp();
  const discover = () => router.navigate('/');
  const ways: { icon: IconName; label: string; points: number; onPress: () => void }[] = [
    { icon: 'check', label: 'Confirm a price', points: POINTS.confirm, onPress: discover },
    { icon: 'pencil', label: 'Fix a wrong price', points: POINTS.correct, onPress: discover },
    { icon: 'pin', label: 'Check in at a new bar', points: POINTS.newBar, onPress: discover },
  ];
  if (accountsEnabled) {
    ways.push({
      icon: 'plus',
      label: 'Suggest a bar',
      points: POINTS.suggest,
      onPress: () => router.push(signedIn ? '/suggest' : '/sign-in'),
    });
  }
  return (
    <>
      <LevelCard points={points} />
      <Section>Earn points</Section>
      <View style={styles.grid}>
        {ways.map((w) => (
          <Pressable
            key={w.label}
            style={({ pressed }) => [styles.way, pressed && { backgroundColor: C.fill }]}
            onPress={w.onPress}
            accessibilityRole="button"
          >
            <View style={styles.wayIcon}>
              <Icon name={w.icon} size={22} color={C.blue} />
            </View>
            <Text style={styles.wayLabel}>{w.label}</Text>
            <Text style={styles.wayPoints}>+{w.points} points</Text>
          </Pressable>
        ))}
      </View>
      <Section>Badges</Section>
      <View style={styles.grid}>
        {badgesFor(activity).map((b) =>
          b.key === 'checker' ? <AbeBadge key={b.key} badge={b} /> : <BadgeTile key={b.key} badge={b} />,
        )}
      </View>
    </>
  );
}

const BADGE_ICON: Record<string, IconName> = {
  first: 'pin',
  explorer: 'map',
  local: 'heart',
  editor: 'pencil',
  scout: 'search',
};

function BadgeTile({ badge: b }: { badge: Badge }) {
  const earned = b.have >= b.need;
  return (
    <View style={styles.badge} accessible>
      <View style={[styles.badgeIcon, earned && { backgroundColor: C.blue }]}>
        <Icon name={BADGE_ICON[b.key]} size={24} color={earned ? C.white : C.off} />
      </View>
      <Text style={[styles.badgeName, !earned && { color: C.text }]}>{b.name}</Text>
      <Text style={styles.badgeHow}>{b.how}</Text>
      <Text style={[styles.badgeCount, earned && { color: C.blue }]}>{earned ? 'Earned' : `${b.have} of ${b.need}`}</Text>
    </View>
  );
}

/** Honest Abe gets a wide spot: right prices are what the app runs on. */
function AbeBadge({ badge: b }: { badge: Badge }) {
  const earned = b.have >= b.need;
  return (
    <View style={styles.abeBadge} accessible>
      <View style={[styles.abeIcon, earned && { backgroundColor: C.blue }]}>
        <View style={!earned && { opacity: 0.45 }}>
          <Abe height={62} headOnly />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.abeName}>{b.name}</Text>
        <Text style={styles.abeHow}>{b.how}, so the next person pays what the app says</Text>
        <Text style={[styles.badgeCount, earned && { color: C.blue }]}>{earned ? 'Earned' : `${b.have} of ${b.need}`}</Text>
      </View>
    </View>
  );
}

const tile = {
  backgroundColor: C.white,
  borderRadius: 18,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: C.line,
  alignItems: 'center',
  flexGrow: 1,
} as const;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  way: { ...tile, flexBasis: '45%', paddingVertical: 18, paddingHorizontal: 8 },
  wayIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' },
  wayLabel: { fontSize: 15, fontWeight: '600', color: C.ink, marginTop: 10, textAlign: 'center' },
  wayPoints: { fontSize: 14, color: C.blue, fontWeight: '600', marginTop: 3 },
  abeBadge: { ...tile, flexBasis: '100%', flexDirection: 'row', gap: 16, padding: 16 },
  abeIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  abeName: { fontFamily: F.bold, fontSize: 26, lineHeight: 30, color: C.ink },
  abeHow: { fontSize: 14, lineHeight: 19, color: C.muted },
  badge: { ...tile, flexBasis: '30%', paddingVertical: 16, paddingHorizontal: 6 },
  badgeIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  badgeName: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 8, textAlign: 'center' },
  badgeHow: { fontSize: 13, lineHeight: 17, color: C.muted, textAlign: 'center', marginTop: 2, minHeight: 34 },
  badgeCount: { fontSize: 13, fontWeight: '700', color: C.muted, marginTop: 4 },
});

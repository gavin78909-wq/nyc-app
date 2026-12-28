// Rewards: points for keeping prices right, and the map you fill in.

import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Fade } from '../../components/Fade';
import { Icon, IconName } from '../../components/Icon';
import { MyMap } from '../../components/MyMap';
import { useTabBarSpace } from '../../components/TabBar';
import { PageHeader, Section, Segments } from '../../components/ui';
import { useApp } from '../../lib/AppState';
import { Badge, POINTS, badgesFor, levelOf } from '../../lib/points';
import { C, F, resting } from '../../theme';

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
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: space + 10 }}>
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
  const badges = badgesFor(activity);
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
      <Coin badge={badges.find((b) => b.key === 'checker')!} points={points} />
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
              <Icon name={w.icon} size={22} color={C.link} />
            </View>
            <Text style={styles.wayLabel}>{w.label}</Text>
            <Text style={styles.wayPoints}>+{w.points} points</Text>
          </Pressable>
        ))}
      </View>
      <Section>Your coins</Section>
      <View style={styles.grid}>
        {badges
          .filter((b) => b.key !== 'checker')
          .map((b) => (
            <CoinTile key={b.key} badge={b} />
          ))}
      </View>
    </>
  );
}

/** Gold once you've earned it, dark metal until then. */
const COINS: Record<string, { earned: number; not: number }> = {
  first: { earned: require('../../../assets/night/coin-first.webp'), not: require('../../../assets/night/coin-first-off.webp') },
  explorer: { earned: require('../../../assets/night/coin-explorer.webp'), not: require('../../../assets/night/coin-explorer-off.webp') },
  local: { earned: require('../../../assets/night/coin-local.webp'), not: require('../../../assets/night/coin-local-off.webp') },
  editor: { earned: require('../../../assets/night/coin-editor.webp'), not: require('../../../assets/night/coin-editor-off.webp') },
  scout: { earned: require('../../../assets/night/coin-scout.webp'), not: require('../../../assets/night/coin-scout-off.webp') },
};

function CoinTile({ badge: b }: { badge: Badge }) {
  const earned = b.have >= b.need;
  return (
    <View style={styles.badge} accessible>
      <Image source={COINS[b.key][earned ? 'earned' : 'not']} style={styles.badgeCoin} />
      <Text style={[styles.badgeName, !earned && { color: C.text }]}>{b.name}</Text>
      <Text style={styles.badgeHow}>{b.how}</Text>
      <Text style={[styles.badgeCount, earned && { color: C.link }]}>{earned ? 'Earned' : `${b.have} of ${b.need}`}</Text>
    </View>
  );
}

const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five'];

/** Honest Abe leads the page: right prices are what the app runs on. */
function Coin({ badge: b, points }: { badge: Badge; points: number }) {
  const left = b.need - b.have;
  const { level, toNext, share } = levelOf(points);
  return (
    <>
      <View style={styles.coin}>
        <Image source={require('../../../assets/night/coin.webp')} style={styles.coinPicture} resizeMode="cover" accessibilityLabel="A gold coin with Honest Abe wearing a pint as his hat" />
        <Fade height={190} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {left > 0 ? `${NUMBERS[left] ?? left} more for\n${b.name}` : `You earned\n${b.name}`}
      </Text>
      <Text style={styles.how}>
        {left > 0
          ? `You've checked ${b.have} of ${b.need} prices. Each one means the next person pays what the app says.`
          : 'You check prices, so the next person pays what the app says.'}
      </Text>
      <View accessible accessibilityLabel={`${points} points, level ${level}. ${toNext} points to level ${level + 1}`}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(share * 100, 3)}%` }]} />
        </View>
        <View style={styles.level}>
          <Text style={styles.points}>
            {points} <Text style={styles.pointsWord}>{points === 1 ? 'point' : 'points'}</Text>
          </Text>
          <Text style={styles.next}>
            Level {level}, {toNext} to level {level + 1}
          </Text>
        </View>
      </View>
    </>
  );
}

const tile = {
  backgroundColor: C.card,
  ...resting,
  borderRadius: 18,
  alignItems: 'center',
  flexGrow: 1,
} as const;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  way: { ...tile, flexBasis: '45%', paddingVertical: 18, paddingHorizontal: 8 },
  wayIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' },
  wayLabel: { fontSize: 15, fontWeight: '600', color: C.ink, marginTop: 10, textAlign: 'center' },
  wayPoints: { fontSize: 14, color: C.link, fontWeight: '600', marginTop: 3 },
  coin: { height: 340, marginHorizontal: -16 },
  coinPicture: { width: '100%', height: '100%' },
  title: { fontFamily: F.bold, fontSize: 42, lineHeight: 44, color: C.ink, marginTop: -54 },
  how: { fontSize: 16, lineHeight: 22, color: C.muted, marginTop: 8 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.raised, marginTop: 18, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.white },
  level: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 8 },
  points: { fontFamily: F.bold, fontSize: 26, color: C.ink },
  pointsWord: { fontFamily: undefined, fontSize: 16, fontWeight: '600' },
  next: { fontSize: 15, color: C.muted },
  badge: { ...tile, flexBasis: '30%', paddingVertical: 16, paddingHorizontal: 6 },
  badgeCoin: { width: 84, height: 84 },
  badgeName: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 8, textAlign: 'center' },
  badgeHow: { fontSize: 13, lineHeight: 17, color: C.muted, textAlign: 'center', marginTop: 2, minHeight: 34 },
  badgeCount: { fontSize: 13, fontWeight: '700', color: C.muted, marginTop: 4 },
});

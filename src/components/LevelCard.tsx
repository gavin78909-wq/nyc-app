// Your points and level, on Rewards and Profile.

import { StyleSheet, Text, View } from 'react-native';
import { levelOf } from '../lib/points';
import { C, F } from '../theme';

export function LevelCard({ points }: { points: number }) {
  const { level, toNext, share } = levelOf(points);
  return (
    <View style={styles.card} accessible accessibilityLabel={`${points} points, level ${level}. ${toNext} points to level ${level + 1}`}>
      <View style={styles.line}>
        <View>
          <Text style={styles.big}>{points}</Text>
          <Text style={styles.small}>{points === 1 ? 'point' : 'points'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.big}>Level {level}</Text>
          <Text style={styles.small}>
            {toNext} to level {level + 1}
          </Text>
        </View>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(share * 100, 3)}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.blue, borderRadius: 20, padding: 18 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  big: { fontFamily: F.bold, fontSize: 42, lineHeight: 46, color: C.white },
  small: { fontSize: 15, color: C.white, marginTop: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.blueDark, marginTop: 16, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.white },
});

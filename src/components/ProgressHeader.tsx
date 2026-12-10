import { StyleSheet, Text, View } from 'react-native';
import type { Borough, Neighborhood } from '../lib/neighborhoods';
import { BOROUGH_COLOR, Level } from '../lib/levels';

type Props = {
  neighborhoods: Neighborhood[];
  levels: Map<string, Level>;
  outings: number;
  spent: number;
};

const BOROUGHS: Borough[] = ['Manhattan', 'Brooklyn', 'Queens', 'Bronx', 'Staten Island'];

export function ProgressHeader({ neighborhoods, levels, outings, spent }: Props) {
  const lit = (list: Neighborhood[]) =>
    list.filter((n) => (levels.get(n.code) ?? 'unvisited') !== 'unvisited').length;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {lit(neighborhoods)} of {neighborhoods.length} neighborhoods lit
      </Text>
      <Text style={styles.sub}>
        {outings} {outings === 1 ? 'outing' : 'outings'}, ${spent.toFixed(0)} spent
      </Text>
      <View style={styles.row}>
        {BOROUGHS.map((b) => {
          const inBorough = neighborhoods.filter((n) => n.borough === b);
          return (
            <View key={b} style={styles.chip}>
              <View style={[styles.dot, { backgroundColor: BOROUGH_COLOR[b] }]} />
              <Text style={styles.chipText}>
                {b === 'Staten Island' ? 'SI' : b} {lit(inBorough)}/{inBorough.length}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  title: { fontSize: 17, fontWeight: '700', color: '#111' },
  sub: { fontSize: 13, color: '#555', marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F2',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  chipText: { fontSize: 12, color: '#333' },
});

// Your map: the neighborhoods you've filled in by checking in at bars.

import { memo, useRef } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Polygon, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { AbeCircle } from './Abe';
import { NYC_REGION, USE_GOOGLE_MAPS_ON_IOS } from '../config';
import { useApp } from '../lib/AppState';
import { LEVEL_FILL, LEVEL_LABEL, LEVEL_STROKE, Level, levelFor, toNextLevel } from '../lib/levels';
import type { Neighborhood } from '../lib/neighborhoods';
import { C, F } from '../theme';

const START: Region = { ...NYC_REGION, latitude: 40.735, latitudeDelta: 0.2, longitudeDelta: 0.2 };

export function MyMap({ bottomSpace }: { bottomSpace: number }) {
  const { neighborhoods, neighborhoodsFailed: failed, checkIns, levels } = useApp();
  const map = useRef<MapView>(null);
  const visited = neighborhoods
    .map((n) => ({ n, visits: checkIns.filter((c) => c.neighborhoodCode === n.code) }))
    .filter((v) => v.visits.length > 0)
    .sort((a, b) => b.visits.length - a.visits.length || a.n.name.localeCompare(b.n.name));
  // Parks, airports and cemeteries are shapes too, but not places to fill in.
  const areas = neighborhoods.filter((n) => n.type === '0' || levels.has(n.code)).length;
  const bars = new Set(checkIns.map((c) => c.spotId)).size;
  const spent = checkIns.reduce((s, c) => s + c.pricePaid, 0);

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={map}
        style={styles.map}
        initialRegion={START}
        mapType={Platform.OS === 'ios' && !USE_GOOGLE_MAPS_ON_IOS ? 'mutedStandard' : 'standard'}
        provider={USE_GOOGLE_MAPS_ON_IOS ? PROVIDER_GOOGLE : undefined}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
      >
        {neighborhoods.map((n) => (
          <NeighborhoodShape key={n.code} neighborhood={n} level={levels.get(n.code) ?? 'unvisited'} />
        ))}
      </MapView>
      <FlatList
        style={styles.list}
        data={visited}
        keyExtractor={(v) => v.n.code}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: bottomSpace + 10 }}
        ListHeaderComponent={
          <>
            <View style={styles.stats}>
              <Stat value={String(visited.length)} label={areas ? `of ${areas} areas` : 'areas'} />
              <Stat value={String(bars)} label={bars === 1 ? 'bar' : 'bars'} />
              <Stat value={`$${Math.round(spent)}`} label="at listed prices" />
            </View>
            <View style={styles.key}>
              {(['spark', 'regular', 'local'] as const).map((l) => (
                <View key={l} style={styles.keyItem}>
                  <Swatch level={l} />
                  <Text style={styles.keyText}>
                    {LEVEL_LABEL[l]}, {KEY_TEXT[l]}
                  </Text>
                </View>
              ))}
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.none}>
            <AbeCircle size={64} mood={failed ? 'unsure' : 'wink'} />
            <Text style={styles.empty}>
              {failed
              ? "The neighborhood map didn't load. Check your connection and reopen the app."
              : 'Pick a bar, go there and tap Check in. Its neighborhood fills in on the map.'}
            </Text>
          </View>
        }
        renderItem={({ item: { n, visits } }) => {
          const level = levelFor(visits);
          return (
            <Pressable style={styles.row} onPress={() => map.current?.animateToRegion(regionOf(n), 500)} accessibilityRole="button">
              <Swatch level={level} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{n.name}</Text>
                <Text style={styles.sub}>{toNextLevel(visits) ?? 'Top level'}</Text>
              </View>
              <Text style={styles.level}>{LEVEL_LABEL[level]}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const KEY_TEXT = { spark: '1 bar', regular: '3 bars', local: '6 bars' };

/** The part of the map that shows a whole neighborhood. */
function regionOf(n: Neighborhood): Region {
  const pts = n.shapes.flatMap((s) => s.outer);
  const lat = pts.map((p) => p.latitude);
  const lon = pts.map((p) => p.longitude);
  const [s, t, w, e] = [Math.min(...lat), Math.max(...lat), Math.min(...lon), Math.max(...lon)];
  return { latitude: (s + t) / 2, longitude: (w + e) / 2, latitudeDelta: (t - s) * 1.6, longitudeDelta: (e - w) * 1.6 };
}

const NeighborhoodShape = memo(
  function NeighborhoodShape({ neighborhood, level }: { neighborhood: Neighborhood; level: Level }) {
    return (
      <>
        {neighborhood.shapes.map((shape, i) => (
          <Polygon
            key={i}
            coordinates={shape.outer}
            holes={shape.holes.length ? shape.holes : undefined}
            fillColor={LEVEL_FILL[level]}
            strokeColor={LEVEL_STROKE[level]}
            strokeWidth={level === 'unvisited' ? 1 : 2}
          />
        ))}
      </>
    );
  },
  (a, b) => a.neighborhood === b.neighborhood && a.level === b.level,
);

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }} accessible>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const Swatch = ({ level }: { level: Level }) => (
  <View style={[styles.swatch, { backgroundColor: LEVEL_FILL[level], borderColor: LEVEL_STROKE[level] }]} />
);

const styles = StyleSheet.create({
  map: { height: '46%' },
  list: { flex: 1, backgroundColor: C.white },
  stats: { flexDirection: 'row', gap: 12 },
  statValue: { fontFamily: F.bold, fontSize: 40, lineHeight: 44, color: C.blue },
  statLabel: { fontSize: 13, color: C.muted },
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12, marginBottom: 6 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyText: { fontSize: 13, color: C.text },
  swatch: { width: 14, height: 14, borderRadius: 4, borderWidth: 1.5 },
  none: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  empty: { flex: 1, fontSize: 15, lineHeight: 21, color: C.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  name: { fontSize: 16, fontWeight: '600', color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginTop: 1 },
  level: { fontSize: 14, fontWeight: '600', color: C.text },
});

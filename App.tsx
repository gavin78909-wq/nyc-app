import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon, PROVIDER_GOOGLE } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

import { CHECK_IN_RADIUS_M, NYC_REGION, USE_GOOGLE_MAPS_ON_IOS } from './src/config';
import { SPOTS, Spot, isFresh } from './src/data/spots';
import { CheckIn, loadCheckIns, saveCheckIns } from './src/lib/checkins';
import { distanceMeters } from './src/lib/geo';
import { Level, fillColor, levelFor, strokeColor, strokeWidth } from './src/lib/levels';
import {
  Neighborhood,
  clearNeighborhoodCache,
  findNeighborhood,
  loadNeighborhoods,
} from './src/lib/neighborhoods';
import { ProgressHeader } from './src/components/ProgressHeader';
import { NeighborhoodCard, SpotCard } from './src/components/BottomCard';

export default function App() {
  return (
    <SafeAreaProvider>
      <MapScreen />
    </SafeAreaProvider>
  );
}

function MapScreen() {
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [loadError, setLoadError] = useState<string>();
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [selectedHood, setSelectedHood] = useState<Neighborhood>();
  const [selectedSpot, setSelectedSpot] = useState<Spot>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const load = useCallback(async () => {
    setLoadError(undefined);
    try {
      const [hoods, saved] = await Promise.all([loadNeighborhoods(), loadCheckIns()]);
      setNeighborhoods(hoods);
      setCheckIns(saved);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Only show deals that were re-checked in the last 60 days.
  const spots = useMemo(() => SPOTS.filter((s) => isFresh(s)), []);

  // Which neighborhood each spot sits in, worked out from the shapes.
  const spotHood = useMemo(() => {
    const m = new Map<string, Neighborhood>();
    for (const s of spots) {
      const n = findNeighborhood(s, neighborhoods);
      if (n) m.set(s.id, n);
    }
    return m;
  }, [spots, neighborhoods]);

  const levels = useMemo(() => {
    const byHood = new Map<string, CheckIn[]>();
    for (const c of checkIns) {
      byHood.set(c.neighborhoodCode, [...(byHood.get(c.neighborhoodCode) ?? []), c]);
    }
    const m = new Map<string, Level>();
    for (const [code, list] of byHood) m.set(code, levelFor(list));
    return m;
  }, [checkIns]);

  const recordCheckIn = async (spot: Spot) => {
    const hood = spotHood.get(spot.id);
    if (!hood) {
      setMessage("Couldn't match this spot to a neighborhood.");
      return;
    }
    const today = new Date().toDateString();
    if (checkIns.some((c) => c.spotId === spot.id && new Date(c.at).toDateString() === today)) {
      setMessage('Already checked in here today. Come back another day!');
      return;
    }
    const next: CheckIn[] = [
      ...checkIns,
      {
        spotId: spot.id,
        neighborhoodCode: hood.code,
        category: spot.category,
        pricePaid: spot.price,
        at: new Date().toISOString(),
      },
    ];
    setCheckIns(next);
    await saveCheckIns(next);
    setMessage(`Checked in! ${hood.name} is now ${levelFor(next.filter((c) => c.neighborhoodCode === hood.code))}.`);
  };

  // One-time location check: we read your position once, right now, and
  // never track you in the background.
  const checkIn = async (spot: Spot) => {
    setBusy(true);
    setMessage(undefined);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setMessage('Location permission is needed to confirm you are at the spot.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const meters = distanceMeters(pos.coords, spot);
      if (meters > CHECK_IN_RADIUS_M) {
        setMessage(
          `You're about ${formatDistance(meters)} away. Get within ${CHECK_IN_RADIUS_M} m to check in.`,
        );
        return;
      }
      await recordCheckIn(spot);
    } catch (e) {
      setMessage(`Couldn't get your location: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  const closeCards = () => {
    setSelectedHood(undefined);
    setSelectedSpot(undefined);
    setMessage(undefined);
  };

  const outings = checkIns.length;
  const spent = checkIns.reduce((sum, c) => sum + c.pricePaid, 0);

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={NYC_REGION}
        provider={USE_GOOGLE_MAPS_ON_IOS ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        toolbarEnabled={false}
      >
        {neighborhoods.map((n) => (
          <NeighborhoodShape
            key={n.code}
            neighborhood={n}
            level={levels.get(n.code) ?? 'unvisited'}
            onPress={() => {
              setSelectedSpot(undefined);
              setMessage(undefined);
              setSelectedHood(n);
            }}
          />
        ))}
        {spots.map((s) => (
          <Marker
            key={s.id}
            coordinate={s}
            title={s.name}
            tracksViewChanges={false}
            onPress={() => {
              setSelectedHood(undefined);
              setMessage(undefined);
              setSelectedSpot(s);
            }}
          />
        ))}
      </MapView>

      <SafeAreaView style={styles.overlay} pointerEvents="box-none" edges={['top', 'bottom']}>
        {neighborhoods.length > 0 && (
          <ProgressHeader
            neighborhoods={neighborhoods}
            levels={levels}
            outings={outings}
            spent={spent}
          />
        )}

        {neighborhoods.length === 0 && !loadError && (
          <View style={styles.status}>
            <ActivityIndicator />
            <Text style={styles.statusText}>Loading NYC neighborhoods…</Text>
          </View>
        )}
        {loadError && (
          <View style={styles.status}>
            <Text style={styles.statusText}>Couldn't load neighborhoods: {loadError}</Text>
            <Pressable
              onPress={async () => {
                await clearNeighborhoodCache();
                load();
              }}
            >
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.spacer} pointerEvents="none" />

        {selectedSpot && (
          <SpotCard
            spot={selectedSpot}
            neighborhoodName={spotHood.get(selectedSpot.id)?.name}
            busy={busy}
            message={message}
            onCheckIn={() => checkIn(selectedSpot)}
            onTestCheckIn={__DEV__ ? () => recordCheckIn(selectedSpot) : undefined}
            onClose={closeCards}
          />
        )}
        {selectedHood && !selectedSpot && (
          <NeighborhoodCard
            neighborhood={selectedHood}
            level={levels.get(selectedHood.code) ?? 'unvisited'}
            checkInCount={checkIns.filter((c) => c.neighborhoodCode === selectedHood.code).length}
            spots={spots.filter((s) => spotHood.get(s.id)?.code === selectedHood.code)}
            onSelectSpot={(s) => {
              setSelectedHood(undefined);
              setSelectedSpot(s);
            }}
            onClose={closeCards}
          />
        )}
      </SafeAreaView>
      <StatusBar style="dark" />
    </View>
  );
}

// memo: a neighborhood only redraws when its own level changes, which keeps
// the map smooth with ~260 shapes on screen.
const NeighborhoodShape = memo(
  function NeighborhoodShape({
    neighborhood,
    level,
    onPress,
  }: {
    neighborhood: Neighborhood;
    level: Level;
    onPress: () => void;
  }) {
    return (
      <>
        {neighborhood.shapes.map((shape, i) => (
          <Polygon
            key={i}
            coordinates={shape.outer}
            holes={shape.holes.length ? shape.holes : undefined}
            fillColor={fillColor(neighborhood.borough, level)}
            strokeColor={strokeColor(neighborhood.borough, level)}
            strokeWidth={strokeWidth(level)}
            tappable
            onPress={onPress}
          />
        ))}
      </>
    );
  },
  (a, b) => a.neighborhood === b.neighborhood && a.level === b.level,
);

function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, padding: 12 },
  spacer: { flex: 1 },
  status: {
    marginTop: 12,
    alignSelf: 'center',
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  statusText: { marginTop: 6, color: '#333' },
  retry: { marginTop: 8, color: '#2E86AB', fontWeight: '700' },
});

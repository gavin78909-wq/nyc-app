import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Neighborhood } from '../lib/neighborhoods';
import { LEVEL_LABEL, Level } from '../lib/levels';
import { CATEGORY_LABEL, Spot } from '../data/spots';

export function NeighborhoodCard({
  neighborhood,
  level,
  checkInCount,
  spots,
  onSelectSpot,
  onClose,
}: {
  neighborhood: Neighborhood;
  level: Level;
  checkInCount: number;
  spots: Spot[];
  onSelectSpot: (s: Spot) => void;
  onClose: () => void;
}) {
  return (
    <Card onClose={onClose}>
      <Text style={styles.title}>{neighborhood.name}</Text>
      <Text style={styles.meta}>
        {neighborhood.borough} · {LEVEL_LABEL[level]} · {checkInCount}{' '}
        {checkInCount === 1 ? 'check-in' : 'check-ins'}
      </Text>
      {neighborhood.type !== '0' && (
        <Text style={styles.note}>Park, airport or other special area</Text>
      )}
      {spots.length === 0 ? (
        <Text style={styles.body}>No cheap spots here yet.</Text>
      ) : (
        spots.map((s) => (
          <Pressable key={s.id} onPress={() => onSelectSpot(s)} style={styles.spotRow}>
            <Text style={styles.spotName}>{s.name}</Text>
            <Text style={styles.meta}>
              {CATEGORY_LABEL[s.category]} · {s.price === 0 ? 'Free' : `$${s.price}`}
            </Text>
          </Pressable>
        ))
      )}
    </Card>
  );
}

export function SpotCard({
  spot,
  neighborhoodName,
  busy,
  message,
  onCheckIn,
  onTestCheckIn,
  onClose,
}: {
  spot: Spot;
  neighborhoodName?: string;
  busy: boolean;
  message?: string;
  onCheckIn: () => void;
  onTestCheckIn?: () => void;
  onClose: () => void;
}) {
  return (
    <Card onClose={onClose}>
      <Text style={styles.title}>{spot.name}</Text>
      <Text style={styles.meta}>
        {CATEGORY_LABEL[spot.category]}
        {neighborhoodName ? ` · ${neighborhoodName}` : ''}
      </Text>
      <Text style={styles.body}>
        {spot.deal} · {spot.price === 0 ? 'Free' : `$${spot.price}`}
      </Text>
      <Text style={styles.body}>{spot.when}</Text>
      <Pressable onPress={() => Linking.openURL(spot.sourceUrl)}>
        <Text style={styles.link}>
          Source: {spot.sourceName} (checked {spot.lastChecked})
        </Text>
      </Pressable>

      <Pressable
        style={[styles.button, busy && styles.buttonDisabled]}
        disabled={busy}
        onPress={onCheckIn}
      >
        <Text style={styles.buttonText}>{busy ? 'Checking your location…' : "I'm here"}</Text>
      </Pressable>
      {onTestCheckIn && (
        <Pressable onPress={onTestCheckIn} disabled={busy}>
          <Text style={styles.testLink}>Test check-in (skips the distance check, dev only)</Text>
        </Pressable>
      )}
      {message && <Text style={styles.message}>{message}</Text>}
    </Card>
  );
}

function Card({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <View style={styles.card}>
      <Pressable onPress={onClose} style={styles.close} hitSlop={12}>
        <Text style={styles.closeText}>✕</Text>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
    elevation: 6,
  },
  close: { position: 'absolute', right: 12, top: 10, zIndex: 1 },
  closeText: { fontSize: 18, color: '#888' },
  title: { fontSize: 19, fontWeight: '700', color: '#111', marginRight: 24 },
  meta: { fontSize: 13, color: '#666', marginTop: 2 },
  note: { fontSize: 12, color: '#999', marginTop: 4, fontStyle: 'italic' },
  body: { fontSize: 15, color: '#222', marginTop: 8 },
  link: { fontSize: 13, color: '#2E86AB', marginTop: 8, textDecorationLine: 'underline' },
  spotRow: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#ddd', marginTop: 8 },
  spotName: { fontSize: 15, fontWeight: '600', color: '#222' },
  button: {
    backgroundColor: '#111',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: 'white', fontSize: 16, fontWeight: '700' },
  testLink: { fontSize: 12, color: '#999', textAlign: 'center', marginTop: 10 },
  message: { fontSize: 14, color: '#333', marginTop: 10, textAlign: 'center' },
});

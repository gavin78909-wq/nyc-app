// What bars look like on a map.

import { StyleSheet, Text, View } from 'react-native';
import { F } from '../theme';

/** Marker anchors. Apple Maps ignores `anchor` and centers the pin, so it also needs lifting by half its height. */
export const CENTER = { x: 0.5, y: 0.5 };
export const BOTTOM = { x: 0.5, y: 1 };
export const PIN_UP = { x: 0, y: -14 };
export const BIG_PIN_UP = { x: 0, y: -18 };

/** "$4", or "$4 beer" on the bar you picked. `edge` separates it from the pins behind it. */
export function PricePin({ label, bg, fg, edge, big }: { label: string; bg: string; fg: string; edge: string; big?: boolean }) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.pin, big && styles.big, { backgroundColor: bg, borderColor: edge }]}>
        <Text style={[styles.text, big && { fontSize: 20, lineHeight: 24 }, { color: fg }]} allowFontScaling={false}>
          {label}
        </Text>
      </View>
      <View style={[styles.tail, { borderTopColor: bg }]} />
    </View>
  );
}

/** Small dot with a bigger area to tap. A bar that's on glows, like a lit window. */
export function Dot({ color, ring, size, glow }: { color: string; ring: string; size: number; glow?: boolean }) {
  return (
    <View style={styles.dotHit}>
      {glow && <View style={[styles.glow, { backgroundColor: color }]} />}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderWidth: 1.5, borderColor: ring }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  pin: { minWidth: 32, alignItems: 'center', paddingHorizontal: 6, borderRadius: 7, borderWidth: 1.5 },
  big: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 9 },
  text: { fontFamily: F.bold, fontSize: 17, lineHeight: 21 },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1.5,
  },
  glow: { position: 'absolute', width: 22, height: 22, borderRadius: 11, opacity: 0.28 },
  dotHit: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});

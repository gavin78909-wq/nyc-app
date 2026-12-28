// The price block in the list. Same colors as the pins on the map.

import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';

export type PriceTone = 'super' | 'on' | 'off';

export const TONE: Record<PriceTone, { bg: string; fg: string }> = {
  super: { bg: C.orange, fg: C.onOrange },
  on: { bg: C.blue, fg: C.white },
  off: { bg: C.raised, fg: C.ink },
};

export function PriceTag({ price, tone }: { price: string; tone: PriceTone }) {
  const t = TONE[tone];
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }]}>
      <Text style={[styles.text, { color: t.fg }, price.length > 3 && { fontSize: 20 }]} maxFontSizeMultiplier={1.2}>
        {price}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { width: 48, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: F.bold, fontSize: 25 },
});

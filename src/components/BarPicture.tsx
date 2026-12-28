// A bar as a small square: its own photo, or its price when there isn't one.
// Never a stand-in picture.

import { Image, StyleSheet, Text, View } from 'react-native';
import { keptPhoto } from '../lib/photos';
import { F } from '../theme';
import { PriceTone, TONE } from './PriceTag';

type Props = { id: string; price: string; tone: PriceTone; size: number; radius?: number };

export function BarPicture({ id, price, tone, size, radius = 14 }: Props) {
  const photo = keptPhoto(id);
  const box = { width: size, height: size, borderRadius: radius };
  if (photo) return <Image source={photo.small} style={box} resizeMode="cover" />;
  const t = TONE[tone];
  return (
    <View style={[box, styles.block, { backgroundColor: t.bg }]}>
      <Text style={[styles.price, { color: t.fg, fontSize: size * (price.length > 3 ? 0.34 : 0.5), lineHeight: size * 0.6 }]} allowFontScaling={false}>
        {price || 'Deal'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', justifyContent: 'center' },
  price: { fontFamily: F.bold },
});

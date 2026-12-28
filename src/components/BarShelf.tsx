// A row of bars under the time slider, before you pull up the whole list.

import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, Place } from '../data/deals';
import { formatPrice, formatTime, tierFor } from '../lib/deals';
import { keptPhoto } from '../lib/photos';
import type { BarRow } from '../lib/rows';
import { C, F } from '../theme';
import { startWords } from './BarCard';
import { BarPicture } from './BarPicture';
import { TONE } from './PriceTag';

export const BAR_SHELF_H = 112;
const PIC = 100;

export function BarShelf({ rows, at, onPress }: { rows: BarRow[]; at: Date; onPress: (p: Place) => void }) {
  return (
    <FlatList
      horizontal
      data={rows}
      keyExtractor={(r) => r.place.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.shelf}
      initialNumToRender={3}
      renderItem={({ item: r }) => {
        const isSuper = !!r.endsAt && tierFor(r.best) === 'steal';
        const tone = !r.endsAt ? 'off' : isSuper ? 'super' : 'on';
        const price = formatPrice(r.best);
        const time = r.endsAt ? `Until ${formatTime(r.endsAt)}` : startWords(r.startsAt, at);
        return (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && { backgroundColor: C.fill }]}
            onPress={() => onPress(r.place)}
            accessibilityRole="button"
            accessibilityLabel={`${r.place.name}, ${AREA_LABEL[r.place.area]}. ${price} ${r.best.label}. ${time}`}
          >
            <BarPicture id={r.place.id} price={price} tone={tone} size={PIC} radius={0} />
            <View style={styles.words}>
              <View style={styles.line}>
                {/* Without a photo, the price is already the picture. */}
                {!!keptPhoto(r.place.id) && !!price && (
                  <View style={[styles.price, { backgroundColor: TONE[tone].bg }]}>
                    <Text style={[styles.priceText, { color: TONE[tone].fg }]} allowFontScaling={false}>
                      {price}
                    </Text>
                  </View>
                )}
                <Text style={[styles.kind, { color: isSuper ? C.orangeText : C.link }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                  {isSuper ? 'Super deal' : r.endsAt ? 'On now' : 'Next'}
                </Text>
              </View>
              <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {r.place.name}
              </Text>
              <Text style={styles.sub} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {time}, {AREA_LABEL[r.place.area]}
              </Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  shelf: { paddingHorizontal: 16, gap: 10 },
  card: { width: 286, height: PIC, flexDirection: 'row', borderRadius: 16, overflow: 'hidden', backgroundColor: C.card },
  words: { flex: 1, justifyContent: 'center', paddingHorizontal: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  price: { borderRadius: 7, paddingHorizontal: 7 },
  priceText: { fontFamily: F.bold, fontSize: 21, lineHeight: 26 },
  kind: { fontSize: 13, fontWeight: '600' },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '700', color: C.ink, marginTop: 3 },
  sub: { fontSize: 14, lineHeight: 18, color: C.muted },
});

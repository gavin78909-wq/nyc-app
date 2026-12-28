// A bar in a list: its own photo with the price on it, or just the price, then
// when the deal runs and what's cheap.

import { memo, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, Place } from '../data/deals';
import { formatDuration, formatPrice, formatTime, isCheapDrink, itemScore, itemsOn, soldAt, tierFor } from '../lib/deals';
import { keepsPhotoRoom, usePhoto } from '../lib/photos';
import type { BarRow, Travel } from '../lib/rows';
import { C, F, floating, resting } from '../theme';
import { BarPicture } from './BarPicture';
import { TONE } from './PriceTag';
import { RoundButton } from './ui';

type Props = {
  row: BarRow;
  /** Today, for "tomorrow" and "Thu". */
  at: Date;
  onPress: (p: Place) => void;
  planned: boolean;
  onPlan: (id: string) => void;
  /** Photos cost money, so only load them for cards people will see. */
  wantPhoto?: boolean;
  priceMayBeOld?: boolean;
  /** Less photo, for the card over the map. */
  short?: boolean;
};

export const BarCard = memo(function BarCard({ row, at, onPress, planned, onPlan, wantPhoto = true, priceMayBeOld, short }: Props) {
  const { place, best, startsAt, endsAt } = row;
  const { photo, loading } = usePhoto(place, wantPhoto);
  // The card's shape is settled before the photo comes, so the list never jumps.
  const room = keepsPhotoRoom(place.id, !!photo || loading);
  // A photo that arrives late fades in over the price. One that's already here just shows.
  const shown = useRef(new Animated.Value(photo ? 1 : 0)).current;
  const isSuper = tierFor(best) === 'steal';
  const toneName = !endsAt ? 'off' : isSuper ? 'super' : 'on';
  const tone = TONE[toneName];
  const endsSoon = endsAt && endsAt.getTime() - at.getTime() <= 30 * 60000;
  const rest = itemsOn(place, startsAt)
    .filter((i) => i !== best && isCheapDrink(i) && soldAt(i, endsAt ? at : startsAt))
    .sort((a, b) => itemScore(a) - itemScore(b))
    .slice(0, 2);
  const travel = travelWords(row);

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => onPress(place)}
        style={({ pressed }) => pressed && { opacity: 0.85 }}
        accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${AREA_LABEL[place.area]}. ${formatPrice(best)} ${best.label}. ${timeWords(row, at)}`}
      >
        {room && (
          <View style={[styles.top, short && { height: 140 }]}>
            <Text style={[styles.bigPrice, isSuper && !!endsAt && { color: C.orangeText }]} maxFontSizeMultiplier={1.1}>
              {formatPrice(best) || 'Deal'}
            </Text>
            {photo && (
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
                <Animated.Image
                  source={photo.card}
                  style={styles.photo}
                  resizeMode="cover"
                  onLoad={() => Animated.timing(shown, { toValue: 1, duration: 220, useNativeDriver: true }).start()}
                />
                {!!photo.credit && (
                  <Text style={styles.credit} numberOfLines={1}>
                    Photo: {photo.credit}
                  </Text>
                )}
                <View style={[styles.priceChip, { backgroundColor: tone.bg }]}>
                  <Text style={[styles.priceChipText, { color: tone.fg }]}>{formatPrice(best)}</Text>
                </View>
              </Animated.View>
            )}
          </View>
        )}

        <View style={[styles.body, !room && styles.bodyRow]}>
          {!room && <BarPicture id={place.id} price={formatPrice(best)} tone={toneName} size={76} />}
          <View style={{ flex: 1 }}>
            <View style={[styles.line, !room && { paddingRight: 46 }]}>
              <Text style={styles.name} numberOfLines={1}>
                {place.name}
              </Text>
              {!!room && !!travel && <Text style={styles.travel}>{travel}</Text>}
            </View>
            <Text style={[styles.area, !room && { paddingRight: 46 }]} numberOfLines={1}>
              {[AREA_LABEL[place.area], !room && travel, priceMayBeOld && 'price may be old'].filter(Boolean).join(', ')}
            </Text>
            <View style={styles.when}>
              {endsAt && <Text style={[styles.kind, { color: isSuper ? C.orangeText : C.link }]}>{isSuper ? 'Super deal' : 'On now'}</Text>}
              <Text style={[styles.time, endsSoon && { color: C.warnText }]}>{timeWords(row, at)}</Text>
            </View>
            {/* Without a photo, its price is already the picture. */}
            {!room && (
              <Text style={styles.lead} numberOfLines={2}>
                {best.label}
              </Text>
            )}
            {(room ? [best, ...rest] : rest).map((i) => (
              <View key={i.label} style={styles.item}>
                <Text style={styles.itemPrice}>{formatPrice(i)}</Text>
                <Text style={styles.itemLabel} numberOfLines={1}>
                  {i.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Pressable>
      <View style={styles.add}>
        <RoundButton
          icon={planned ? 'check' : 'plus'}
          name={planned ? `Remove ${place.name} from your plan` : `Add ${place.name} to your plan`}
          onPress={() => onPlan(place.id)}
          size={38}
          color={C.white}
          bg={planned ? C.blue : room ? 'rgba(10,16,23,0.72)' : C.fill}
          selected={planned}
        />
      </View>
    </View>
  );
});

function timeWords({ startsAt, endsAt }: BarRow, at: Date) {
  return endsAt ? `Until ${formatTime(endsAt)}` : startWords(startsAt, at);
}

export function travelWords(t: Travel) {
  if (t.walkMin !== undefined && (t.walkMin <= 15 || t.walkMin <= (t.transitMin ?? Infinity))) return `${formatDuration(t.walkMin)} walk`;
  if (t.transitMin !== undefined) return `${formatDuration(t.transitMin)} away`;
  return '';
}

/** "From 4 PM", "From 4 PM tomorrow", "From 4 PM Thu". */
export function startWords(start: Date, at: Date) {
  const day = new Date(at);
  if (start.toDateString() === day.toDateString()) return `From ${formatTime(start)}`;
  day.setDate(day.getDate() + 1);
  if (start.toDateString() === day.toDateString()) return `From ${formatTime(start)} tomorrow`;
  return `From ${formatTime(start)} ${start.toLocaleDateString('en-US', { weekday: 'short' })}`;
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 18, ...resting },
  top: { height: 196, borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden', backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  bigPrice: { fontFamily: F.bold, fontSize: 84, lineHeight: 96, color: C.ink },
  photo: { width: '100%', height: '100%' },
  priceChip: { position: 'absolute', left: 12, top: 12, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  priceChipText: { fontFamily: F.bold, fontSize: 26, lineHeight: 32 },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    maxWidth: '70%',
    fontSize: 11,
    color: C.white,
    backgroundColor: 'rgba(10,16,23,0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  add: { position: 'absolute', top: 12, right: 10, borderRadius: 19, ...floating },
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
  bodyRow: { flexDirection: 'row', gap: 14, paddingTop: 14, paddingLeft: 14 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  name: { flex: 1, fontSize: 18, fontWeight: '700', color: C.ink },
  travel: { fontSize: 14, color: C.muted },
  area: { fontSize: 14, color: C.muted, marginTop: 1 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 7, marginBottom: 2 },
  kind: { fontSize: 14, fontWeight: '700' },
  time: { fontSize: 14, fontWeight: '600', color: C.text },
  lead: { fontSize: 16, lineHeight: 21, fontWeight: '600', color: C.ink, marginTop: 3 },
  item: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 },
  itemPrice: { fontFamily: F.bold, fontSize: 19, lineHeight: 23, color: C.ink, minWidth: 34 },
  itemLabel: { flex: 1, fontSize: 15, color: C.text },
});

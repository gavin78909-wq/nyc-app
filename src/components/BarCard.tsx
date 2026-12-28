// A bar in a list: its photo (or its price, big), when the deal runs, and
// what's cheap.

import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, Place } from '../data/deals';
import { formatDuration, formatPrice, formatTime, isCheapDrink, itemScore, itemsOn, soldAt, tierFor } from '../lib/deals';
import { usePhoto } from '../lib/photos';
import type { BarRow, Travel } from '../lib/rows';
import { C, F, floating, resting } from '../theme';
import { Pint } from './Pint';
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
};

export const BarCard = memo(function BarCard({ row, at, onPress, planned, onPlan, wantPhoto = true, priceMayBeOld }: Props) {
  const { place, best, startsAt, endsAt } = row;
  const photo = usePhoto(place, wantPhoto);
  const isSuper = tierFor(best) === 'steal';
  const tone = !endsAt ? { bg: C.ink, fg: C.white } : TONE[isSuper ? 'super' : 'on'];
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
        <View style={[styles.top, { backgroundColor: tone.bg }]}>
          {photo ? (
            <>
              <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              {!!photo.author && (
                <Text style={styles.credit} numberOfLines={1}>
                  Photo: {photo.author}
                </Text>
              )}
              <View style={[styles.priceChip, { backgroundColor: tone.bg }]}>
                <Text style={[styles.priceChipText, { color: tone.fg }]}>{formatPrice(best)}</Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.art} pointerEvents="none">
                <Pint
                  size={132}
                  level={row.left}
                  beer={isSuper && endsAt ? C.white : C.orange}
                  foam={isSuper && endsAt ? C.ink : C.white}
                  glass={isSuper && endsAt ? 'rgba(20,32,43,0.55)' : undefined}
                />
              </View>
              <Text style={[styles.price, { color: tone.fg }]} maxFontSizeMultiplier={1.1}>
                {formatPrice(best)}
              </Text>
              <Text style={[styles.drink, { color: tone.fg }]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                {best.label}
              </Text>
            </>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.line}>
            <Text style={styles.name} numberOfLines={1}>
              {place.name}
            </Text>
            {!!travel && <Text style={styles.travel}>{travel}</Text>}
          </View>
          <Text style={styles.area} numberOfLines={1}>
            {AREA_LABEL[place.area]}
            {priceMayBeOld && ' · Price may be old'}
          </Text>
          <View style={styles.badges}>
            {endsAt && (
              <View style={[styles.badge, { backgroundColor: isSuper ? C.orange : C.blueSoft }]}>
                <Text style={[styles.badgeText, { color: isSuper ? C.ink : C.blue }]}>{isSuper ? 'Super deal' : 'On now'}</Text>
              </View>
            )}
            <Text style={[styles.time, endsSoon && { color: C.warnText }]}>{timeWords(row, at)}</Text>
          </View>
          {(photo ? [best, ...rest] : rest).map((i) => (
            <View key={i.label} style={styles.item}>
              <Text style={styles.itemPrice}>{formatPrice(i)}</Text>
              <Text style={styles.itemLabel} numberOfLines={1}>
                {i.label}
              </Text>
            </View>
          ))}
        </View>
      </Pressable>
      <View style={styles.add}>
        <RoundButton
          icon={planned ? 'check' : 'plus'}
          name={planned ? `Remove ${place.name} from your plan` : `Add ${place.name} to your plan`}
          onPress={() => onPlan(place.id)}
          size={38}
          color={planned ? C.white : C.ink}
          bg={planned ? C.ink : C.white}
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
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, ...resting },
  top: { height: 122, borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden', justifyContent: 'center', paddingLeft: 16 },
  art: { position: 'absolute', right: 52, top: 4 },
  price: { fontFamily: F.bold, fontSize: 68, lineHeight: 68 },
  drink: { fontSize: 16, lineHeight: 19, fontWeight: '600', marginTop: -2, maxWidth: '52%' },
  priceChip: { position: 'absolute', left: 12, top: 12, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  priceChipText: { fontFamily: F.bold, fontSize: 26, lineHeight: 32 },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    maxWidth: '70%',
    fontSize: 11,
    color: C.white,
    backgroundColor: 'rgba(20,32,43,0.6)',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  add: { position: 'absolute', top: 10, right: 10, borderRadius: 19, ...floating },
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  name: { flex: 1, fontSize: 18, fontWeight: '700', color: C.ink },
  travel: { fontSize: 14, color: C.muted },
  area: { fontSize: 14, color: C.muted, marginTop: 1 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9, marginBottom: 2 },
  badge: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 13, fontWeight: '700' },
  time: { fontSize: 14, fontWeight: '600', color: C.text },
  item: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 },
  itemPrice: { fontFamily: F.bold, fontSize: 19, lineHeight: 23, color: C.ink, minWidth: 34 },
  itemLabel: { flex: 1, fontSize: 15, color: C.text },
});

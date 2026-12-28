// One stop on the plan: when you'd get there, what to order, and how long it
// stays cheap. In edit mode it can move or go.

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL } from '../data/deals';
import { formatDuration, formatPrice, formatTime, tierFor } from '../lib/deals';
import type { PlanStop } from '../lib/plan';
import { C } from '../theme';
import { BarPicture } from './BarPicture';
import { RoundButton } from './ui';

/** "8 min walk", or the train when it's far. */
export const hopWords = (h: { min: number; walk: boolean }) => `${formatDuration(h.min)} ${h.walk ? 'walk' : 'by transit'}`;

type Props = {
  stop: PlanStop;
  number: number;
  /** The night has moved past it. */
  over: boolean;
  editing: boolean;
  onOpen: () => void;
  onSwap: () => void;
  onRemove: () => void;
  /** Missing when it's already first. */
  onEarlier?: () => void;
};

export function PlanStopRow({ stop, number, over, editing, onOpen, onSwap, onRemove, onEarlier }: Props) {
  const { place, best, until, arrive, ended } = stop;
  const price = best ? formatPrice(best) : '';
  const miss = !best && (ended && ended <= arrive ? `Its deal ends at ${formatTime(ended)}, before you'd get there` : 'No deal there that night');
  return (
    <View style={styles.stop}>
      <Pressable
        style={styles.main}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Stop ${number}, ${place.name}, at ${formatTime(arrive)}. ${best ? `${price} ${best.label} until ${formatTime(until!)}` : miss}`}
      >
        <BarPicture id={place.id} price={best ? price : 'None'} tone={!best || over ? 'off' : tierFor(best) === 'steal' ? 'super' : 'on'} size={84} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.time, over && { color: C.muted }]}>{formatTime(arrive)}</Text>
          <Text style={styles.name} numberOfLines={2}>
            {place.name}
          </Text>
          {best ? (
            <Text style={styles.sub} numberOfLines={2}>
              {price} {best.label}, until {formatTime(until!)}
            </Text>
          ) : (
            <Text style={[styles.sub, { color: C.warnText }]}>{miss}</Text>
          )}
          <Text style={styles.sub} numberOfLines={1}>
            {AREA_LABEL[place.area]}
          </Text>
        </View>
      </Pressable>
      {editing ? (
        <View style={styles.tools}>
          {onEarlier && <RoundButton icon="up" name={`Move ${place.name} earlier`} size={36} bg={C.fill} onPress={onEarlier} />}
          <RoundButton icon="close" name={`Remove ${place.name}`} size={36} bg={C.fill} onPress={onRemove} />
        </View>
      ) : (
        <RoundButton icon="swap" name={`Swap ${place.name} for another bar`} size={38} bg={C.fill} color={C.link} onPress={onSwap} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stop: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 10 },
  tools: { flexDirection: 'row', gap: 10 },
  time: { fontSize: 15, fontWeight: '700', color: C.link },
  name: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 1 },
  sub: { fontSize: 14, lineHeight: 19, color: C.muted, marginTop: 1 },
});

// Pick a bar for one stop of the plan: only ones with something cheap at the
// time you'd get there, cheapest and closest first.

import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, Place } from '../data/deals';
import { formatPrice, formatTime, searchable, tierFor } from '../lib/deals';
import type { Option } from '../lib/plan';
import { C } from '../theme';
import { BarPicture } from './BarPicture';
import { Icon } from './Icon';
import { ListModal } from './ListModal';
import { hopWords } from './PlanStopRow';

type Props = {
  title: string;
  sub: string;
  options: Option[];
  onPick: (p: Place) => void;
  onClose: () => void;
};

/** More than anyone scrolls through. Search still looks at all of them. */
const MOST = 60;

export function StopPicker({ title, sub, options, onPick, onClose }: Props) {
  const words = useMemo(
    () => new Map(options.map((o) => [o.place.id, searchable([o.place.name, AREA_LABEL[o.place.area], o.best!.label, o.best!.kind].join(' '))])),
    [options],
  );
  return (
    <ListModal
      title={title}
      sub={sub}
      placeholder="Bar, area or drink"
      find={(query) => {
        const q = searchable(query);
        return (q ? options.filter((o) => words.get(o.place.id)!.includes(q)) : options).slice(0, MOST);
      }}
      keyOf={(o) => o.place.id}
      none={(q) => (q ? `No bar with a cheap drink on by then matches "${q}".` : 'Nothing cheap is on by then. Try an earlier start.')}
      onClose={onClose}
      render={(o) => (
        <Pressable
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          onPress={() => onPick(o.place)}
          accessibilityRole="button"
          accessibilityLabel={`Pick ${o.place.name}. ${formatPrice(o.best!)} ${o.best!.label}, until ${formatTime(o.until!)}`}
        >
          <BarPicture id={o.place.id} price={formatPrice(o.best!)} tone={tierFor(o.best!) === 'steal' ? 'super' : 'on'} size={60} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {o.place.name}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {formatPrice(o.best!)} {o.best!.label}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {[o.hop && hopWords(o.hop), AREA_LABEL[o.place.area], `until ${formatTime(o.until!)}`].filter(Boolean).join(', ')}
            </Text>
          </View>
          <Icon name="plus" size={22} color={C.link} />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  name: { fontSize: 17, fontWeight: '700', color: C.ink },
  sub: { fontSize: 14, lineHeight: 19, color: C.muted },
});

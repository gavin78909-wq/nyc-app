// Small pieces every tab uses: page titles, segments, round buttons, rows.

import { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, floating } from '../theme';
import { Icon, IconName } from './Icon';

/** Title band at the top of Plan, Rewards and Profile. */
export function PageHeader({ title, right, children }: { title: string; right?: ReactNode; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top + 14 }]}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

type SegmentsProps<T extends string> = { options: { key: T; label: string }[]; value: T; onChange: (k: T) => void };

export function Segments<T extends string>({ options, value, onChange }: SegmentsProps<T>) {
  return (
    <View style={styles.segments}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[styles.segment, on && styles.segmentOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.segmentText, on && { color: C.blue }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type RoundProps = {
  icon: IconName;
  name: string;
  onPress: () => void;
  size?: number;
  color?: string;
  fill?: string;
  bg?: string;
  selected?: boolean;
};

export function RoundButton({ icon, name, onPress, size = 40, color = C.ink, fill, bg = C.white, selected }: RoundProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        pressed && { opacity: 0.7 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={selected === undefined ? undefined : { selected }}
    >
      <Icon name={icon} size={size * 0.5} color={color} fill={fill} weight={2.25} />
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.card, style]}>{children}</View>
);

export const Section = ({ children, right }: { children: string; right?: string }) => (
  <View style={styles.section}>
    <Text style={styles.sectionText} accessibilityRole="header">
      {children}
    </Text>
    {!!right && <Text style={styles.sectionRight}>{right}</Text>}
  </View>
);

type RowProps = { icon: IconName; label: string; sub?: string; right?: ReactNode; onPress?: () => void; color?: string; last?: boolean };

/** One line in a card: icon, words, and an arrow or switch. */
export function Row({ icon, label, sub, right, onPress, color = C.ink, last }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.fill }]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <Icon name={icon} size={21} color={color === C.ink ? C.blue : color} />
      <View style={[styles.rowBody, last && { borderBottomWidth: 0 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowLabel, { color }]}>{label}</Text>
          {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
        </View>
        {right ?? (onPress && <Icon name="right" size={18} color={C.off} />)}
      </View>
    </Pressable>
  );
}

/** What a tab shows before there's anything in it. */
export function Empty({
  icon,
  art,
  title,
  lines,
  children,
}: {
  icon?: IconName;
  /** A drawing to show instead of the icon. */
  art?: ReactNode;
  title: string;
  lines: [IconName, string][];
  children?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      {art}
      {icon && (
        <View style={styles.emptyIcon}>
          <Icon name={icon} size={36} color={C.blue} />
        </View>
      )}
      <Text style={styles.emptyTitle}>{title}</Text>
      <View style={{ gap: 14, marginVertical: 22 }}>
        {lines.map(([i, text]) => (
          <View key={text} style={styles.emptyLine}>
            <Icon name={i} size={21} color={C.blue} />
            <Text style={styles.emptyText}>{text}</Text>
          </View>
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: C.white, paddingHorizontal: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50, paddingBottom: 6 },
  title: { fontFamily: F.bold, fontSize: 38, lineHeight: 44, color: C.ink },
  segments: { flexDirection: 'row' },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  segmentOn: { borderBottomColor: C.blue },
  segmentText: { fontSize: 16, fontWeight: '600', color: C.muted },
  round: { alignItems: 'center', justifyContent: 'center', ...floating },
  card: { backgroundColor: C.white, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 10 },
  sectionText: { fontFamily: F.bold, fontSize: 24, lineHeight: 28, color: C.ink },
  sectionRight: { fontSize: 13, color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 14 },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingVertical: 10,
    paddingRight: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  rowLabel: { fontSize: 16, fontWeight: '500' },
  rowSub: { fontSize: 13, lineHeight: 18, color: C.muted, marginTop: 1 },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 28 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: F.bold, fontSize: 30, lineHeight: 36, color: C.ink, marginTop: 14, textAlign: 'center' },
  emptyLine: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyText: { fontSize: 16, lineHeight: 21, color: C.text, flexShrink: 1 },
});

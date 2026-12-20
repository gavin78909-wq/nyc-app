// Everything about one spot: is the deal on, the best items, how to get
// there, where the info came from, and the yes/no check.

import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, Category, Place } from '../data/deals';
import type { PlaceStats, WrongReason } from '../lib/credits';
import {
  ActiveDeal,
  TIER_COLOR,
  TIER_LABEL,
  TRAVEL_ICON,
  TravelMode,
  categoryOf,
  categoryTag,
  describeWindows,
  formatDuration,
  formatPrice,
  formatTime,
  itemScore,
  nextStart,
  nextText,
  offText,
  tierFor,
  untilText,
} from '../lib/deals';
import { isStale } from '../lib/feedCore';
import { VerifyCard } from './VerifyCard';

type Props = {
  place: Place;
  active?: ActiveDeal;
  at: Date;
  travel?: Record<TravelMode, number>;
  stats?: PlaceStats;
  alreadyVerified: boolean;
  needsSignIn: boolean;
  onSignIn: () => void;
  onVerify: (answer: 'yes' | 'no', reason?: WrongReason, details?: string) => Promise<{ earned: number }>;
  onCheckIn: () => void;
  checkInMessage?: string;
  onClose: () => void;
};

export function PlaceDetails(p: Props) {
  const { place, active, at } = p;
  const cat = categoryOf(place);
  const items = [...place.items]
    .filter((i) => !i.days || i.days.includes(at.getDay()))
    .sort((a, b) => itemScore(a, cat) - itemScore(b, cat));
  const highlight = items.slice(0, 3);
  const rest = items.slice(3);

  const minutesLeft = active ? (active.endsAt.getTime() - at.getTime()) / 60000 : 0;
  const next = active ? undefined : nextStart(place, at);
  // 90-day rule lives in feedCore (shared with the list's "Needs a check" tag).
  const stale = isStale(place, new Date()) && !(p.stats?.yes7d ?? 0);

  // What the daily refresh job found. Only one warning banner at a time:
  // users' reports first, then a changed source page, then "just old".
  const fresh = place.freshness;
  const warning =
    fresh?.status === 'reported'
      ? { title: `⚠ People say this changed${fresh.note ? `: ${fresh.note}` : '.'}` }
      : fresh?.status === 'changed'
        ? { title: '⚠ The source page changed. Prices may be different.', detail: fresh.note }
        : stale
          ? { title: `⚠ Needs a check: last confirmed ${place.lastChecked}` }
          : undefined;
  // Live stats from the app win; the job's weekly count is the fallback.
  const jobYes = (p.stats?.yes7d ?? 0) > 0 ? 0 : (fresh?.yes7d ?? 0);

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{place.name}</Text>
          <Text style={styles.meta}>
            {categoryTag(cat)} · {AREA_LABEL[place.area]}
          </Text>
        </View>
        <Pressable onPress={p.onClose} hitSlop={12} style={styles.close}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      {active ? (
        <Text style={styles.statusOn}>
          {untilText(cat, active.endsAt)}{' '}
          <Text style={styles.statusLeft}>({formatDuration(minutesLeft)} left)</Text>
        </Text>
      ) : (
        <Text style={styles.statusOff}>
          {offText(cat, at)}
          {next ? ` · ${nextText(cat)} ${next.toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(next)}` : ''}
        </Text>
      )}

      {p.travel && (
        <View style={styles.travelRow}>
          {(['transit', 'bike', 'walk'] as TravelMode[]).map((m) => (
            <Pressable key={m} style={styles.travelChip} onPress={() => openDirections(place, m)}>
              <Text style={styles.travelText}>
                {TRAVEL_ICON[m]} {formatDuration(p.travel![m])}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <Pressable style={[styles.action, styles.actionPrimary]} onPress={() => openDirections(place, 'transit')}>
          <Text style={styles.actionPrimaryText}>↗ Directions</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={p.onCheckIn}>
          <Text style={styles.actionText}>📍 I'm here</Text>
        </Pressable>
      </View>
      {p.checkInMessage && <Text style={styles.checkInMsg}>{p.checkInMessage}</Text>}

      {warning && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{warning.title}</Text>
          {!!warning.detail && <Text style={styles.bannerDetail}>{warning.detail}</Text>}
        </View>
      )}

      <Text style={styles.section}>{SECTION_TITLE[cat]}</Text>
      {highlight.map((i) => {
        const t = tierFor(i, cat);
        return (
          <View key={i.label} style={[styles.itemHi, { borderLeftColor: TIER_COLOR[t] }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemLabel}>{i.label}</Text>
              <Text style={[styles.tier, { color: TIER_COLOR[t] }]}>{TIER_LABEL[t]}</Text>
            </View>
            <Text style={styles.itemPrice}>{formatPrice(i)}</Text>
          </View>
        );
      })}
      {rest.map((i) => (
        <View key={i.label} style={styles.item}>
          <Text style={styles.itemLabelSmall}>{i.label}</Text>
          <Text style={styles.itemPriceSmall}>{formatPrice(i)}</Text>
        </View>
      ))}

      <Text style={styles.hours}>🕒 {describeWindows(place.windows)}</Text>
      {place.note && <Text style={styles.note}>ℹ️ {place.note}</Text>}
      <Text style={styles.address}>📍 {place.address}</Text>

      {(p.stats?.yes7d ?? 0) > 0 && (
        <Text style={styles.confirmed}>
          ✓ Confirmed by {p.stats!.yes7d} {p.stats!.yes7d === 1 ? 'person' : 'people'} this week
        </Text>
      )}
      {jobYes > 0 && <Text style={styles.confirmed}>👍 {jobYes} confirmed this week</Text>}
      {(p.stats?.no7d ?? 0) > 0 && fresh?.status !== 'reported' && (
        <Text style={styles.flagged}>⚠ {p.stats!.no7d} said something changed this week</Text>
      )}

      <VerifyCard
        key={place.id}
        alreadyToday={p.alreadyVerified}
        needsSignIn={p.needsSignIn}
        onSignIn={p.onSignIn}
        onSubmit={async (a, r, d) => p.onVerify(a, r, d)}
      />

      <Pressable onPress={() => Linking.openURL(place.sourceUrl)}>
        <Text style={styles.source}>
          Source: {place.sourceName} · checked {place.lastChecked}
        </Text>
      </Pressable>
      {fresh?.status === 'ok' && (
        <Text style={styles.sourceOk}>✓ Still listed on the source as of {shortDate(fresh.checkedAt)}</Text>
      )}
      {fresh?.status === 'unreachable' && (
        <Text style={styles.sourceNote}>Couldn't reach the source on {shortDate(fresh.checkedAt)}</Text>
      )}
    </ScrollView>
  );
}

const SECTION_TITLE: Record<Category, string> = {
  'happy-hour': 'Best deals',
  free: "What's free",
  'cheap-eats': 'Cheapest eats',
  'all-day': 'Cheap drinks, any time',
};

/** "Dec 10" */
function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function openDirections(place: Place, mode: TravelMode) {
  const dest = encodeURIComponent(place.address);
  if (Platform.OS === 'ios' && mode !== 'bike') {
    const flag = mode === 'transit' ? 'r' : 'w';
    Linking.openURL(`http://maps.apple.com/?daddr=${dest}&dirflg=${flag}`);
    return;
  }
  const gm = mode === 'transit' ? 'transit' : mode === 'bike' ? 'bicycling' : 'walking';
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=${gm}`);
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start' },
  name: { fontSize: 22, fontWeight: '700', color: '#202124' },
  meta: { fontSize: 14, color: '#5F6368', marginTop: 2 },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F3F4', alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 15, color: '#5F6368' },
  statusOn: { fontSize: 15, color: '#0B8043', fontWeight: '700', marginTop: 8 },
  statusLeft: { color: '#3C4043', fontWeight: '400' },
  statusOff: { fontSize: 15, color: '#C5221F', fontWeight: '600', marginTop: 8 },
  travelRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  travelChip: { borderWidth: 1, borderColor: '#DADCE0', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  travelText: { fontSize: 14, color: '#3C4043' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  action: { borderWidth: 1, borderColor: '#DADCE0', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9 },
  actionText: { color: '#1A73E8', fontWeight: '700', fontSize: 14 },
  actionPrimary: { backgroundColor: '#1A73E8', borderColor: '#1A73E8' },
  actionPrimaryText: { color: 'white', fontWeight: '700', fontSize: 14 },
  checkInMsg: { fontSize: 13, color: '#3C4043', marginTop: 8 },
  section: { fontSize: 17, fontWeight: '700', color: '#202124', marginTop: 20, marginBottom: 6 },
  itemHi: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderLeftWidth: 4,
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
  },
  itemLabel: { fontSize: 15, color: '#202124', fontWeight: '600' },
  tier: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  itemPrice: { fontSize: 18, fontWeight: '800', color: '#202124', marginLeft: 8 },
  item: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, paddingHorizontal: 4 },
  itemLabelSmall: { fontSize: 14, color: '#3C4043', flex: 1 },
  itemPriceSmall: { fontSize: 14, color: '#3C4043', fontWeight: '600' },
  hours: { fontSize: 14, color: '#3C4043', marginTop: 14 },
  note: { fontSize: 13, color: '#5F6368', marginTop: 6 },
  address: { fontSize: 14, color: '#3C4043', marginTop: 6 },
  confirmed: { fontSize: 13, color: '#0B8043', marginTop: 10, fontWeight: '600' },
  flagged: { fontSize: 13, color: '#B06000', marginTop: 6 },
  source: { fontSize: 12, color: '#1A73E8', marginTop: 14, textDecorationLine: 'underline' },
  sourceOk: { fontSize: 12, color: '#0B8043', marginTop: 4 },
  sourceNote: { fontSize: 12, color: '#80868B', marginTop: 4 },
  banner: { backgroundColor: '#FEF7E0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, marginTop: 14 },
  bannerText: { fontSize: 13, color: '#B06000', fontWeight: '600' },
  bannerDetail: { fontSize: 13, color: '#B06000', marginTop: 2 },
});

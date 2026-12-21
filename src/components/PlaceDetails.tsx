// A bar's profile: is the deal on, what it costs, when it runs, how to get
// there, where the info came from, and the yes/no check.

import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AREA_LABEL, DealItem, DealWindow, Place } from '../data/deals';
import type { PlaceStats, WrongReason } from '../lib/credits';
import {
  ActiveDeal,
  CATEGORY_LABEL,
  TravelMode,
  categoryOf,
  formatDuration,
  formatPrice,
  formatTime,
  isCheapDrink,
  itemScore,
  nextStart,
  onDay,
  shareLeft,
  tierFor,
  windowHours,
} from '../lib/deals';
import { isStale } from '../lib/feedCore';
import { C, F } from '../theme';
import type { SheetScroll } from './BottomSheet';
import { Button } from './Button';
import { startWords } from './DealList';
import { Icon } from './Icon';
import { Pint } from './Pint';
import { VerifyCard } from './VerifyCard';

type Travel = Record<TravelMode, number>;

/** Name, neighborhood and close button. Stays put while the rest scrolls. */
export function PlaceHeader({ place, onClose }: { place: Place; onClose: () => void }) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={2} accessibilityRole="header">
          {place.name}
        </Text>
        <Text style={styles.meta}>
          {AREA_LABEL[place.area]} · {CATEGORY_LABEL[categoryOf(place)]}
        </Text>
      </View>
      <CloseButton onPress={onClose} />
    </View>
  );
}

export function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
      <Icon name="close" size={18} color={C.ink} weight={2.25} />
    </Pressable>
  );
}

type ActionProps = {
  place: Place;
  travel?: Travel;
  onCheckIn: () => void;
  /** What happened with the check-in. */
  message?: string;
};

/** Heights of the pinned bar, for the sheet to make room. */
export const ACTIONS_H = 58;
export const ACTIONS_MESSAGE_H = 48;

/** Directions and check-in, pinned to the bottom of the screen. */
export function PlaceActions({ place, travel, onCheckIn, message }: ActionProps) {
  const walk = !!travel && travel.walk <= 15;
  const min = travel && formatDuration(walk ? travel.walk : travel.transit);
  return (
    <>
      {!!message && (
        <View style={styles.messageBox}>
          <Text style={styles.message} numberOfLines={2} maxFontSizeMultiplier={1.2} accessibilityLiveRegion="polite">
            {message}
          </Text>
        </View>
      )}
      <View style={styles.actions}>
        <Button
          label={min ? `Directions, ${min}` : 'Directions'}
          icon="directions"
          onPress={() => openDirections(place, walk ? 'walk' : 'transit')}
          style={{ flex: 1.5 }}
        />
        <Button label="Check in" icon="pin" kind="secondary" onPress={onCheckIn} style={{ flex: 1 }} />
      </View>
    </>
  );
}

type Props = {
  place: Place;
  active?: ActiveDeal;
  at: Date;
  travel?: Travel;
  stats?: PlaceStats;
  alreadyVerified: boolean;
  needsSignIn: boolean;
  onSignIn: () => void;
  onVerify: (answer: 'yes' | 'no', reason?: WrongReason, details?: string) => Promise<{ earned: number }>;
  scroll: SheetScroll;
};

export function PlaceDetails(p: Props) {
  const { place, active, at } = p;
  const cat = categoryOf(place);
  const next = active ? undefined : nextStart(place, at);
  // Off right now? Show the menu for the day it's next on.
  const day = active ? active.startsAt : (next ?? at);
  const items = place.items
    .filter((i) => !i.days || i.days.includes(day.getDay()))
    .sort((a, b) => itemScore(a, cat) - itemScore(b, cat));
  const cheap = items.filter(isCheapDrink);
  const rest = items.filter((i) => !isCheapDrink(i));

  // 90-day rule lives in feedCore (shared with the list).
  const stale = isStale(place, new Date()) && !(p.stats?.yes7d ?? 0);

  // What the daily refresh job found. Only one warning at a time:
  // users' reports first, then a changed source page, then "just old".
  const fresh = place.freshness;
  const warning =
    fresh?.status === 'reported'
      ? { title: `People say this changed${fresh.note ? `: ${fresh.note}` : '.'}` }
      : fresh?.status === 'changed'
        ? { title: 'The source page changed, so prices may be different.', detail: fresh.note }
        : stale
          ? { title: `Last confirmed ${longDate(place.lastChecked)}. Prices may have changed.` }
          : undefined;
  // Live stats from the app win; the job's weekly count is the fallback.
  const yes = (p.stats?.yes7d ?? 0) || (fresh?.yes7d ?? 0);
  const no = fresh?.status !== 'reported' ? (p.stats?.no7d ?? 0) : 0;

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      scrollEnabled={p.scroll.scrollEnabled}
      onScrollEndDrag={(e) => p.scroll.onDragEnd(e.nativeEvent.contentOffset.y)}
    >
      <Status active={active} next={next} at={at} allDay={cat === 'all-day'} />

      <View style={styles.menu}>
        {cheap.map((i) => (
          <MenuLine key={i.label} item={i} big sup={tierFor(i, cat) === 'steal'} />
        ))}
      </View>
      {rest.length > 0 && (
        <>
          <Text style={styles.section}>Also on the menu</Text>
          {rest.map((i) => (
            <MenuLine key={i.label} item={i} />
          ))}
        </>
      )}
      {place.note && <Text style={styles.note}>{place.note}</Text>}

      {warning && (
        <View style={styles.warning}>
          <Text style={styles.warningText}>{warning.title}</Text>
          {!!warning.detail && <Text style={styles.warningText}>{warning.detail}</Text>}
        </View>
      )}

      <Text style={styles.section}>{cat === 'all-day' ? 'Open' : 'Happy hour'}</Text>
      {place.windows.map((w, i) => (
        <HoursRow key={i} window={w} today={at} />
      ))}

      <Text style={styles.section}>Getting there</Text>
      <Text style={styles.address} selectable>
        {place.address}
      </Text>
      {p.travel && (
        <View style={styles.modes}>
          <Mode name="Walk" min={p.travel.walk} onPress={() => openDirections(place, 'walk')} />
          {/* Short hops are quicker on foot, so the train isn't offered. */}
          {p.travel.transit < p.travel.walk && <Mode name="Transit" min={p.travel.transit} onPress={() => openDirections(place, 'transit')} />}
          <Mode name="Bike" min={p.travel.bike} onPress={() => openDirections(place, 'bike')} />
        </View>
      )}

      <VerifyCard
        key={place.id}
        alreadyToday={p.alreadyVerified}
        needsSignIn={p.needsSignIn}
        onSignIn={p.onSignIn}
        onSubmit={async (a, r, d) => p.onVerify(a, r, d)}
      >
        {yes > 0 && (
          <Text style={styles.votes}>
            {yes} {yes === 1 ? 'person' : 'people'} confirmed it this week.
          </Text>
        )}
        {no > 0 && <Text style={styles.votes}>{no} said something changed this week.</Text>}
      </VerifyCard>

      <Pressable style={styles.source} onPress={() => Linking.openURL(place.sourceUrl)} accessibilityRole="link">
        <View style={{ flex: 1 }}>
          <Text style={styles.sourceName}>{place.sourceName}</Text>
          <Text style={styles.sourceMeta}>
            Source, checked {longDate(place.lastChecked)}
            {fresh?.status === 'ok' && `. Still listed ${longDate(fresh.checkedAt)}.`}
            {fresh?.status === 'unreachable' && `. Page didn't load on ${longDate(fresh.checkedAt)}.`}
          </Text>
        </View>
        <Icon name="link" size={18} color={C.blue} />
      </Pressable>
    </ScrollView>
  );
}

/** The pint is the clock: it empties as the deal runs out. */
function Status({ active, next, at, allDay }: { active?: ActiveDeal; next?: Date; at: Date; allDay: boolean }) {
  const left = active ? (active.endsAt.getTime() - at.getTime()) / 60000 : 0;
  const title = active
    ? `${allDay ? 'Open until' : 'On until'} ${formatTime(active.endsAt)}`
    : next
      ? startWords(next, at)
      : 'Not on right now';
  const sub = active
    ? `${formatDuration(left)} left`
    : allDay
      ? `Closed at ${formatTime(at)}`
      : `Not on at ${formatTime(at)}`;
  return (
    <View style={[styles.status, !active && { backgroundColor: C.ink }]} accessible>
      <Pint size={60} level={active ? shareLeft(active, at) : 0} />
      <View style={{ flex: 1 }}>
        <Text style={styles.statusTitle}>{title}</Text>
        <Text style={styles.statusSub}>{sub}</Text>
      </View>
    </View>
  );
}

function MenuLine({ item, big, sup }: { item: DealItem; big?: boolean; sup?: boolean }) {
  return (
    <View style={[styles.menuLine, !big && { paddingVertical: 7, borderBottomWidth: 0 }]}>
      <View style={{ flex: 1 }}>
        <Text style={big ? styles.itemBig : styles.item}>{item.label}</Text>
      </View>
      {sup && (
        <View style={styles.super}>
          <Text style={styles.superText}>Super deal</Text>
        </View>
      )}
      <Text style={big ? styles.priceBig : styles.price}>{formatPrice(item)}</Text>
    </View>
  );
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** One deal window: which days, and when. Today is outlined. */
function HoursRow({ window: w, today }: { window: DealWindow; today: Date }) {
  return (
    <View style={styles.hoursRow} accessible accessibilityLabel={hoursLabel(w)}>
      <View style={styles.days}>
        {LETTERS.map((l, i) => {
          const d = (i + 1) % 7;
          const on = w.days.includes(d);
          return (
            <View key={i} style={[styles.day, on && styles.dayOn, d === today.getDay() && styles.dayToday]}>
              <Text style={[styles.dayText, on && { color: C.blue, fontWeight: '700' }]} allowFontScaling={false}>
                {l}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.hours, onDay(w, today) && { color: C.ink, fontWeight: '600' }]}>{windowHours(w)}</Text>
    </View>
  );
}

function hoursLabel(w: DealWindow) {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${w.days.map((d) => names[d]).join(', ')}, ${windowHours(w)}`;
}

function Mode({ name, min, onPress }: { name: string; min: number; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.mode, pressed && { backgroundColor: C.line }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name} directions, about ${formatDuration(min)}`}
    >
      <Text style={styles.modeTime}>{formatDuration(min)}</Text>
      <Text style={styles.modeName}>{name}</Text>
    </Pressable>
  );
}

/** "Oct 28", or "Oct 28, 2025" when it's another year. */
function longDate(iso: string) {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' });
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
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  name: { fontFamily: F.bold, fontSize: 30, lineHeight: 36, color: C.ink },
  meta: { fontSize: 15, color: C.muted, marginTop: 2 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10 },
  wrap: { paddingHorizontal: 16, paddingBottom: 28 },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.blue,
    borderRadius: 12,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 16,
  },
  statusTitle: { fontFamily: F.semi, fontSize: 25, lineHeight: 28, color: C.white },
  statusSub: { fontSize: 15, color: C.white, opacity: 0.9, marginTop: 1 },
  messageBox: { height: ACTIONS_MESSAGE_H, justifyContent: 'flex-end', paddingHorizontal: 16 },
  message: { fontSize: 14, lineHeight: 19, color: C.ink, fontWeight: '600' },
  menu: { marginTop: 6 },
  menuLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  itemBig: { fontSize: 17, color: C.ink },
  priceBig: { fontFamily: F.bold, fontSize: 26, lineHeight: 30, color: C.ink, minWidth: 34, textAlign: 'right' },
  item: { fontSize: 15, color: C.text },
  price: { fontFamily: F.semi, fontSize: 19, color: C.text },
  super: { backgroundColor: C.orange, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  superText: { fontSize: 12, fontWeight: '700', color: C.ink },
  section: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 22, marginBottom: 6 },
  note: { fontSize: 14, lineHeight: 20, color: C.muted, marginTop: 10 },
  warning: { backgroundColor: C.warnFill, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginTop: 16 },
  warningText: { fontSize: 14, lineHeight: 19, color: C.warnText },
  hoursRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingVertical: 4 },
  days: { flexDirection: 'row', gap: 3 },
  day: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  dayOn: { backgroundColor: C.blueSoft },
  dayToday: { borderColor: C.ink },
  dayText: { fontSize: 12, color: C.off },
  hours: { fontSize: 15, color: C.text },
  address: { fontSize: 15, color: C.text },
  modes: { flexDirection: 'row', gap: 8, marginTop: 10 },
  mode: { flex: 1, backgroundColor: C.fill, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
  modeTime: { fontSize: 15, fontWeight: '600', color: C.ink },
  modeName: { fontSize: 13, color: C.muted, marginTop: 1 },
  votes: { fontSize: 14, color: C.muted, marginTop: 2 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  sourceName: { fontSize: 15, color: C.blue, fontWeight: '600' },
  sourceMeta: { fontSize: 13, color: C.muted, marginTop: 2 },
});

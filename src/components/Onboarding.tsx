// First launch: 21+, welcome and sign-in, location, alerts, then a short tour.
// It lies over the app, which is already loading underneath.
//
// Apple's rule for the location and alerts pages: they say why, then always
// lead to the phone's own question. So they have one button, and no "not now".

import { ReactNode, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Stage, useApp } from '../lib/AppState';
import { canAskForAlerts } from '../lib/alerts';
import { MAX_BEER, MAX_COCKTAIL } from '../lib/deals';
import { PRIVACY_URL, TERMS_URL, open } from '../lib/links';
import { C, F, floating, lifted } from '../theme';
import { AbeCircle, Mood } from './Abe';
import { Bill, Lathe } from './Bill';
import { Button } from './Button';
import { DISCOVER_TOP_H } from './DiscoverTop';
import { PricePin } from './Pins';
import { Pint } from './Pint';
import { SignInButtons } from './SignInButtons';
import { TABS, TAB_BAR_H, TAB_BAR_SIDE, useTabBarSpace } from './TabBar';

export function Onboarding() {
  const { stage, setStage, changeAlerts } = useApp();

  // Skips a page when the phone has already asked its question.
  const goTo = async (next: Stage) => {
    let s = next;
    if (s === 'location') {
      const p = await Location.getForegroundPermissionsAsync().catch(() => undefined);
      if (p && p.status !== 'undetermined') s = 'alerts';
    }
    if (s === 'alerts' && !(await canAskForAlerts().catch(() => true))) s = 'tour';
    setStage(s);
  };

  switch (stage) {
    case 'done':
      return null;
    case 'loading':
      return <View style={[StyleSheet.absoluteFill, { backgroundColor: C.blue }]} />;
    case 'age':
      return <Age onYes={() => setStage('welcome')} />;
    case 'welcome':
      return <Welcome onNext={() => goTo('location')} />;
    case 'location':
      return (
        <Ask
          key="location"
          scene={<MapScene />}
          title="Find the closest deals"
          text="The cheapest drinks around you come first, with how long it takes to walk or ride. Your location is only used while the app is open."
          onContinue={async () => {
            // Only the question: finding you can take a while, and happens behind the next pages.
            await Location.requestForegroundPermissionsAsync().catch(() => {});
            await goTo('alerts');
          }}
        />
      );
    case 'alerts':
      return (
        <Ask
          key="alerts"
          scene={<AlertScene />}
          title="Know before it starts"
          text="A heads up 30 minutes before the bars on your plan, and at most one saved bar a day. No ads."
          onContinue={async () => {
            await changeAlerts(true).catch(() => {});
            setStage('tour');
          }}
        />
      );
    case 'tour':
      return <Tour onDone={() => setStage('done')} />;
  }
}

// ─────────────────────────── 21+ ───────────────────────────

function Age({ onYes }: { onYes: () => void }) {
  const [under, setUnder] = useState(false);
  return (
    <Page blue>
      <View style={styles.middle}>
        <Pint size={168} />
        <Text style={styles.brand}>Five Dollar Pint</Text>
        <Text style={styles.tag}>
          Beer for ${MAX_BEER} or less and cocktails for ${MAX_COCKTAIL} or less, across New York.
        </Text>
      </View>
      {under ? (
        <>
          <Text style={styles.question}>Come back when you're 21</Text>
          <Text style={styles.sorry}>Sorry, this app is only for people of legal drinking age.</Text>
        </>
      ) : (
        <>
          <Text style={styles.question}>Are you 21 or older?</Text>
          <Pressable accessibilityRole="button" style={styles.yes} onPress={onYes}>
            <Text style={styles.yesText}>Yes, I'm 21 or older</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.no} onPress={() => setUnder(true)}>
            <Text style={styles.noText}>No</Text>
          </Pressable>
        </>
      )}
      <Text style={styles.responsibly}>Please drink responsibly.</Text>
    </Page>
  );
}

// ─────────────────────────── Welcome ───────────────────────────

function Welcome({ onNext }: { onNext: () => void }) {
  const { accountsEnabled, signedIn, places } = useApp();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  const askSignIn = accountsEnabled && !signedIn;
  return (
    <Page>
      <View style={[styles.top, { marginTop: -(top + 12), paddingTop: top + 12 }]}>
        <Lathe />
        {/* The bill shrinks to the room left over: small phones, large text. */}
        <View style={styles.room} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
          {room > 0 && (
            <View style={{ marginTop: room * 0.14 }}>
              <Bill width={Math.min(width - 12, room * 1.2)} />
            </View>
          )}
        </View>
      </View>
      <View style={styles.sheet}>
        <Text style={styles.headline}>${MAX_BEER} still buys a beer{'\n'}in New York</Text>
        {/* Small phones need its room for the sign-in buttons. */}
        {!(askSignIn && height < 700) && (
          <Receipt
            rows={[
              ['Beer', `$${MAX_BEER} or less`],
              ['Cocktails', `$${MAX_COCKTAIL} or less`],
              ['Bars on the map', String(places.length)],
            ]}
          />
        )}
      </View>
      {askSignIn ? (
        <>
          <Text style={styles.why}>Sign in to keep your bars on any phone</Text>
          <SignInButtons onDone={onNext} />
          <Pressable onPress={onNext} style={styles.guest} accessibilityRole="button">
            <Text style={styles.guestText}>Continue as guest</Text>
          </Pressable>
        </>
      ) : (
        <Button label="Get started" onPress={onNext} style={{ marginBottom: 20 }} />
      )}
      <Text style={styles.legal}>
        By continuing you agree to our{' '}
        <Text style={styles.legalLink} onPress={() => open(TERMS_URL)} accessibilityRole="link">
          Terms
        </Text>{' '}
        and{' '}
        <Text style={styles.legalLink} onPress={() => open(PRIVACY_URL)} accessibilityRole="link">
          Privacy policy
        </Text>
        .
      </Text>
    </Page>
  );
}

// ─────────────────────────── Location and alerts ───────────────────────────

type AskProps = { scene: ReactNode; title: string; text: string; onContinue: () => Promise<void> };

function Ask({ scene, title, text, onContinue }: AskProps) {
  const [busy, setBusy] = useState(false);
  const { top } = useSafeAreaInsets();
  return (
    <Page>
      <View style={[styles.top, { marginTop: -(top + 12), paddingTop: top + 12 }]}>
        <Lathe />
        {scene}
      </View>
      <View style={styles.sheet}>
        <Text style={styles.askTitle}>{title}</Text>
        <Text style={styles.askText}>{text}</Text>
      </View>
      <Button
        label="Continue"
        disabled={busy}
        onPress={() => {
          setBusy(true);
          onContinue();
        }}
      />
    </Page>
  );
}

/** What the map looks like, as a card. The prices are only an example. */
function MapScene() {
  const pins = [
    [46, 40, '$5', C.blue, C.white],
    [150, 22, '$4', C.blue, C.white],
    [212, 92, '$3', C.orange, C.ink],
    [66, 132, '$8', C.blue, C.white],
    [186, 168, '$5', C.blue, C.white],
  ] as const;
  return (
    <View style={[styles.card, styles.map, lifted]} accessible accessibilityRole="image" accessibilityLabel="An example map with drink prices around you">
      <View style={styles.mapClip}>
        <Svg width="100%" height="100%" viewBox="0 0 270 230" preserveAspectRatio="xMidYMid slice">
          <Path fill="#EEF0E8" d="M0 0H270V230H0Z" />
          <Path fill="#BFDDF0" d="M236 0H270V230H214Q240 150 226 90Q222 40 236 0Z" />
          <Path fill="#CFE5C4" d="M88 78L142 92L130 140L76 126Z" />
          <Path stroke={C.white} strokeWidth={5} d="M-10 20L230 82M-10 62L228 123M-10 104L230 166M-10 146L222 206M-10 188L160 232M34 -10L-26 230M88 -10L28 240M142 -10L80 240M196 -10L134 240M240 20L188 240" />
          <Path stroke="#F6D79B" strokeWidth={9} d="M-10 -6L262 250" />
        </Svg>
      </View>
      {pins.map(([left, top, label, bg, fg]) => (
        <View key={`${left}`} style={[styles.pin, floating, { left, top }]}>
          <PricePin label={label} bg={bg} fg={fg} big={bg === C.orange} />
        </View>
      ))}
      <View style={[styles.walk, floating]}>
        <Text style={styles.walkText} allowFontScaling={false}>
          4 min walk
        </Text>
      </View>
      <View style={[styles.you, floating]} />
      <View style={[styles.stamp, lifted]}>
        <AbeCircle size={84} mood="calm" />
      </View>
    </View>
  );
}

/** Two alerts the way the phone shows them, in the app's own words. */
function AlertScene() {
  return (
    <View style={{ width: '100%', maxWidth: 350 }} accessible accessibilityRole="image" accessibilityLabel="Examples of the alerts: a saved bar, and a bar on your plan">
      {[
        ['Your saved bar at 5 PM', 'A bar you saved. Cheap drinks start in 30 minutes.', '4:30 PM', '2.5deg'],
        ['First stop at 7 PM', "It's on your plan. Cheap drinks start in 30 minutes.", '6:30 PM', '-3deg'],
      ].map(([title, body, at, rotate], i) => (
        <View key={at} style={[styles.card, styles.alert, lifted, { transform: [{ rotate }], marginTop: i ? 16 : 0 }]}>
          <Image source={require('../../assets/icon.png')} style={styles.appIcon} />
          <View style={{ flex: 1 }}>
            <View style={styles.alertTop}>
              <Text style={styles.alertTitle} maxFontSizeMultiplier={1.2}>
                {title}
              </Text>
              <Text style={styles.alertAt} maxFontSizeMultiplier={1.2}>
                {at}
              </Text>
            </View>
            <Text style={styles.alertBody} maxFontSizeMultiplier={1.2}>
              {body}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A bar tab: torn along the bottom, a little crooked, lying on the page. */
function Receipt({ rows }: { rows: [string, string][] }) {
  const [w, setW] = useState(0);
  const teeth = Math.max(1, Math.round(w / 12));
  const step = w / teeth;
  return (
    <View style={[styles.receipt, lifted]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {rows.map(([name, value]) => (
        <View key={name} style={styles.row}>
          <Text style={styles.rowName}>{name}</Text>
          <Text style={styles.dots} numberOfLines={1} ellipsizeMode="clip" accessible={false}>
            {'.'.repeat(80)}
          </Text>
          <Text style={styles.rowValue}>{value}</Text>
        </View>
      ))}
      {w > 0 && (
        <Svg width={w} height={8} style={styles.torn}>
          <Path fill={C.white} d={`M0 0H${w}${Array.from({ length: teeth }, (_, k) => `L${w - (k + 0.5) * step} 7L${w - (k + 1) * step} 0`).join('')}Z`} />
        </Svg>
      )}
    </View>
  );
}

function Page({ blue, children }: { blue?: boolean; children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.page,
        { backgroundColor: blue ? C.blue : C.page, paddingTop: top + 12, paddingBottom: bottom + 16 },
      ]}
      accessibilityViewIsModal
    >
      {children}
    </View>
  );
}

// ─────────────────────────── Tour ───────────────────────────

const STEPS = [
  {
    route: '/',
    tab: 0,
    title: 'Every pin is a cheap drink',
    text: "I'm Abe, from the $5 bill. Orange is a Super deal, blue is on now. Tap one, or pull up the list.",
  },
  {
    route: '/',
    tab: undefined, // the search and filters
    title: 'Going later?',
    text: 'Pick the day and time. Search for a bar or a drink, or filter down to beer or Super deals.',
  },
  {
    route: '/plan',
    tab: 1,
    title: 'Line up your night',
    text: 'Bars you add with + land here in happy hour order. Send the plan to your friends.',
  },
  {
    route: '/rewards',
    tab: 2,
    title: 'Help out, level up',
    text: 'Confirm a price or check in somewhere new for points, and fill in your own map of the city.',
  },
  {
    route: '/profile',
    tab: 3,
    title: 'Make it yours',
    text: 'Your account, alerts and settings are here. You can replay this tour here too.',
  },
] as const;

/** Abe's face on each step. */
const TOUR_MOODS: Mood[] = ['happy', 'calm', 'wink', 'happy', 'wink'];

function Tour({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(0);
  const step = STEPS[n];
  const insets = useSafeAreaInsets();
  const { fromBottom } = useTabBarSpace();
  const { width: W, height: H } = useWindowDimensions();

  useEffect(() => {
    router.navigate(step.route);
  }, [step.route]);

  // The part of the screen that stays lit.
  const tabW = (W - TAB_BAR_SIDE * 2 - 10) / TABS.length;
  const hole =
    step.tab === undefined
      ? { x: 8, y: insets.top + 2, w: W - 16, h: DISCOVER_TOP_H + 12, r: 18 }
      : { x: TAB_BAR_SIDE + 5 + step.tab * tabW, y: H - fromBottom - TAB_BAR_H + 5, w: tabW, h: TAB_BAR_H - 10, r: 27 };
  const { x, y, w, h, r } = hole;
  const lit = `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const below = step.tab === undefined;
  const last = n === STEPS.length - 1;
  const finish = () => {
    router.navigate('/');
    onDone();
  };
  // On step 2 the search is at the top, so Skip moves out of its way.
  const skipTop = below ? { bottom: fromBottom + 12 } : { top: insets.top + 8 };

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Path d={`M0 0H${W}V${H}H0Z${lit}`} fill={C.ink} fillOpacity={0.62} fillRule="evenodd" />
      </Svg>
      <Pressable style={[styles.skip, skipTop]} onPress={finish} hitSlop={8} accessibilityRole="button">
        <Text style={styles.skipText}>Skip tour</Text>
      </Pressable>
      <View style={[styles.bubble, below ? { top: y + h + 14 } : { bottom: H - y + 14 }]}>
        <View
          style={[
            styles.arrow,
            { left: x + w / 2 - 14 - 9 },
            below ? { top: -9, borderBottomWidth: 10, borderBottomColor: C.white } : { bottom: -9, borderTopWidth: 10, borderTopColor: C.white },
          ]}
        />
        <View style={styles.bubbleTop}>
          <AbeCircle size={64} mood={TOUR_MOODS[n]} />
          <Text style={[styles.bubbleTitle, { flex: 1 }]} accessibilityRole="header">
            {step.title}
          </Text>
        </View>
        <Text style={styles.bubbleText}>{step.text}</Text>
        <View style={styles.bubbleFoot}>
          <Text style={styles.count}>
            {n + 1} of {STEPS.length}
          </Text>
          <Button label={last ? 'Start exploring' : 'Next'} onPress={() => (last ? finish() : setN(n + 1))} style={{ minHeight: 44 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 24 },
  middle: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  top: { flex: 1, minHeight: 0, marginHorizontal: -24, paddingHorizontal: 24, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  room: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  sheet: { paddingTop: 22, paddingBottom: 26 },
  card: { backgroundColor: C.white, borderRadius: 18 },
  map: { width: 282, height: 242, padding: 6, transform: [{ rotate: '-3deg' }] },
  mapClip: { flex: 1, borderRadius: 12, overflow: 'hidden' },
  pin: { position: 'absolute' },
  walk: { position: 'absolute', left: 146, top: 124, backgroundColor: C.white, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  walkText: { fontSize: 12, fontWeight: '700', color: C.ink },
  you: { position: 'absolute', left: 122, top: 108, width: 20, height: 20, borderRadius: 10, backgroundColor: C.blue, borderWidth: 3, borderColor: C.white },
  stamp: { position: 'absolute', right: -26, bottom: -22, borderRadius: 46, borderWidth: 4, borderColor: C.white, backgroundColor: C.white },
  alert: { flexDirection: 'row', gap: 12, padding: 14 },
  appIcon: { width: 42, height: 42, borderRadius: 10 },
  alertTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  alertTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: C.ink },
  alertAt: { fontSize: 13, color: C.muted },
  alertBody: { fontSize: 15, lineHeight: 20, color: C.text, marginTop: 2 },
  receipt: { marginTop: 18, backgroundColor: C.white, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, marginBottom: 6, transform: [{ rotate: '-0.8deg' }] },
  torn: { position: 'absolute', left: 0, bottom: -7 },
  row: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: 4 },
  rowName: { fontSize: 17, fontWeight: '600', color: C.ink },
  dots: { flex: 1, marginHorizontal: 6, color: C.off, fontSize: 14, letterSpacing: 3 },
  rowValue: { fontFamily: F.bold, fontSize: 23, lineHeight: 26, color: C.ink },
  brand: { fontFamily: F.bold, fontSize: 48, lineHeight: 52, color: C.white, marginTop: 8 },
  tag: { fontSize: 17, lineHeight: 24, color: C.white, textAlign: 'center', marginTop: 8, maxWidth: 290 },
  question: { fontSize: 20, fontWeight: '700', color: C.white, textAlign: 'center' },
  sorry: { fontSize: 16, lineHeight: 22, color: C.white, textAlign: 'center', marginTop: 8 },
  yes: { marginTop: 16, backgroundColor: C.orange, borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  yesText: { fontSize: 17, fontWeight: '700', color: C.ink },
  no: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  noText: { fontSize: 17, fontWeight: '600', color: C.white },
  responsibly: { fontSize: 13, color: C.white, textAlign: 'center', marginTop: 12 },
  headline: { fontFamily: F.bold, fontSize: 44, lineHeight: 47, color: C.blue },
  why: { fontSize: 15, color: C.muted, textAlign: 'center', marginBottom: 14 },
  guest: { minHeight: 50, alignItems: 'center', justifyContent: 'center', marginVertical: 4 },
  guestText: { fontSize: 16, fontWeight: '600', color: C.text },
  legal: { fontSize: 12, color: C.muted, textAlign: 'center' },
  legalLink: { color: C.blue, fontWeight: '600' },
  askTitle: { fontFamily: F.bold, fontSize: 38, lineHeight: 42, color: C.ink },
  askText: { fontSize: 17, lineHeight: 24, color: C.text, marginTop: 8 },
  skip: { position: 'absolute', right: 16, backgroundColor: C.white, borderRadius: 18, height: 36, paddingHorizontal: 14, justifyContent: 'center' },
  skipText: { fontSize: 15, fontWeight: '600', color: C.ink },
  bubble: { position: 'absolute', left: 14, right: 14, backgroundColor: C.white, borderRadius: 20, padding: 20, ...lifted },
  arrow: { position: 'absolute', width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  bubbleTop: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 6 },
  bubbleTitle: { fontFamily: F.bold, fontSize: 27, lineHeight: 31, color: C.ink },
  bubbleText: { fontSize: 16, lineHeight: 22, color: C.text, marginTop: 4 },
  bubbleFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  count: { fontSize: 14, color: C.muted },
});

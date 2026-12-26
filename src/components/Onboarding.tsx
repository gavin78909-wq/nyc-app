// First launch: 21+, welcome and sign-in, location, alerts, then a short tour.
// It lies over the app, which is already loading underneath.
//
// Apple's rule for the location and alerts pages: they say why, then always
// lead to the phone's own question. So they have one button, and no "not now".

import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Stage, useApp } from '../lib/AppState';
import { canAskForAlerts } from '../lib/alerts';
import { MAX_BEER, MAX_COCKTAIL } from '../lib/deals';
import { PRIVACY_URL, TERMS_URL, open } from '../lib/links';
import { C, F } from '../theme';
import { Abe, AbeCircle, Mood } from './Abe';
import { Button } from './Button';
import { DISCOVER_TOP_H } from './DiscoverTop';
import { Icon, IconName } from './Icon';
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
          mood="calm"
          title="Find the closest deals"
          lines={[
            ['pin', 'The cheapest drinks around you come first'],
            ['clock', 'See how long it takes to walk or ride there'],
            ['check', 'Only used while the app is open, never in the background'],
          ]}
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
          mood="happy"
          title="Know before it starts"
          lines={[
            ['heart', "A heads up 30 minutes before a saved bar's deal"],
            ['list', 'A reminder for each bar on your plan'],
            ['check', 'One a day at most for saved bars, and no ads'],
          ]}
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
  const { accountsEnabled, signedIn } = useApp();
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Page>
      {/* Abe gives up his room first on small phones and with large text. */}
      <View style={[styles.abe, { marginTop: -(top + 12), paddingTop: top + 12 }]}>
        <Abe height="100%" pint headOnly={height < 700} />
      </View>
      <View style={styles.welcome}>
        <Text style={styles.headline}>${MAX_BEER} still buys a beer{'\n'}in New York</Text>
        <Lines
          big
          lines={[
            ['pin', `Beer $${MAX_BEER} or less, cocktails $${MAX_COCKTAIL} or less`],
            ['list', 'Plan a night and send it to friends'],
            ['star', 'Keep prices right and earn points'],
          ]}
        />
      </View>
      {accountsEnabled && !signedIn ? (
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

type AskProps = { mood: Mood; title: string; lines: [IconName, string][]; onContinue: () => Promise<void> };

function Ask({ mood, title, lines, onContinue }: AskProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <View style={styles.middle}>
        <AbeCircle size={150} mood={mood} />
        <Text style={styles.askTitle}>{title}</Text>
        <Lines lines={lines} />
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

function Lines({ lines, big }: { lines: [IconName, string][]; big?: boolean }) {
  return (
    <View style={{ gap: 18, marginTop: big ? 20 : 24 }}>
      {lines.map(([icon, text]) => (
        <View key={text} style={styles.line}>
          <Icon name={icon} size={big ? 26 : 22} color={C.blue} />
          <Text style={big ? styles.lineBig : styles.lineText}>{text}</Text>
        </View>
      ))}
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
        { backgroundColor: blue ? C.blue : C.white, paddingTop: top + 12, paddingBottom: bottom + 16 },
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
  abe: { flex: 1, minHeight: 0, marginHorizontal: -24, backgroundColor: C.blue, overflow: 'hidden' },
  welcome: { paddingTop: 22, paddingBottom: 24 },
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
  line: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  lineBig: { flexShrink: 1, fontSize: 17, lineHeight: 23, fontWeight: '600', color: C.ink },
  lineText: { flexShrink: 1, fontSize: 16, lineHeight: 22, color: C.text },
  why: { fontSize: 15, color: C.muted, textAlign: 'center', marginBottom: 14 },
  guest: { minHeight: 50, alignItems: 'center', justifyContent: 'center', marginVertical: 4 },
  guestText: { fontSize: 16, fontWeight: '600', color: C.text },
  legal: { fontSize: 12, color: C.muted, textAlign: 'center' },
  legalLink: { color: C.blue, fontWeight: '600' },
  askTitle: { fontFamily: F.bold, fontSize: 38, lineHeight: 42, color: C.ink, textAlign: 'center', marginTop: 20 },
  skip: { position: 'absolute', right: 16, backgroundColor: C.white, borderRadius: 18, height: 36, paddingHorizontal: 14, justifyContent: 'center' },
  skipText: { fontSize: 15, fontWeight: '600', color: C.ink },
  bubble: { position: 'absolute', left: 14, right: 14, backgroundColor: C.white, borderRadius: 20, padding: 20 },
  arrow: { position: 'absolute', width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  bubbleTop: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 6 },
  bubbleTitle: { fontFamily: F.bold, fontSize: 27, lineHeight: 31, color: C.ink },
  bubbleText: { fontSize: 16, lineHeight: 22, color: C.text, marginTop: 4 },
  bubbleFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  count: { fontSize: 14, color: C.muted },
});

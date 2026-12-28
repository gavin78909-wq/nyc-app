// The $5 bill on the welcome page: a fan of notes, with Abe's pint hat standing
// up off the front one. It tilts slowly, like money held up to the light.
//
// The pictures come from store/abe/bill.py. The note is made up and says it
// isn't real money. Keep it that way (31 CFR 411 limits copies of real bills).

import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { C, lifted } from '../theme';

const NOTE = require('../../assets/bill.png');
const ABE = require('../../assets/bill-abe.png');
const SHADOW = require('../../assets/bill-shadow.png');
const LATHE = require('../../assets/lathe.png');

/** The note's height, and the room above it for the hat, as shares of its width. */
const TALL = 780 / 1800;
const HAT = 330 / 1800;

export function Bill({ width }: { width: number }) {
  const height = width * TALL;
  const enter = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (gone) return;
        if (still) return enter.setValue(1);
        Animated.spring(enter, { toValue: 1, friction: 8, tension: 34, useNativeDriver: true }).start();
        const sway = (toValue: number, duration: number) =>
          Animated.timing(tilt, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
        loop = Animated.loop(
          Animated.parallel([
            Animated.sequence([sway(1, 1800), sway(-1, 3600), sway(0, 1800)]),
            Animated.sequence([
              Animated.delay(1500),
              Animated.timing(shine, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
              Animated.delay(4000),
            ]),
          ]),
        );
        loop.start();
      });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [enter, tilt, shine]);

  const range = (value: Animated.Value) => [value === tilt ? -1 : 0, 1];
  const by = (value: Animated.Value, from: number, to: number) => value.interpolate({ inputRange: range(value), outputRange: [from, to] });
  const turn = (value: Animated.Value, from: number, to: number) =>
    value.interpolate({ inputRange: range(value), outputRange: [`${from}deg`, `${to}deg`] });
  const note = { width, height, borderRadius: width * 0.006 };
  const layer = { position: 'absolute' as const, left: 0, top: -width * HAT, width, height: height + width * HAT };

  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel="A made-up five dollar bill with Abe Lincoln wearing a pint of beer as his hat">
      {/* The two behind open like a hand of cards. */}
      {([[-17, -0.02, -0.15], [11, 0.03, -0.1]] as const).map(([deg, x, y]) => (
        <Animated.View
          key={deg}
          style={[
            styles.note,
            note,
            lifted,
            {
              opacity: enter.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
              transform: [{ translateX: by(enter, 0, x * width) }, { translateY: by(enter, 0, y * width) }, { rotate: turn(enter, -4, deg) }],
            },
          ]}
        >
          <Image source={NOTE} style={note} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: C.ink, opacity: 0.16 }]} />
        </Animated.View>
      ))}
      <Animated.View
        style={[
          styles.note,
          note,
          lifted,
          {
            transform: [
              { perspective: 900 },
              { translateY: by(enter, 90, 0) },
              { rotate: turn(enter, 6, -4) },
              { rotateY: turn(tilt, -20, 20) },
              { rotateX: turn(tilt, 7, -4) },
            ],
          },
        ]}
      >
        <Image source={NOTE} style={note} />
        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: note.borderRadius }]}>
          <Animated.View style={{ width: width * 0.3, height: '100%', transform: [{ translateX: by(shine, -width * 0.5, width * 1.2) }, { skewX: '-20deg' }] }}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={C.white} stopOpacity={0} />
                  <Stop offset="0.5" stopColor={C.white} stopOpacity={0.6} />
                  <Stop offset="1" stopColor={C.white} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#shine)" />
            </Svg>
          </Animated.View>
        </View>
        {/* His shadow slides one way and he slides the other, so he stands off the paper. */}
        <Animated.Image source={SHADOW} style={[layer, { transform: [{ translateX: by(tilt, 12, 0) }, { translateY: 6 }] }]} />
        <Animated.Image source={ABE} style={[layer, { transform: [{ translateX: by(tilt, -6, 6) }] }]} />
      </Animated.View>
    </View>
  );
}

/** Banknote lathe work, faint, for behind things on blue. */
export function Lathe() {
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <Image source={LATHE} style={styles.lathe} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  note: { position: 'absolute', backgroundColor: '#E4ECD6' },
  lathe: { width: '100%', height: '100%', opacity: 0.16 },
});

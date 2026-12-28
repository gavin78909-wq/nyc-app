"""Writes src/components/Abe.tsx from the drawing in portrait.py. Usage: python3 gen_tsx.py <out.tsx>"""
import sys
import portrait as p

NAMES = {p.INK: 'INK', p.WHITE: 'C.white', p.ORANGE: 'C.orange', p.SHADE: 'SHADE'}


def shapes(parts):
    return ''.join(f"  [{NAMES[c]}, '{d}'],\n" for c, d in parts)


bust, cut = p.layers(), p.layers(bust=False)
moods = ''.join(f'  {m}: [\n' + ''.join(f"    '{d}',\n" for _, d in p.layers(m)['mood']) + '  ],\n' for m in p.MOODS)

T = '''// Abe in side profile, like the penny. An original drawing, same as the app icon.
//
// He's the app's mascot (Gavin, Dec 26 2026). He shows you around, thanks you,
// and turns up when there's nothing to show. Keep him off the map, the bar
// cards and the 21+ page, and never show him drinking (App Review is strict
// about alcohol). Gavin didn't like him cartoonish, so his moods stay small.
//
// Made by store/abe/gen_tsx.py. Change the drawing in store/abe/portrait.py.

import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C, lifted } from '../theme';

type Shape = [fill: string, d: string];

const SHADE = '@SHADE@';
const INK = '#14202B';

const NECK: Shape[] = [
@NECK@];

/** The neck on its own, cut like a coin portrait. */
const NECK_CUT: Shape[] = [
@CUT@];

const HEAD: Shape[] = [
@HEAD@];

/** Collar, coat and bow tie. */
const COAT: Shape[] = [
@COAT@];

const FACE: Shape[] = [
@FACE@];

/** Brow, eyelid, eye and mouth. */
const MOODS = {
@MOODS@};

export type Mood = keyof typeof MOODS;

const TOP_HAT: Shape[] = [
@HAT@];

/** The hat as a pint glass, with the skyline as its foam. */
const PINT_HAT: Shape[] = [
@PINT@];

const draw = (shapes: Shape[]) => shapes.map(([fill, d]) => <Path key={d} fill={fill} d={d} />);

type Props = {
  /** A number, or "100%" to fill the space it's in. */
  height: number | '100%';
  /** Head, neck and hat only, for small spaces. */
  headOnly?: boolean;
  /** Wear the pint instead of the top hat. */
  pint?: boolean;
  mood?: Mood;
};

export function Abe({ height, headOnly, pint, mood = 'calm' }: Props) {
  const top = pint ? -120 : 56;
  const [x, w, bottom] = headOnly ? [148, 640, 1020] : [118, 764, 1160];
  const width = height === '100%' ? '100%' : (height * w) / (bottom - top);
  return (
    <Svg width={width} height={height} viewBox={`${x} ${top} ${w} ${bottom - top}`} preserveAspectRatio="xMidYMax meet">
      {draw(headOnly ? NECK_CUT : NECK)}
      {draw(HEAD)}
      {!headOnly && draw(COAT)}
      {draw(FACE)}
      {draw(MOODS[mood].map((d): Shape => [INK, d]))}
      {draw(pint ? PINT_HAT : TOP_HAT)}
    </Svg>
  );
}

/** Abe in a blue circle: down to his bow tie when it's big, close up when it's small. */
export function AbeCircle({ size, mood }: { size: number; mood?: Mood }) {
  const big = size > 100;
  // Small, the hat and coat are cropped so his face stays readable.
  const view = big ? '-30 -20 1000 1000' : '105 205 730 730';
  const circle = (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Svg width={size} height={size} viewBox={view}>
        {draw(NECK)}
        {draw(HEAD)}
        {draw(COAT)}
        {draw(FACE)}
        {draw(MOODS[mood ?? 'calm'].map((d): Shape => [INK, d]))}
        {draw(TOP_HAT)}
      </Svg>
    </View>
  );
  return big ? <View style={[styles.rim, lifted]}>{circle}</View> : circle;
}

const styles = StyleSheet.create({
  circle: { backgroundColor: C.blue, overflow: 'hidden' },
  rim: { padding: 5, borderRadius: 999, backgroundColor: C.white },
});
'''
for k, v in dict(SHADE=p.SHADE, NECK=shapes(bust['neck']), CUT=shapes(cut['neck']), HEAD=shapes(bust['head']),
                 COAT=shapes(bust['front']), FACE=shapes(bust['face']), MOODS=moods, HAT=shapes(p.top_hat()),
                 PINT=shapes(p.pint())).items():
    T = T.replace(f'@{k}@', v)
open(sys.argv[1], 'w').write(T)

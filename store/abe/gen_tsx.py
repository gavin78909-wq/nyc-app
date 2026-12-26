"""Writes src/components/Abe.tsx from the drawing in art.py. Usage: python3 gen_tsx.py <out.tsx>"""
import re, sys, art
def conv(svg):
    out=[]
    for m in re.finditer(r'<path fill="([^"]+)" d="([^"]+)"/>|<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="([^"]+)"/>',svg):
        out.append((m[1],m[2]) if m[1] else (m[7],f'M{m[3]} {m[4]} h{m[5]} v{m[6]} h-{m[5]} Z'))
    return out
names={art.INK:'C.ink',art.WHITE:'C.white',art.ORANGE:'C.orange',art.SHADE:'SHADE','#2B3B49':'LAPEL'}
arr=lambda l: ''.join(f"  [{names[c]}, '{d}'],\n" for c,d in l)
face=re.sub('|'.join(re.escape(f'<path fill="{art.INK}" d="{d}"/>') for d in art.MOODS['calm']),'',art.head('none'))
moods=''.join(f"  {k}: [\n"+''.join(f"    '{d}',\n" for d in v)+'  ],\n' for k,v in art.MOODS.items())
none=art.head('none'); hat=art.head('ink')[len(none):]
T='''// Abe, the face on the $5 bill. An original drawing, blocky like the pint.
//
// He's the app's mascot (Gavin, Dec 26 2026). He shows you around, thanks you,
// and turns up when there's nothing to show. Keep him off the map, the bar
// cards and the 21+ page, and never show him drinking (App Review is strict
// about alcohol).
//
// Made by store/abe/gen_tsx.py. Change the drawing in store/abe/art.py.

import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { C } from '../theme';

type Shape = [fill: string, d: string];

const SHADE = '@SHADE@';
const LAPEL = '#2B3B49';

const BODY: Shape[] = [
@BODY@];

const FACE: Shape[] = [
@FACE@];

/** Brows, eyes and mouth. */
const MOODS = {
@MOODS@};

export type Mood = keyof typeof MOODS;

const HAT: Shape[] = [
@HAT@];

/** The hat as a full pint, skyline foam and all. */
const PINT_HAT: Shape[] = [
@PINT@];
const BRIM = 'M66 200 h268 v22 h-268 Z';

const draw = (shapes: Shape[]) => shapes.map(([fill, d]) => <Path key={d} fill={fill} d={d} />);

type Props = {
  /** A number, or "100%" to fill the space it's in. */
  height: number | '100%';
  /** Head and hat only, for small sizes. */
  headOnly?: boolean;
  /** Wear the pint instead of the top hat. */
  pint?: boolean;
  mood?: Mood;
};

export function Abe({ height, headOnly, pint, mood = 'calm' }: Props) {
  const top = pint ? -110 : 14;
  const [x, w, bottom] = headOnly ? [56, 288, 476] : [0, 400, 620];
  const width = height === '100%' ? '100%' : (height * w) / (bottom - top);
  return (
    <Svg width={width} height={height} viewBox={`${x} ${top} ${w} ${bottom - top}`} preserveAspectRatio="xMidYMax meet">
      {!headOnly && draw(BODY)}
      {draw(FACE)}
      {draw(MOODS[mood].map((d): Shape => [C.ink, d]))}
      {pint ? (
        <>
          <G transform="translate(200 206) scale(1.42) translate(-128 -228)">{draw(PINT_HAT)}</G>
          <Path fill={C.ink} d={BRIM} />
        </>
      ) : (
        draw(HAT)
      )}
    </Svg>
  );
}

/** Abe in a blue circle: just his head, or down to his bow tie when it's big. */
export function AbeCircle({ size, mood }: { size: number; mood?: Mood }) {
  const big = size > 100;
  // Small, the top of his hat is cut off so his face stays readable.
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, paddingBottom: big ? 0 : size * 0.07 }]}>
      <Abe height={Math.round(size * (big ? 0.9 : 1.1))} headOnly={!big} mood={mood} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { backgroundColor: C.blue, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
});
'''
for k,v in dict(SHADE=art.SHADE,BODY=arr(conv(art.body())),FACE=arr(conv(face)),MOODS=moods,HAT=arr(conv(hat)),PINT=arr([(art.WHITE,art.SKY),(art.ORANGE,'M60 96 H196 L180 228 H76 Z')])).items(): T=T.replace(f'@{k}@',v)
open(sys.argv[1],'w').write(T)

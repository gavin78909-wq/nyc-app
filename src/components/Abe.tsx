// Abe, the face on the $5 bill. An original drawing, blocky like the pint.
//
// He's a wink, not a mascot on every screen: the welcome page, a line on each
// bar's page, the empty plan and one badge. Keep him off the 21+ page, and
// never show him drinking (App Review is strict about alcohol).
//
// Made by store/abe/gen_tsx.py. Change the drawing in store/abe/art.py.

import Svg, { G, Path } from 'react-native-svg';
import { C } from '../theme';

type Shape = [fill: string, d: string];

const SHADE = '#CFE0EE';
const LAPEL = '#2B3B49';

const BODY: Shape[] = [
  [C.ink, 'M20 620 L34 540 L64 508 L146 478 H254 L336 508 L366 540 L380 620 Z'],
  [C.white, 'M152 452 L146 484 L176 620 H224 L254 484 L248 452 Z'],
  [C.ink, 'M146 440 L174 474 H226 L254 440 L240 462 L226 476 H174 L160 462 Z'],
  [C.orange, 'M140 484 L188 500 H212 L260 484 V536 L212 520 H188 L140 536 Z'],
  [LAPEL, 'M146 478 L128 490 L160 620 H176 Z M254 478 L272 490 L240 620 H224 Z'],
];

const FACE: Shape[] = [
  [SHADE, 'M112 292 L94 284 L88 304 L96 342 L114 350 Z M288 292 L306 284 L312 304 L304 342 L286 350 Z'],
  [C.white, 'M114 220 H286 V318 L278 366 L262 412 H138 L122 366 L114 318 Z'],
  [SHADE, 'M122 336 L152 352 L146 392 L128 384 Z M278 336 L248 352 L254 392 L272 384 Z'],
  [SHADE, 'M140 280 H184 V300 L170 312 H150 L140 300 Z M260 280 H216 V300 L230 312 H250 L260 300 Z'],
  [C.ink, 'M108 206 H292 L298 250 L292 300 L280 300 L272 254 L250 232 L186 226 L150 236 L130 256 L120 300 L108 300 L102 250 Z'],
  [C.ink, 'M134 281 L148 271 L184 271 V282 L150 283 L137 290 Z M266 272 L252 260 L216 263 V274 L250 272 L263 281 Z'],
  [C.ink, 'M153 293 H175 V301 L170 306 H158 L153 301 Z M225 293 H247 V301 L242 306 H230 L225 301 Z'],
  [SHADE, 'M200 284 L212 284 L222 344 L214 356 H200 Z'],
  [C.ink, 'M180 350 L188 356 H212 L220 350 L216 362 H184 Z'],
  [C.ink, 'M108 296 H122 L130 352 L148 394 L170 402 H230 L252 394 L270 352 L278 296 H292 L292 356 L280 414 L254 452 L226 474 H174 L146 452 L120 414 L108 356 Z'],
  [C.ink, 'M166 378 L180 383 H218 L238 370 L240 377 L222 392 H178 L165 385 Z'],
  [C.ink, 'M150 358 h8 v8 h-8 Z'],
];

const HAT: Shape[] = [
  [C.ink, 'M112 26 H288 L280 206 H120 Z'],
  [C.orange, 'M118.3 168 H281.7 L280.3 200 H119.7 Z'],
  [C.ink, 'M70 200 h260 v22 h-260 Z'],
];

/** The hat as a full pint, skyline foam and all. */
const PINT_HAT: Shape[] = [
  [C.white, 'M60 98 V72 H84 V98 Z M84 98 V54 H102 V98 Z M102 98 V80 H116 V98 Z M116 98 V40 H140 V98 Z M140 98 V64 H158 V98 Z M158 98 V48 H176 V98 Z M176 98 V74 H196 V98 Z M122 40 V30 H134 V40 Z M126 30 V14 H130 V30 Z'],
  [C.orange, 'M60 96 H196 L180 228 H76 Z'],
];
const BRIM = 'M66 200 h268 v22 h-268 Z';

const draw = (shapes: Shape[]) => shapes.map(([fill, d]) => <Path key={d} fill={fill} d={d} />);

type Props = {
  /** A number, or "100%" to fill the space it's in. */
  height: number | '100%';
  /** Head and hat only, for small sizes. */
  headOnly?: boolean;
  /** Wear the pint instead of the top hat. */
  pint?: boolean;
};

export function Abe({ height, headOnly, pint }: Props) {
  const top = pint ? -110 : 14;
  const [x, w, bottom] = headOnly ? [56, 288, 476] : [0, 400, 620];
  const width = height === '100%' ? '100%' : (height * w) / (bottom - top);
  return (
    <Svg width={width} height={height} viewBox={`${x} ${top} ${w} ${bottom - top}`} preserveAspectRatio="xMidYMax meet">
      {!headOnly && draw(BODY)}
      {draw(FACE)}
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

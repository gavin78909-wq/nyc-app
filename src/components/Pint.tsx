// The pint from the app icon. The beer drops as the deal runs out: full when
// it starts, nearly empty at last call, an empty glass when it's off.
// The foam is the New York skyline, so it needs a dark or blue background.

import Svg, { G, Path } from 'react-native-svg';
import { C } from '../theme';

const SKYLINE =
  'M60 98 V72 H84 V98 Z M84 98 V54 H102 V98 Z M102 98 V80 H116 V98 Z M116 98 V40 H140 V98 Z M140 98 V64 H158 V98 Z M158 98 V48 H176 V98 Z M176 98 V74 H196 V98 Z M122 40 V30 H134 V40 Z M126 30 V14 H130 V30 Z';

const TOP = 96;
const BOTTOM = 230;

type Props = {
  size: number;
  /** 0 = empty, 1 = full. */
  level?: number;
  beer?: string;
  foam?: string;
  /** Outline of the glass; only drawn when it isn't full. */
  glass?: string;
};

export function Pint({ size, level = 1, beer = C.orange, foam = C.white, glass = 'rgba(255,255,255,0.75)' }: Props) {
  const f = Math.max(0, Math.min(1, level));
  const y = BOTTOM - (BOTTOM - TOP) * f;
  // The glass narrows toward the bottom: 60..196 at the rim, 76..180 at the base.
  const inset = (16 * (y - TOP)) / (BOTTOM - TOP);
  const left = 60 + inset;
  const width = 136 - inset * 2;
  const k = width / 136;
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256">
      {f > 0 && (
        <>
          <Path
            fill={beer}
            d={`M${left} ${y} H${left + width} L180 220 Q179 230 169 230 H87 Q77 230 76 220 Z`}
          />
          <G transform={`translate(${left - 60 * k} ${y + 2 - 98 * k}) scale(${k})`}>
            <Path fill={foam} d={SKYLINE} />
          </G>
        </>
      )}
      {f < 1 && (
        <Path
          d="M57 92 L74 222 Q75 233 87 233 H169 Q181 233 182 222 L199 92"
          fill="none"
          stroke={glass}
          strokeWidth={9}
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
}

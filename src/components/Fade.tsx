// The bottom of a photo going dark, so the words under it read as one page.

import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { C } from '../theme';

type Props = {
  height: number;
  /** Dark at the top instead, behind the status bar and buttons. */
  top?: boolean;
  /** How dark at its darkest. */
  strength?: number;
};

export function Fade({ height, top, strength = 1 }: Props) {
  const id = `fade-${top ? 'top' : 'bottom'}-${strength}`;
  return (
    <Svg width="100%" height={height} style={[styles.fade, top ? { top: 0 } : { bottom: 0 }]} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1={top ? '1' : '0'} x2="0" y2={top ? '0' : '1'}>
          <Stop offset="0" stopColor={C.page} stopOpacity={0} />
          <Stop offset="0.6" stopColor={C.page} stopOpacity={strength * 0.72} />
          <Stop offset="1" stopColor={C.page} stopOpacity={strength} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({ fade: { position: 'absolute', left: 0, right: 0 } });

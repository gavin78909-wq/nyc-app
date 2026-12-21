// The app's icons: one set, one line weight, drawn on a 24 x 24 grid.

import Svg, { Path } from 'react-native-svg';
import { C } from '../theme';

const PATHS = {
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20.5 20.5',
  close: 'M6 6 18 18M18 6 6 18',
  down: 'M6 9.5 12 15.5 18 9.5',
  right: 'M9.5 6 15.5 12 9.5 18',
  back: 'M14.5 6 8.5 12 14.5 18',
  up: 'M12 19V5M6 11 12 5 18 11',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5V12L15 14',
  locate: 'M20.5 3.5 3.5 10.5 11 13 13.5 20.5Z',
  directions: 'M5 20V12.5A3.5 3.5 0 0 1 8.5 9H19M15 5 19 9 15 13',
  check: 'M5 12.5 10 17.5 19.5 7',
  pin: 'M12 21C8 16.7 5.5 13.4 5.5 10a6.5 6.5 0 0 1 13 0C18.5 13.4 16 16.7 12 21ZM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z',
  map: 'M3.5 6.5 9 4 15 6.5 20.5 4V17.5L15 20 9 17.5 3.5 20ZM9 4V17.5M15 6.5V20',
  link: 'M9 5.5H5.5V18.5H18.5V15M13 5H19V11M19 5 11 13',
  user: 'M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5ZM4.5 20C5.3 16.5 8.3 14.8 12 14.8S18.7 16.5 19.5 20',
  chat: 'M4 5.5H20V16.5H12L7.5 20V16.5H4Z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, color = C.text, weight = 2 }: { name: IconName; size?: number; color?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

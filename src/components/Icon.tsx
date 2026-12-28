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
  plus: 'M12 5V19M5 12H19',
  heart: 'M12 20C6.5 16 3.5 12.8 3.5 9.2A4.7 4.7 0 0 1 12 6.4 4.7 4.7 0 0 1 20.5 9.2C20.5 12.8 17.5 16 12 20Z',
  share: 'M12 15V3.5M7.5 8 12 3.5 16.5 8M7 11.5H5V20.5H19V11.5H17',
  filters: 'M4 7H11M17 7H20M14 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM4 17H7M13 17H20M10 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  calendar: 'M4 6H20V20H4ZM4 10.5H20M8 3.5V7.5M16 3.5V7.5',
  list: 'M9 6.5H20M9 12H20M9 17.5H20M4.5 6.5H4.6M4.5 12H4.6M4.5 17.5H4.6',
  star: 'M12 3.5 14.6 9 20.5 9.8 16.2 14 17.3 20 12 17.1 6.7 20 7.8 14 3.5 9.8 9.4 9Z',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0V16.5L19.5 18.5H4.5ZM10 21H14',
  pencil: 'M4.5 19.5 5.5 15.5 16 5 19 8 8.5 18.5Z',
  swap: 'M4 8.5H19M15 4.5 19 8.5 15 12.5M20 16H5M9 12 5 16 9 20',
  chat: 'M4 5.5H20V16.5H12L7.5 20V16.5H4Z',
} as const;

export type IconName = keyof typeof PATHS;

type Props = { name: IconName; size?: number; color?: string; weight?: number; fill?: string };

export function Icon({ name, size = 20, color = C.text, weight = 2, fill = 'none' }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} fill={fill} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

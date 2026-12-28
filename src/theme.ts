// The look of the whole app in one place: colors, type and shadow.
//
// Color rules:
//   blue    on now, and anything you can tap
//   orange  Super deals only (always with dark text: white on orange is too
//           hard to read)
//   ink     the bar you picked
//   grey    not on right now
//
// Type: the phone's own font for reading, Barlow Condensed for prices and
// titles (narrow, so price pins stay small).

import { Platform } from 'react-native';

export const C = {
  blue: '#006BB6',
  blueDark: '#00548F',
  blueSoft: '#E6F0F8',
  orange: '#FF8200',
  ink: '#14202B',
  text: '#33404C',
  muted: '#5C6873',
  line: '#E3E7EA',
  fill: '#F2F4F6',
  /** Behind white cards. */
  page: '#F1F4F7',
  off: '#8A949D',
  white: '#FFFFFF',
  warnText: '#7A4100',
  warnFill: '#FFF3E3',
  red: '#B3261E',
} as const;

export const F = {
  semi: 'BarlowCondensed-SemiBold',
  bold: 'BarlowCondensed-Bold',
} as const;

export const FONT_FILES = {
  [F.semi]: require('../assets/fonts/BarlowCondensed-SemiBold.ttf'),
  [F.bold]: require('../assets/fonts/BarlowCondensed-Bold.ttf'),
};

/** For things that float over the map. */
export const floating = Platform.select({
  android: { elevation: 4 },
  default: {
    shadowColor: '#14202B',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
});

/** A deeper shadow, for paper: the bill, receipts and cards on the first pages. */
export const lifted = Platform.select({
  android: { elevation: 10 },
  default: {
    shadowColor: '#14202B',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
});

/** Cards on a page: just enough to sit above it. */
export const resting = { boxShadow: '0 1px 2px rgba(20, 32, 43, 0.07), 0 6px 16px rgba(20, 32, 43, 0.09)' } as const;

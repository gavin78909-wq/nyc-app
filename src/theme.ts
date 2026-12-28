// The look of the whole app in one place: colors, type and shadow.
//
// The app is always dark, like a bar at night (Gavin, Dec 28 2026).
//
// Color rules:
//   blue    on now, and anything you can tap. `blue` is a fill with white on
//           it; `link` is the lighter blue for words and icons on dark
//   orange  Super deals only. `orange` is a fill, always with `onOrange` text
//           (white on orange is too hard to read); `orangeText` is for words
//   grey    not on right now
//
// Type: the phone's own font for reading, Barlow Condensed for prices and
// titles (narrow, so price pins stay small).

import { Platform } from 'react-native';

export const C = {
  blue: '#006BB6',
  blueDark: '#00548F',
  blueSoft: '#12324A',
  link: '#6BBCF5',
  orange: '#FF8200',
  onOrange: '#14202B',
  orangeText: '#FFA347',
  /** Main words. */
  ink: '#FFFFFF',
  text: '#D3DCE4',
  muted: '#A9B6C2',
  line: '#25333F',
  /** Boxes and buttons on a card. */
  fill: '#1F2C39',
  /** Pressed or picked, one step lighter than `fill`. */
  raised: '#2B3B4B',
  /** Behind the cards. */
  page: '#0A1017',
  card: '#131D27',
  off: '#8494A2',
  /** Words on blue and on photos. */
  white: '#FFFFFF',
  warnText: '#FFCB8C',
  warnFill: '#38260F',
  red: '#FF8F85',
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
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
});

/** A deeper shadow, for paper: the bill, receipts and cards on the first pages. */
export const lifted = Platform.select({
  android: { elevation: 10 },
  default: {
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
});

/** Cards on a page: just enough to sit above it. */
export const resting = { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.3), 0 6px 16px rgba(0, 0, 0, 0.25)' } as const;

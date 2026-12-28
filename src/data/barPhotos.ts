// Photos of the bars themselves, kept in the app: free ones from Wikimedia
// Commons, whose licenses ask for the photographer's name, the license and a
// link. Each photo was checked against the bar's sign or address (Dec 28 2026).
//
// Only ever a photo of that bar: no stock pictures, nothing generated (Gavin,
// Dec 28 2026). A bar without one shows its price.

import type { ImageSourcePropType } from 'react-native';

export type BarPhoto = {
  /** Square, for the bar's page. */
  hero: ImageSourcePropType;
  /** Wide, for the list. */
  card: ImageSourcePropType;
  /** Small square. */
  small: ImageSourcePropType;
  author: string;
  license: string;
  /** The photo's page, with the original and its license. */
  url: string;
};

export const BAR_PHOTOS: Record<string, BarPhoto> = {
  'mcsorleys-ev': {
    hero: require('../../assets/bars/mcsorleys-ev.webp'),
    card: require('../../assets/bars/mcsorleys-ev-card.webp'),
    small: require('../../assets/bars/mcsorleys-ev-small.webp'),
    author: 'Kidfly182',
    license: 'CC BY 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:McSorley%27s_Old_Ale_House_July_2026.jpg',
  },
  'ace-bar-abc': {
    hero: require('../../assets/bars/ace-bar-abc.webp'),
    card: require('../../assets/bars/ace-bar-abc-card.webp'),
    small: require('../../assets/bars/ace-bar-abc-small.webp'),
    author: 'Billie Grace Ward',
    license: 'CC BY 2.0',
    url: 'https://commons.wikimedia.org/wiki/File:Ace_Bar_%2841834946202%29.jpg',
  },
  'arlenes-grocery-les': {
    hero: require('../../assets/bars/arlenes-grocery-les.webp'),
    card: require('../../assets/bars/arlenes-grocery-les-card.webp'),
    small: require('../../assets/bars/arlenes-grocery-les-small.webp'),
    author: 'Eden, Janine and Jim',
    license: 'CC BY 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:Outside_Arlene%27s_Grocery.jpg',
  },
  'rudys-bar-grill-hk': {
    hero: require('../../assets/bars/rudys-bar-grill-hk.webp'),
    card: require('../../assets/bars/rudys-bar-grill-hk-card.webp'),
    small: require('../../assets/bars/rudys-bar-grill-hk-small.webp'),
    author: 'Chris06',
    license: 'CC BY-SA 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:2013_Rudy%27s_Bar_%26_Grill_627_9th_Avenue_Manhattan.jpg',
  },
  'sylvias-hrlm': {
    hero: require('../../assets/bars/sylvias-hrlm.webp'),
    card: require('../../assets/bars/sylvias-hrlm-card.webp'),
    small: require('../../assets/bars/sylvias-hrlm-small.webp'),
    author: 'Ajay Suresh',
    license: 'CC BY 2.0',
    url: 'https://commons.wikimedia.org/wiki/File:Harlem_-_Sylvia%27s_Restaurant_%2848555310372%29.jpg',
  },
  'cubbyhole-wv': {
    hero: require('../../assets/bars/cubbyhole-wv.webp'),
    card: require('../../assets/bars/cubbyhole-wv-card.webp'),
    small: require('../../assets/bars/cubbyhole-wv-small.webp'),
    author: 'Jim.henderson',
    license: 'CC BY 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:281_W12_Cubbyhole_2021_jeh.jpg',
  },
  'dante-gv': {
    hero: require('../../assets/bars/dante-gv.webp'),
    card: require('../../assets/bars/dante-gv-card.webp'),
    small: require('../../assets/bars/dante-gv-small.webp'),
    author: 'Bex Walton',
    license: 'CC BY 2.0',
    url: 'https://commons.wikimedia.org/wiki/File:Dante%2C_Greenwich_Village.jpg',
  },
  'juke-bar-ev': {
    hero: require('../../assets/bars/juke-bar-ev.webp'),
    card: require('../../assets/bars/juke-bar-ev-card.webp'),
    small: require('../../assets/bars/juke-bar-ev-small.webp'),
    author: 'Eden, Janine and Jim',
    license: 'CC BY 2.0',
    url: 'https://commons.wikimedia.org/wiki/File:Juke_Bar_%2850165196648%29.jpg',
  },
  'gage-and-tollner-dtbk': {
    hero: require('../../assets/bars/gage-and-tollner-dtbk.webp'),
    card: require('../../assets/bars/gage-and-tollner-dtbk-card.webp'),
    small: require('../../assets/bars/gage-and-tollner-dtbk-small.webp'),
    author: 'ajay_suresh',
    license: 'CC BY 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:Gage_and_Tollner_%2855268324221%29.jpg',
  },
  'sunnys-bar-rh': {
    hero: require('../../assets/bars/sunnys-bar-rh.webp'),
    card: require('../../assets/bars/sunnys-bar-rh-card.webp'),
    small: require('../../assets/bars/sunnys-bar-rh-small.webp'),
    author: 'Eden, Janine and Jim',
    license: 'CC BY 2.0',
    url: 'https://commons.wikimedia.org/wiki/File:Sunny%27s_Bar_%2853022807640%29.jpg',
  },
};

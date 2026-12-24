// Happy hour deal TYPES, plus the copy of the deals that ships inside the app.
//
// The deals themselves live in data/deals.json (repo root). That file is the
// one source of truth: the refresh job (scripts/refresh-deals.mjs) checks it
// every day and publishes it as the live feed, and the app downloads that feed
// on launch (src/lib/feed.ts). The copy bundled here is only the fallback for
// a first launch with no internet.
//
// RULES (from the project):
//   - Every place needs a sourceUrl and the date that source last checked it.
//   - Prices are what the source printed. If a source gave no price, the item
//     has no `price` and ranks lowest.
//   - Pins are placed from the street address and can be off by a block.
//     The deal collector (scripts/collect-deals.mjs) replaces them with exact
//     Google Places coordinates when it runs.
//
// Researched 10 Dec 2026. Guides used:
//   happy-hour.nyc area pages (each deal re-checked against the bar's own
//   menu, Oct to Nov 2026), The Infatuation (June 2026), Time Out (2025).

/** Neighborhood keys. Manhattan ones match happy-hour.nyc's area pages. */
export const AREA_LABEL = {
  // Brooklyn and Queens
  williamsburg: 'Williamsburg',
  greenpoint: 'Greenpoint',
  dumbo: 'DUMBO',
  lic: 'Long Island City',
  'south-slope': 'South Slope',
  gowanus: 'Gowanus',
  'carroll-gardens': 'Carroll Gardens',
  'cobble-hill': 'Cobble Hill',
  'boerum-hill': 'Boerum Hill',
  'red-hook': 'Red Hook',
  sunnyside: 'Sunnyside',
  woodside: 'Woodside',
  'jackson-heights': 'Jackson Heights',
  'east-williamsburg': 'East Williamsburg',
  bushwick: 'Bushwick',
  'bed-stuy': 'Bed-Stuy',
  'crown-heights': 'Crown Heights',
  'clinton-hill': 'Clinton Hill',
  'prospect-heights': 'Prospect Heights',
  'fort-greene': 'Fort Greene',
  'downtown-brooklyn': 'Downtown Brooklyn',
  'brooklyn-heights': 'Brooklyn Heights',
  'park-slope': 'Park Slope',
  astoria: 'Astoria',
  ridgewood: 'Ridgewood',
  // Manhattan, south to north
  fidi: 'Financial District',
  'south-street-seaport': 'South Street Seaport',
  tribeca: 'Tribeca',
  chinatown: 'Chinatown',
  'lower-east-side': 'Lower East Side',
  soho: 'SoHo',
  nolita: 'Nolita',
  noho: 'NoHo',
  'alphabet-city': 'Alphabet City',
  'east-village': 'East Village',
  'greenwich-village': 'Greenwich Village',
  'west-village': 'West Village',
  meatpacking: 'Meatpacking',
  'union-square': 'Union Square',
  chelsea: 'Chelsea',
  flatiron: 'Flatiron',
  gramercy: 'Gramercy',
  'kips-bay': 'Kips Bay',
  nomad: 'NoMad',
  'murray-hill': 'Murray Hill',
  koreatown: 'Koreatown',
  'garment-district': 'Garment District',
  'penn-station': 'Penn Station',
  'hudson-yards': 'Hudson Yards',
  'grand-central': 'Grand Central',
  'midtown-east': 'Midtown East',
  midtown: 'Midtown',
  'times-square': 'Times Square',
  'theater-district': 'Theater District',
  'hells-kitchen': "Hell's Kitchen",
  'columbus-circle': 'Columbus Circle',
  'upper-west-side': 'Upper West Side',
  ues: 'Upper East Side',
  'morningside-heights': 'Morningside Heights',
  harlem: 'Harlem',
  'east-harlem': 'East Harlem',
  'hamilton-heights': 'Hamilton Heights',
  'washington-heights': 'Washington Heights',
  inwood: 'Inwood',
} as const;

export type Area = keyof typeof AREA_LABEL;

/**
 * cocktail: cocktails, martinis, margaritas, spritzes, frozen drinks
 * well: well/house mixed drinks and shots
 * beer, wine: by the glass/can/bottle
 * combo: beer + shot, or a drink + food bundle
 * oysters: price is per oyster
 * food: bar food, or a cheap-eats dish
 * admission: entry to a museum, garden, show or event (price 0 = free;
 *   leave price out for pay-what-you-wish and say so in the label)
 */
export type DealKind = 'cocktail' | 'well' | 'beer' | 'wine' | 'combo' | 'oysters' | 'food' | 'admission';

/**
 * What kind of cheap thing a place is. Missing = 'happy-hour' (all places
 * before Dec 2026 were happy hours).
 *  happy-hour  time-limited drink/food deals
 *  free        free or pay-what-you-wish entry windows (museum free nights etc.)
 *  cheap-eats  a full meal for $10 or less, any time it's open (windows = opening hours)
 *  all-day     a bar whose REGULAR prices hit the drink caps ($5 beer, $10
 *              cocktails) whenever it's open (windows = opening hours)
 */
export type Category = 'happy-hour' | 'free' | 'cheap-eats' | 'all-day';

export type DealItem = {
  label: string;
  kind: DealKind;
  /** Dollars. Leave out for "$2 off" style deals with no final price. */
  price?: number;
  /** Only on these days (0 = Sunday ... 6 = Saturday). Default: every window. */
  days?: number[];
  /**
   * Only sold between these times, 24h "HH:MM", when that's shorter than the
   * window (e.g. "$9 martinis 6 to 8"). Both or neither. An end earlier than
   * the start runs past midnight.
   */
  start?: string;
  end?: string;
};

export type DealWindow = {
  /** 0 = Sunday ... 6 = Saturday */
  days: number[];
  /** 24h "HH:MM". If end is earlier than start, it runs past midnight. */
  start: string;
  end: string;
  /**
   * Only these weeks of the month: 1 = the first of that weekday in the
   * month (e.g. first Friday), 3 = the third, 5 = the fifth. Default: every week.
   */
  weeks?: number[];
};

export type Place = {
  id: string;
  name: string;
  /** Default 'happy-hour'. */
  category?: Category;
  area: Area;
  address: string;
  latitude: number;
  longitude: number;
  windows: DealWindow[];
  items: DealItem[];
  /** Google's id for this bar, for its photo (scripts/match-places.mjs). */
  googlePlaceId?: string;
  /** Fine print, like "bar seats only". */
  note?: string;
  sourceName: string;
  sourceUrl: string;
  /** Last date a person, the source, or 2+ app users confirmed this deal. */
  lastChecked: string; // YYYY-MM-DD
  /** Set by the daily refresh job. Missing = not checked by the job yet. */
  freshness?: Freshness;
};

/**
 * What the refresh job found last time it ran.
 *  ok           the source page still shows this deal (prices/times found)
 *  changed      the source page changed and our prices/times weren't all found
 *  unreachable  the source page couldn't be loaded (3 tries)
 *  reported     app users said it's wrong (more No than Yes this week, 2+ No)
 *  gone         users report it closed or the happy hour ended; hidden from the map
 */
export type FreshnessStatus = 'ok' | 'changed' | 'unreachable' | 'reported' | 'gone';

export type Freshness = {
  status: FreshnessStatus;
  /** When the job last looked at the source (ISO). */
  checkedAt: string;
  /** Short reason shown in the app, e.g. "Beer price not found on source". */
  note?: string;
  /** Community answers in the last 7 days. */
  yes7d?: number;
  no7d?: number;
};

/** Shape of data/deals.json and of the live feed the app downloads. */
export type DealsFeed = {
  version: 1;
  /** When this file was last written (ISO). */
  updatedAt: string;
  places: Place[];
};

import bundled from '../../data/deals.json';

/** The deals that ship inside the app (fallback when the feed can't load). */
export const BUNDLED_FEED = bundled as DealsFeed;
export const PLACES: Place[] = BUNDLED_FEED.places;

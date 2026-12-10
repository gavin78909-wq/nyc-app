// Happy hour deals for the first three test areas: Williamsburg, Greenpoint
// and the Upper East Side.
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

export type Area = 'williamsburg' | 'greenpoint' | 'ues';

export const AREA_LABEL: Record<Area, string> = {
  williamsburg: 'Williamsburg',
  greenpoint: 'Greenpoint',
  ues: 'Upper East Side',
};

/**
 * cocktail: cocktails, martinis, margaritas, spritzes, frozen drinks
 * well: well/house mixed drinks and shots
 * beer, wine: by the glass/can/bottle
 * combo: beer + shot, or a drink + food bundle
 * oysters: price is per oyster
 * food: bar food
 */
export type DealKind = 'cocktail' | 'well' | 'beer' | 'wine' | 'combo' | 'oysters' | 'food';

export type DealItem = {
  label: string;
  kind: DealKind;
  /** Dollars. Leave out for "$2 off" style deals with no final price. */
  price?: number;
  /** Only on these days (0 = Sunday ... 6 = Saturday). Default: every window. */
  days?: number[];
};

export type DealWindow = {
  /** 0 = Sunday ... 6 = Saturday */
  days: number[];
  /** 24h "HH:MM". If end is earlier than start, it runs past midnight. */
  start: string;
  end: string;
};

export type Place = {
  id: string;
  name: string;
  area: Area;
  address: string;
  latitude: number;
  longitude: number;
  windows: DealWindow[];
  items: DealItem[];
  /** Fine print, like "bar seats only". */
  note?: string;
  sourceName: string;
  sourceUrl: string;
  lastChecked: string; // YYYY-MM-DD
};

// Day shortcuts
const SUN = 0, MON = 1, TUE = 2, WED = 3, THU = 4, FRI = 5, SAT = 6;
const WEEKDAYS = [MON, TUE, WED, THU, FRI];
const DAILY = [SUN, MON, TUE, WED, THU, FRI, SAT];

// Sources
const HH_WB = {
  sourceName: 'happy-hour.nyc: Williamsburg',
  sourceUrl: 'https://happy-hour.nyc/brooklyn/williamsburg-happy-hour',
  lastChecked: '2026-10-28',
};
const HH_GP = {
  sourceName: 'happy-hour.nyc: Greenpoint',
  sourceUrl: 'https://happy-hour.nyc/brooklyn/greenpoint-happy-hour',
  lastChecked: '2026-11-01',
};
const HH_UES = {
  sourceName: 'happy-hour.nyc: Upper East Side',
  sourceUrl: 'https://happy-hour.nyc/manhattan/upper-east-side-happy-hour',
  lastChecked: '2026-10-28',
};
const INF_BK = {
  sourceName: 'The Infatuation: Best Brooklyn Happy Hours',
  sourceUrl: 'https://www.theinfatuation.com/new-york/guides/the-best-brooklyn-happy-hours',
  lastChecked: '2026-06-30',
};
const TIMEOUT = {
  sourceName: 'Time Out: Best Happy Hours in NYC',
  sourceUrl: 'https://www.timeout.com/newyork/bars/the-best-happy-hours-in-nyc',
  lastChecked: '2025-03-07',
};

/**
 * Upper East Side pin from the street grid. `street` is the cross street
 * (E 86th = 86) and `ave` counts avenues east of Lexington
 * (Lex 0, 3rd 1, 2nd 2, 1st 3, York 4). Accurate to about a block.
 */
function ues(street: number, ave: number) {
  return {
    latitude: +(40.7795 + (street - 86) * 0.00063 - ave * 0.00083).toFixed(5),
    longitude: +(-73.9558 + (street - 86) * 0.000461 + ave * 0.001976).toFixed(5),
  };
}

export const PLACES: Place[] = [
  // ───────────────────────── Williamsburg ─────────────────────────
  {
    id: 'hole-in-the-wall-wburg',
    name: 'Hole In The Wall',
    area: 'williamsburg',
    address: '292 Bedford Ave, Brooklyn, NY 11211',
    latitude: 40.714, longitude: -73.9614,
    windows: [{ days: WEEKDAYS, start: '15:00', end: '18:00' }],
    items: [
      { label: 'Draft beer', kind: 'beer', price: 5 },
      { label: 'Cocktails', kind: 'cocktail', price: 10 },
      { label: 'Wine of the day', kind: 'wine', price: 10 },
      { label: 'Sliders', kind: 'food', price: 6 },
      { label: 'Fries', kind: 'food', price: 6 },
    ],
    ...HH_WB,
  },
  {
    id: 'mugs-ale-house',
    name: 'Mugs Ale House',
    area: 'williamsburg',
    address: '125 Bedford Ave, Brooklyn, NY 11249',
    latitude: 40.7198, longitude: -73.9547,
    windows: [{ days: WEEKDAYS, start: '12:00', end: '18:00' }],
    items: [
      { label: '$2 off beer', kind: 'beer' },
      { label: '$2 off draft wine', kind: 'wine' },
      { label: '$2 off well drinks', kind: 'well' },
    ],
    ...HH_WB,
  },
  {
    id: 'the-bedford',
    name: 'The Bedford',
    area: 'williamsburg',
    address: '110 Bedford Ave, Brooklyn, NY 11249',
    latitude: 40.7203, longitude: -73.9543,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Pacifico draft', kind: 'beer', price: 7 },
      { label: 'Mini martinis', kind: 'cocktail', price: 10 },
      { label: 'Margaritas', kind: 'cocktail', price: 10 },
      { label: 'Wine', kind: 'wine', price: 10 },
      { label: 'Bites', kind: 'food', price: 10 },
    ],
    ...HH_WB,
    lastChecked: '2026-11-15',
  },
  {
    id: 'layla',
    name: 'Layla',
    area: 'williamsburg',
    address: '352 Bedford Ave, Brooklyn, NY 11249',
    latitude: 40.711, longitude: -73.962,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '18:00' }],
    items: [
      { label: 'Oysters (each)', kind: 'oysters', price: 2 },
      { label: 'Draft beer', kind: 'beer', price: 6 },
      { label: 'Negronis, martinis, spritzes', kind: 'cocktail', price: 12 },
    ],
    ...HH_WB,
  },
  {
    id: 'gran-torino',
    name: 'Gran Torino',
    area: 'williamsburg',
    address: '131 Berry St, Brooklyn, NY 11249',
    latitude: 40.7194, longitude: -73.96,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'House wine or prosecco', kind: 'wine', price: 9 },
      { label: 'Well drinks', kind: 'well', price: 10 },
      { label: 'Margherita pizza', kind: 'food', price: 10 },
      { label: 'Cocktails', kind: 'cocktail', price: 13 },
      { label: '$2 off tap beer', kind: 'beer' },
    ],
    note: 'Also a late happy hour (Mon to Thu from 9:30 PM).',
    ...HH_WB,
  },
  {
    id: 'bar-blondeau',
    name: 'Bar Blondeau',
    area: 'williamsburg',
    address: '80 Wythe Ave, 6th floor, Brooklyn, NY 11249',
    latitude: 40.7219, longitude: -73.9578,
    windows: [{ days: WEEKDAYS, start: '17:00', end: '19:00' }],
    items: [
      { label: 'Wine du jour', kind: 'wine', price: 9 },
      { label: 'Coppertone or Upstate Spritz', kind: 'cocktail', price: 11 },
    ],
    note: 'Bar seats only.',
    ...HH_WB,
  },
  {
    id: 'le-crocodile',
    name: 'Le Crocodile',
    area: 'williamsburg',
    address: '80 Wythe Ave, Brooklyn, NY 11249',
    latitude: 40.7217, longitude: -73.9581,
    windows: [{ days: WEEKDAYS, start: '17:00', end: '19:00' }],
    items: [
      { label: 'Select cocktails (usually $19+)', kind: 'cocktail', price: 9 },
      { label: 'Select wines', kind: 'wine', price: 9 },
    ],
    note: 'Bar only.',
    ...HH_WB,
  },
  {
    id: 'berry-park',
    name: 'Berry Park',
    area: 'williamsburg',
    address: '4 Berry St, Brooklyn, NY 11249',
    latitude: 40.7226, longitude: -73.9563,
    windows: [
      { days: [TUE, WED, THU], start: '16:00', end: '19:00' },
      { days: [FRI], start: '15:00', end: '19:00' },
    ],
    items: [
      { label: 'Weihenstephan Hefeweizen or Michelob Ultra', kind: 'beer', price: 5 },
      { label: 'Buffalo chicken slider', kind: 'food', price: 5 },
      { label: 'Bratwurst', kind: 'food', price: 7 },
      { label: 'Radeberger (half liter)', kind: 'beer', price: 8 },
      { label: 'Spritz', kind: 'cocktail', price: 10 },
    ],
    ...HH_WB,
  },
  {
    id: 'lighthouse-bk',
    name: 'Lighthouse',
    area: 'williamsburg',
    address: '145 Borinquen Pl, Brooklyn, NY 11211',
    latitude: 40.7098, longitude: -73.9558,
    windows: [{ days: DAILY, start: '17:00', end: '18:00' }],
    items: [
      { label: 'Oysters (each)', kind: 'oysters', price: 1 },
      { label: 'Daily cocktail', kind: 'cocktail', price: 10 },
      { label: 'Wine by the glass', kind: 'wine', price: 10 },
      { label: 'Burger', kind: 'food', price: 10 },
    ],
    ...HH_WB,
  },
  {
    id: 'kinda-nice',
    name: 'Kinda Nice',
    area: 'williamsburg',
    address: '168 Borinquen Pl, Brooklyn, NY 11211',
    latitude: 40.7099, longitude: -73.9541,
    windows: [{ days: DAILY, start: '17:00', end: '19:00' }],
    items: [
      { label: "'Tini tini (Grey Goose or Neversink gin)", kind: 'cocktail', price: 8 },
      { label: "Two 'tini tinis + fries", kind: 'combo', price: 20 },
      { label: '$2 off draft beer and wine', kind: 'beer' },
    ],
    ...INF_BK,
  },
  {
    id: 'maracuja',
    name: 'Maracuja',
    area: 'williamsburg',
    address: '279 Grand St, Brooklyn, NY 11211',
    latitude: 40.7127, longitude: -73.9586,
    windows: [{ days: DAILY, start: '17:00', end: '19:00' }],
    items: [
      { label: 'Draft beer', kind: 'beer', price: 6 },
      { label: 'Cocktails', kind: 'cocktail', price: 9 },
      { label: 'Frozen drinks', kind: 'cocktail', price: 9 },
      { label: 'Glass of wine', kind: 'wine', price: 9 },
    ],
    ...HH_WB,
  },
  {
    id: 'blinkys',
    name: "Blinky's Bar",
    area: 'williamsburg',
    address: '609 Grand St, Brooklyn, NY 11211',
    latitude: 40.7114, longitude: -73.9481,
    windows: [{ days: WEEKDAYS, start: '17:00', end: '20:00' }],
    items: [
      { label: 'Beer and a shot', kind: 'combo', price: 6 },
      { label: 'Wine by the glass', kind: 'wine', price: 9 },
      { label: 'Cocktail and draft discounts', kind: 'cocktail' },
    ],
    ...HH_WB,
  },
  {
    id: 'otb',
    name: 'OTB',
    area: 'williamsburg',
    address: '141 Broadway, Brooklyn, NY 11211',
    latitude: 40.7105, longitude: -73.9649,
    windows: [
      { days: WEEKDAYS, start: '16:00', end: '18:00' },
      { days: [SAT, SUN], start: '12:00', end: '16:00' },
    ],
    items: [
      { label: 'Hot dog', kind: 'food', price: 6 },
      { label: 'Beer and a shot', kind: 'combo', price: 9 },
      { label: 'Half-dozen oysters', kind: 'oysters', price: 1.5 },
      { label: 'Aperol spritz', kind: 'cocktail', price: 10 },
      { label: 'House wine', kind: 'wine', price: 10 },
      { label: 'Margaritas and martinis', kind: 'cocktail', price: 12 },
    ],
    note: 'Oysters are $9 a half-dozen ($1.50 each).',
    ...HH_WB,
  },
  {
    id: 'lavender-lake',
    name: 'Lavender Lake',
    area: 'williamsburg',
    address: '53 Broadway, Brooklyn, NY 11249',
    latitude: 40.7106, longitude: -73.9672,
    windows: [
      { days: [TUE], start: '16:00', end: '19:00' },
      { days: [WED, THU, FRI], start: '12:00', end: '19:00' },
    ],
    items: [
      { label: 'Estrella can', kind: 'beer', price: 3 },
      { label: 'Pilsner', kind: 'beer', price: 6 },
      { label: 'White wine', kind: 'wine', price: 8 },
      { label: 'Cocktails', kind: 'cocktail', price: 12 },
      { label: 'Cheeseburger + draft', kind: 'combo', price: 15 },
    ],
    note: 'Prices are from a 2024 menu; please confirm.',
    ...HH_WB,
  },
  {
    id: 'ainslie',
    name: 'Ainslie',
    area: 'williamsburg',
    address: '76 Ainslie St, Brooklyn, NY 11211',
    latitude: 40.7118, longitude: -73.9497,
    windows: [
      { days: [MON, TUE, WED, THU], start: '17:00', end: '19:00' },
      { days: [FRI], start: '16:00', end: '19:00' },
      { days: [SUN], start: '18:00', end: '20:00' },
    ],
    items: [
      { label: 'Drafts, cans and bottles', kind: 'beer', price: 6 },
      { label: 'Wine', kind: 'wine', price: 8 },
      { label: 'Pizza', kind: 'food', price: 10 },
      { label: 'House spritzes', kind: 'cocktail', price: 12 },
    ],
    note: 'Bites from $6 on the patio and at the wine bar.',
    ...HH_WB,
    lastChecked: '2026-11-15',
  },
  {
    id: 'union-pool',
    name: 'Union Pool',
    area: 'williamsburg',
    address: '484 Union Ave, Brooklyn, NY 11211',
    latitude: 40.7154, longitude: -73.9516,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Tacos from the backyard truck', kind: 'food', price: 3 },
      { label: 'Beer', kind: 'beer', price: 5 },
      { label: 'Wine', kind: 'wine', price: 8 },
      { label: 'Well drinks', kind: 'well', price: 8 },
    ],
    ...HH_WB,
    lastChecked: '2026-11-15',
  },
  {
    id: 'baba-on-withers',
    name: 'BABA on Withers',
    area: 'williamsburg',
    address: '47 Withers St, Brooklyn, NY 11211',
    latitude: 40.718, longitude: -73.9497,
    windows: [
      { days: [SUN, MON, TUE, WED, THU], start: '17:00', end: '19:00' },
      { days: DAILY, start: '22:00', end: '02:00' },
    ],
    items: [
      { label: "Yesterday's Wine (glass)", kind: 'wine', price: 9 },
      { label: 'Spicy margarita or espresso martini', kind: 'cocktail', price: 11 },
    ],
    ...HH_WB,
  },
  {
    id: 'the-richardson',
    name: 'The Richardson',
    area: 'williamsburg',
    address: '451 Graham Ave, Brooklyn, NY 11211',
    latitude: 40.7182, longitude: -73.9444,
    windows: [
      { days: [MON, TUE, WED, THU], start: '16:00', end: '18:00' },
      { days: [FRI, SAT, SUN], start: '14:00', end: '18:00' },
    ],
    items: [
      { label: 'Gin or vodka martini', kind: 'cocktail', price: 11 },
      { label: 'Spritzes', kind: 'cocktail', price: 11 },
      { label: 'Loire red or white', kind: 'wine', price: 11 },
    ],
    ...HH_WB,
  },
  {
    id: 'lamonte',
    name: 'Lamonte',
    area: 'williamsburg',
    address: '557 Driggs Ave, Brooklyn, NY 11211',
    latitude: 40.7183, longitude: -73.9548,
    windows: [
      { days: [MON, TUE, WED, THU], start: '17:00', end: '23:00' },
      { days: [SUN], start: '12:00', end: '22:00' },
      { days: [FRI, SAT], start: '12:00', end: '19:00' },
    ],
    items: [
      { label: 'Oysters (6 minimum)', kind: 'oysters', price: 2.5 },
      { label: 'Martinis', kind: 'cocktail', price: 10 },
      { label: 'Bubbles', kind: 'wine', price: 10 },
    ],
    note: 'Food must be ordered with a drink. 21+ after 5 PM.',
    ...HH_WB,
  },
  {
    id: 'francie',
    name: 'Francie',
    area: 'williamsburg',
    address: '134 Broadway, Brooklyn, NY 11249',
    latitude: 40.7099, longitude: -73.9651,
    windows: [
      { days: [MON, TUE, WED, THU], start: '17:30', end: '19:00' },
      { days: [FRI], start: '17:00', end: '18:30' },
    ],
    items: [
      { label: 'Wine', kind: 'wine', price: 9 },
      { label: "Teeny 'tinis", kind: 'cocktail', price: 12 },
    ],
    note: 'At the bar only.',
    ...INF_BK,
  },
  {
    id: 'kokomo',
    name: 'Kokomo',
    area: 'williamsburg',
    address: '65 Kent Ave, Brooklyn, NY 11249',
    latitude: 40.7218, longitude: -73.9604,
    windows: [{ days: [TUE, WED, THU, FRI], start: '11:00', end: '19:00' }],
    items: [
      { label: 'Beer', kind: 'beer', price: 6 },
      { label: 'Wine', kind: 'wine', price: 7 },
      { label: 'Cocktail specials', kind: 'cocktail', price: 10 },
    ],
    note: 'Food deals 5 to 7 PM.',
    ...TIMEOUT,
  },

  // ───────────────────────── Greenpoint ─────────────────────────
  {
    id: 'black-rabbit',
    name: 'Black Rabbit',
    area: 'greenpoint',
    address: '91 Greenpoint Ave, Brooklyn, NY 11222',
    latitude: 40.73, longitude: -73.9586,
    windows: [
      { days: WEEKDAYS, start: '16:00', end: '20:00' },
      { days: [SAT, SUN], start: '14:00', end: '20:00' },
    ],
    items: [
      { label: 'Lager', kind: 'beer', price: 6 },
      { label: 'Pint + bourbon shot', kind: 'combo', price: 10 },
      { label: 'Cocktail du hour', kind: 'cocktail', price: 10 },
    ],
    ...HH_GP,
    lastChecked: '2026-11-15',
  },
  {
    id: 'troost',
    name: 'Troost',
    area: 'greenpoint',
    address: '1011 Manhattan Ave, Brooklyn, NY 11222',
    latitude: 40.734, longitude: -73.9548,
    windows: [{ days: DAILY, start: '16:00', end: '18:00' }],
    items: [
      { label: 'Tap negroni', kind: 'cocktail', price: 9 },
      { label: '$2 off cocktails', kind: 'cocktail' },
      { label: '$1 off beer', kind: 'beer' },
      { label: '$2 off house wine', kind: 'wine' },
    ],
    ...HH_GP,
    lastChecked: '2026-11-15',
  },
  {
    id: 'torst',
    name: 'Tørst',
    area: 'greenpoint',
    address: '615 Manhattan Ave, Brooklyn, NY 11222',
    latitude: 40.7238, longitude: -73.9508,
    windows: [
      { days: [MON, TUE, WED, THU], start: '15:00', end: '18:00' },
      { days: [FRI], start: '12:00', end: '18:00' },
    ],
    items: [
      { label: 'Select cans', kind: 'beer', price: 6 },
      { label: '50% off beer and wine bottles', kind: 'wine' },
    ],
    ...HH_GP,
  },
  {
    id: 'diamond-lil',
    name: 'Diamond Lil',
    area: 'greenpoint',
    address: '179 Nassau Ave, Brooklyn, NY 11222',
    latitude: 40.7239, longitude: -73.9462,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'East Coast oysters (Wed to Fri, 5 to 7)', kind: 'oysters', price: 2, days: [WED, THU, FRI] },
      { label: 'Beer', kind: 'beer', price: 6 },
      { label: 'Wine', kind: 'wine', price: 11 },
      { label: 'Cocktails', kind: 'cocktail', price: 12 },
    ],
    ...HH_GP,
    lastChecked: '2026-11-15',
  },
  {
    id: 'keg-and-lantern',
    name: 'Keg & Lantern',
    area: 'greenpoint',
    address: '97 Nassau Ave, Brooklyn, NY 11222',
    latitude: 40.7231, longitude: -73.9498,
    windows: [{ days: WEEKDAYS, start: '17:00', end: '19:00' }],
    items: [
      { label: 'Any draft', kind: 'beer', price: 6 },
      { label: 'Food + draft combos', kind: 'combo', price: 16 },
    ],
    ...HH_GP,
    lastChecked: '2026-11-15',
  },
  {
    id: 'el-pinguino',
    name: 'El Pingüino',
    area: 'greenpoint',
    address: '25 Greenpoint Ave, Brooklyn, NY 11222',
    latitude: 40.7307, longitude: -73.9604,
    windows: [{ days: DAILY, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Half-off oysters', kind: 'oysters' },
      { label: 'Sherry', kind: 'wine', price: 12 },
      { label: 'Martini', kind: 'cocktail', price: 12 },
    ],
    note: 'Late menu 10 PM to midnight: $10 sardines, $12 Midori sour.',
    ...HH_GP,
  },
  {
    id: 'broken-land',
    name: 'Broken Land',
    area: 'greenpoint',
    address: '105 Franklin St, Brooklyn, NY 11222',
    latitude: 40.7294, longitude: -73.9577,
    windows: [
      { days: [MON], start: '16:00', end: '19:00' },
      { days: [TUE, WED, THU, FRI], start: '14:00', end: '19:00' },
    ],
    items: [
      { label: 'Modelo', kind: 'beer', price: 5 },
      { label: 'Pacifico', kind: 'beer', price: 6 },
      { label: 'Well drinks', kind: 'well', price: 8 },
      { label: 'Wine', kind: 'wine', price: 8 },
      { label: 'Fries', kind: 'food', price: 8 },
      { label: 'Frozen piña colada', kind: 'cocktail', price: 10 },
      { label: 'Martinis', kind: 'cocktail', price: 12 },
    ],
    ...HH_GP,
  },
  {
    id: 'temkins',
    name: "Temkin's Bar",
    area: 'greenpoint',
    address: '155 Greenpoint Ave, Brooklyn, NY 11222',
    latitude: 40.7307, longitude: -73.9531,
    windows: [{ days: WEEKDAYS, start: '14:00', end: '20:00' }],
    items: [
      { label: 'Narragansett and a shot', kind: 'combo', price: 6 },
      { label: 'XL pilsner', kind: 'beer', price: 9 },
      { label: 'Highballs', kind: 'well', price: 9 },
      { label: 'Draft cocktails', kind: 'cocktail', price: 10 },
    ],
    ...HH_GP,
    lastChecked: '2026-11-15',
  },
  {
    id: 'greenpoint-fish',
    name: 'Greenpoint Fish & Lobster Co.',
    area: 'greenpoint',
    address: '114 Nassau Ave, Brooklyn, NY 11222',
    latitude: 40.7235, longitude: -73.9489,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '18:00' }],
    items: [
      { label: 'Burger and a beer', kind: 'combo', price: 20 },
      { label: 'Oyster happy hour', kind: 'oysters' },
    ],
    note: 'The guide lists two addresses and two time windows; please confirm.',
    ...HH_GP,
  },
  {
    id: 'sereneco',
    name: 'Sereneco',
    area: 'greenpoint',
    address: '113 Franklin St, Brooklyn, NY 11222',
    latitude: 40.7297, longitude: -73.9575,
    windows: [
      { days: [SUN, MON, TUE, WED, THU], start: '16:00', end: '19:00' },
      { days: [FRI, SAT], start: '16:00', end: '18:00' },
    ],
    items: [
      { label: 'Oysters (each)', kind: 'oysters', price: 2 },
      { label: 'Beers', kind: 'beer', price: 5 },
      { label: 'House focaccia', kind: 'food', price: 5 },
      { label: 'Cocktails', kind: 'cocktail', price: 10 },
      { label: 'Wine', kind: 'wine', price: 10 },
      { label: 'Burger + beer', kind: 'combo', price: 20 },
    ],
    note: 'Time Out lists $5 and $6 beers. Hours from happy-hour.nyc.',
    ...TIMEOUT,
  },
  {
    id: 'socceria',
    name: 'Socceria',
    area: 'greenpoint',
    address: '46 Norman Ave, Brooklyn, NY 11222',
    latitude: 40.7253, longitude: -73.9549,
    windows: [{ days: DAILY, start: '16:00', end: '18:00' }],
    items: [
      { label: 'Tecate', kind: 'beer', price: 4 },
      { label: 'Discounted bites', kind: 'food' },
    ],
    ...INF_BK,
  },
  {
    id: 'peek-inn',
    name: 'Peek Inn',
    area: 'greenpoint',
    address: '38 Driggs Ave, Brooklyn, NY 11222',
    latitude: 40.7231, longitude: -73.9476,
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Beer and a shot', kind: 'combo', price: 5 },
      { label: 'Two hot dogs or two sliders', kind: 'food', price: 10 },
      { label: 'Martinis', kind: 'cocktail', price: 10 },
    ],
    ...INF_BK,
  },

  // ───────────────────────── Upper East Side ─────────────────────────
  {
    id: 'the-sefton',
    name: 'The Sefton',
    area: 'ues',
    address: '1373 1st Ave, New York, NY 10021',
    ...ues(73, 3),
    windows: [{ days: WEEKDAYS, start: '11:00', end: '19:00' }],
    items: [
      { label: 'Domestic bottle', kind: 'beer', price: 6 },
      { label: 'Stella or Narragansett draft', kind: 'beer', price: 7 },
      { label: 'Wine, negroni, old fashioned, mule, margarita', kind: 'cocktail', price: 10 },
      { label: 'Flatbread', kind: 'food', price: 12 },
    ],
    ...HH_UES,
  },
  {
    id: 'stumble-inn',
    name: 'The Stumble Inn',
    area: 'ues',
    address: '1454 2nd Ave, New York, NY 10021',
    ...ues(76, 2),
    windows: [
      { days: [MON, TUE, WED, THU, FRI, SAT], start: '12:00', end: '19:00' },
      { days: [SUN], start: '12:00', end: '23:00' },
    ],
    items: [
      { label: 'Bud cans (Sat)', kind: 'beer', price: 4, days: [SAT] },
      { label: 'Drafts (Sat and Sun)', kind: 'beer', price: 5, days: [SAT, SUN] },
      { label: 'Tullamore shots (Sun)', kind: 'well', price: 5, days: [SUN] },
      { label: 'Half off the bar (weekdays)', kind: 'well', days: WEEKDAYS },
    ],
    ...HH_UES,
  },
  {
    id: 'sutton-bar-room',
    name: 'Sutton Bar Room',
    area: 'ues',
    address: '1074 1st Ave, New York, NY 10022',
    ...ues(59, 3),
    windows: [
      { days: [MON, WED], start: '16:00', end: '21:00' },
      { days: [TUE, THU], start: '16:00', end: '20:00' },
      { days: [FRI], start: '14:00', end: '20:00' },
      { days: [SAT, SUN], start: '12:00', end: '19:00' },
      { days: [SUN, MON, TUE], start: '23:00', end: '02:00' },
    ],
    items: [
      { label: 'Bottles and cans', kind: 'beer', price: 5 },
      { label: 'Drafts', kind: 'beer', price: 5 },
      { label: 'Wine', kind: 'wine', price: 6 },
      { label: 'Well drinks', kind: 'well', price: 6 },
      { label: '$3 off signature cocktails', kind: 'cocktail' },
    ],
    note: 'Drafts are $5 to $6.',
    ...HH_UES,
  },
  {
    id: 'toolbox-bar',
    name: 'The Toolbox Bar',
    area: 'ues',
    address: '1742 2nd Ave, New York, NY 10128',
    ...ues(91, 2),
    windows: [
      { days: WEEKDAYS, start: '16:00', end: '21:00' },
      { days: [SAT, SUN], start: '13:00', end: '21:00' },
    ],
    items: [
      { label: 'Well drinks', kind: 'well', price: 7 },
      { label: 'Wine', kind: 'wine', price: 8 },
      { label: 'Specialty cocktails', kind: 'cocktail', price: 9 },
    ],
    ...HH_UES,
  },
  {
    id: 'pony-bar-ues',
    name: 'The Pony Bar',
    area: 'ues',
    address: '1444 1st Ave, New York, NY 10021',
    ...ues(75, 3),
    windows: [
      { days: [MON], start: '15:00', end: '24:00' },
      { days: [TUE, WED, THU, FRI], start: '16:20', end: '18:20' },
    ],
    items: [
      { label: 'Taco', kind: 'food', price: 3 },
      { label: 'Drafts, draught cocktails, wine, wells', kind: 'beer', price: 8 },
    ],
    ...HH_UES,
  },
  {
    id: 'the-hunterian',
    name: 'The Hunterian',
    area: 'ues',
    address: '413 E 70th St, New York, NY 10021',
    ...ues(70, 3.5),
    windows: [
      { days: [MON], start: '16:00', end: '24:00' },
      { days: [TUE, WED, THU, FRI, SAT], start: '16:00', end: '19:00' },
    ],
    items: [
      { label: 'Well drinks and shots', kind: 'well', price: 7 },
      { label: 'Wine', kind: 'wine', price: 9 },
      { label: '$2 off drafts', kind: 'beer' },
    ],
    ...HH_UES,
    lastChecked: '2026-11-15',
  },
  {
    id: 'third-ave-ale-house',
    name: 'Third Avenue Ale House',
    area: 'ues',
    address: '1644 3rd Ave, New York, NY 10128',
    ...ues(92, 1),
    windows: [
      { days: WEEKDAYS, start: '16:00', end: '19:00' },
      { days: [SAT, SUN], start: '12:00', end: '16:00' },
      { days: DAILY, start: '21:00', end: '02:00' },
    ],
    items: [
      { label: 'Cans', kind: 'beer', price: 5 },
      { label: 'Food and drinks after 9 PM', kind: 'well', price: 5 },
      { label: 'Drafts', kind: 'beer', price: 6 },
      { label: 'Well drinks', kind: 'well', price: 6 },
      { label: 'Draft wine', kind: 'wine', price: 8 },
    ],
    ...HH_UES,
    lastChecked: '2026-11-15',
  },
  {
    id: 'ethyls',
    name: "Ethyl's Alcohol & Food",
    area: 'ues',
    address: '1629 2nd Ave, New York, NY 10028',
    ...ues(85, 2),
    windows: [
      { days: [TUE, WED, THU, FRI, SAT], start: '17:00', end: '19:00' },
      { days: [TUE, WED, THU], start: '22:00', end: '02:00' },
      { days: [SUN], start: '16:00', end: '02:00' },
    ],
    items: [
      { label: "Fi'dolla Burger", kind: 'food', price: 5 },
      { label: 'Tap beer', kind: 'beer', price: 7 },
      { label: 'Wine', kind: 'wine', price: 9 },
      { label: 'Beer and a shot', kind: 'combo', price: 10 },
    ],
    ...HH_UES,
    lastChecked: '2026-11-15',
  },
  {
    id: 'the-penrose',
    name: 'The Penrose',
    area: 'ues',
    address: '1590 2nd Ave, New York, NY 10028',
    ...ues(83, 2),
    windows: [
      { days: WEEKDAYS, start: '15:00', end: '18:00' },
      { days: DAILY, start: '22:00', end: '02:00' },
    ],
    items: [
      { label: 'Spaten', kind: 'beer', price: 5 },
      { label: 'Select drinks after 10 PM', kind: 'cocktail', price: 10 },
      { label: 'Cocktails and pinots (weekdays)', kind: 'cocktail', price: 12 },
    ],
    ...HH_UES,
  },
  {
    id: 'avoca',
    name: 'Avoca',
    area: 'ues',
    address: '1678 1st Ave, New York, NY 10128',
    ...ues(87, 3),
    windows: [
      { days: [MON, TUE, WED], start: '16:00', end: '19:00' },
      { days: [THU], start: '16:00', end: '02:00' },
    ],
    items: [
      { label: 'Draft beer', kind: 'beer', price: 7 },
      { label: 'Wine', kind: 'wine', price: 9 },
      { label: 'Margarita', kind: 'cocktail', price: 10 },
    ],
    ...HH_UES,
  },
  {
    id: 'festival-cafe',
    name: 'Festivál Café',
    area: 'ues',
    address: '1155 2nd Ave, New York, NY 10065',
    ...ues(61, 2),
    windows: [
      { days: DAILY, start: '16:00', end: '19:00' },
      { days: [TUE], start: '19:00', end: '23:00' },
    ],
    items: [
      { label: 'Market oysters (each)', kind: 'oysters', price: 2 },
      { label: 'Shrimp cocktail (each)', kind: 'food', price: 3 },
      { label: 'Beer', kind: 'beer', price: 6 },
      { label: 'Wine and well drinks', kind: 'wine', price: 12 },
    ],
    ...HH_UES,
  },
  {
    id: 'the-bar-room',
    name: 'The Bar Room',
    area: 'ues',
    address: '117 E 60th St, New York, NY 10022',
    ...ues(60, -0.3),
    windows: [{ days: DAILY, start: '15:00', end: '18:00' }],
    items: [
      { label: 'East Coast oysters (each)', kind: 'oysters', price: 2 },
      { label: 'Michelob Ultra or Bud Light', kind: 'beer', price: 5 },
      { label: 'Wine', kind: 'wine', price: 10 },
      { label: 'Cocktails', kind: 'cocktail', price: 12 },
    ],
    ...HH_UES,
  },
  {
    id: 'felice-83',
    name: 'Felice 83',
    area: 'ues',
    address: '1593 1st Ave, New York, NY 10028',
    ...ues(83, 3),
    windows: [{ days: DAILY, start: '15:30', end: '18:30' }],
    items: [
      { label: 'Forst beer', kind: 'beer', price: 6 },
      { label: 'Felice Martini and other cocktails', kind: 'cocktail', price: 12 },
      { label: 'Wine', kind: 'wine', price: 12 },
    ],
    ...HH_UES,
  },
  {
    id: 'pil-pil',
    name: 'Pil Pil',
    area: 'ues',
    address: '265 E 78th St, New York, NY 10075',
    ...ues(78, 1.65),
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Pan con tomate', kind: 'food', price: 8 },
      { label: 'Beer', kind: 'beer', price: 9 },
      { label: 'Sangria', kind: 'cocktail', price: 10 },
      { label: 'Cava and wine', kind: 'wine', price: 12 },
    ],
    ...HH_UES,
    lastChecked: '2026-11-15',
  },
  {
    id: 'jones-wood-foundry',
    name: 'Jones Wood Foundry',
    area: 'ues',
    address: '401 E 76th St, New York, NY 10021',
    ...ues(76, 3),
    windows: [{ days: WEEKDAYS, start: '16:00', end: '18:00' }],
    items: [
      { label: 'Every draft, including cask', kind: 'beer', price: 8.5 },
      { label: 'House wine', kind: 'wine', price: 10 },
      { label: '25% off appetizers', kind: 'food' },
    ],
    note: 'Bar only.',
    ...HH_UES,
  },
  {
    id: 'five-lamps',
    name: 'The Five Lamps',
    area: 'ues',
    address: '1586 York Ave, New York, NY 10028',
    ...ues(84, 4),
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'House mixed drinks', kind: 'well', price: 7 },
      { label: 'Wine', kind: 'wine', price: 9 },
      { label: 'Cocktail + appetizer', kind: 'combo', price: 10 },
    ],
    ...HH_UES,
  },
  {
    id: 'canyon-road',
    name: 'Canyon Road',
    area: 'ues',
    address: '1470 1st Ave, New York, NY 10075',
    ...ues(77, 3),
    windows: [
      { days: [MON, TUE, WED, THU], start: '16:00', end: '19:00' },
      { days: [FRI, SAT, SUN], start: '15:00', end: '18:00' },
    ],
    items: [
      { label: 'Draft beer', kind: 'beer', price: 7 },
      { label: 'Bucket of six Coronitas', kind: 'beer', price: 18 },
      { label: 'Wine', kind: 'wine', price: 10 },
      { label: 'Margarita', kind: 'cocktail', price: 11 },
    ],
    note: 'The Coronita bucket works out to $3 a beer.',
    ...HH_UES,
  },
  {
    id: 'maya-ues',
    name: 'Maya',
    area: 'ues',
    address: '1191 1st Ave, New York, NY 10065',
    ...ues(65, 3),
    windows: [{ days: DAILY, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Beer', kind: 'beer', price: 6 },
      { label: 'Wine', kind: 'wine', price: 6 },
      { label: 'House margarita', kind: 'cocktail', price: 8 },
    ],
    note: 'Bar and lounge only.',
    ...HH_UES,
  },
  {
    id: 'alvin-public-house',
    name: 'The Alvin Public House',
    area: 'ues',
    address: '406 E 64th St, New York, NY 10065',
    ...ues(64, 3.1),
    windows: [{ days: DAILY, start: '16:00', end: '18:00' }],
    items: [
      { label: 'Trumer or Kona', kind: 'beer', price: 6 },
      { label: 'Wine, sangria, cocktails', kind: 'cocktail', price: 8 },
      { label: 'Tacos', kind: 'food', price: 10 },
      { label: 'Smash burger and fries', kind: 'food', price: 12 },
    ],
    ...HH_UES,
    lastChecked: '2026-11-15',
  },
  {
    id: 'the-milton',
    name: 'The Milton',
    area: 'ues',
    address: '1754 2nd Ave, New York, NY 10128',
    ...ues(92, 2),
    windows: [
      { days: [MON, TUE, WED], start: '15:00', end: '19:00' },
      { days: [THU, FRI], start: '12:00', end: '19:00' },
    ],
    items: [
      { label: 'House liquor', kind: 'well', price: 7 },
      { label: 'Wine', kind: 'wine', price: 7 },
      { label: 'Spritzes', kind: 'cocktail', price: 8 },
      { label: 'Snacks', kind: 'food', price: 9 },
    ],
    note: 'Prices from a spring 2023 menu; please confirm.',
    ...HH_UES,
  },
  {
    id: 'the-jeffrey',
    name: 'The Jeffrey Craft Beer & Bites',
    area: 'ues',
    address: '311 E 60th St, New York, NY 10022',
    ...ues(60, 2.1),
    windows: [{ days: WEEKDAYS, start: '16:00', end: '19:00' }],
    items: [
      { label: 'Oysters (each)', kind: 'oysters', price: 1 },
      { label: 'Draft beer', kind: 'beer', price: 6 },
      { label: 'Cocktails', kind: 'cocktail', price: 10 },
      { label: '$2 off house wine', kind: 'wine' },
    ],
    note: 'Prices from a Feb 2024 guide.',
    sourceName: 'New York Dearest: UES happy hours',
    sourceUrl: 'https://newyorkdearest.com/ues-happy-hour-upper-east-side-nyc/',
    lastChecked: '2024-02-21',
  },
  {
    id: 'cafe-dalsace',
    name: "Cafe D'Alsace",
    area: 'ues',
    address: '1695 2nd Ave, New York, NY 10128',
    ...ues(88, 2),
    windows: [{ days: DAILY, start: '17:00', end: '20:00' }],
    items: [
      { label: 'Beers', kind: 'beer', price: 7 },
      { label: 'Wine', kind: 'wine', price: 10 },
      { label: 'Cocktails', kind: 'cocktail', price: 12 },
    ],
    note: 'At the bar. Food deals 5 to 7 PM.',
    sourceName: 'The Infatuation: NYC Happy Hours',
    sourceUrl: 'https://theinfatuation.com/new-york/guides/happy-hour-nyc',
    lastChecked: '2026-05-29',
  },
];

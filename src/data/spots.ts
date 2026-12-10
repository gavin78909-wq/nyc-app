// Starter spots. RULE: every deal needs a source link and a "last checked"
// date. The app hides deals not re-checked in 60 days (see isFresh below).
//
// These four come from the official NYC Department of Cultural Affairs list,
// checked 10 Dec 2026. Museums ask you to confirm before visiting.

export type Category = 'free-museum' | 'happy-hour' | 'cheap-eats' | 'free-event';

export const CATEGORY_LABEL: Record<Category, string> = {
  'free-museum': 'Free museum',
  'happy-hour': 'Happy hour',
  'cheap-eats': 'Cheap eats',
  'free-event': 'Free event',
};

export type Spot = {
  id: string;
  name: string;
  category: Category;
  latitude: number;
  longitude: number;
  deal: string; // what you get, in one line
  when: string; // days and hours, as the source says them
  price: number; // dollars per person; 0 for free or pay-what-you-wish
  sourceName: string;
  sourceUrl: string;
  lastChecked: string; // YYYY-MM-DD
};

const DCLA = {
  sourceName: 'NYC Cultural Affairs: Free and Suggested Admission',
  sourceUrl: 'https://www.nyc.gov/site/dcla/resources/free-and-suggested-admission.page',
  lastChecked: '2026-12-10',
};

export const SPOTS: Spot[] = [
  {
    id: 'whitney',
    name: 'Whitney Museum of American Art',
    category: 'free-museum',
    latitude: 40.7396,
    longitude: -74.0089,
    deal: 'Free admission',
    when: 'Fridays 5 to 10 PM, and the second Sunday of each month',
    price: 0,
    ...DCLA,
  },
  {
    id: 'moma',
    name: 'MoMA',
    category: 'free-museum',
    latitude: 40.7614,
    longitude: -73.9776,
    deal: 'Free for New York State residents (reservation required)',
    when: 'Fridays 5:30 to 8:30 PM',
    price: 0,
    ...DCLA,
  },
  {
    id: 'guggenheim',
    name: 'Guggenheim Museum',
    category: 'free-museum',
    latitude: 40.783,
    longitude: -73.959,
    deal: 'Pay what you wish',
    when: 'Tuesdays and Sundays 4 to 5:30 PM',
    price: 0,
    ...DCLA,
  },
  {
    id: 'cooper-hewitt',
    name: 'Cooper Hewitt, Smithsonian Design Museum',
    category: 'free-museum',
    latitude: 40.7843,
    longitude: -73.9578,
    deal: 'Pay what you wish',
    when: 'Daily 5 to 6 PM',
    price: 0,
    ...DCLA,
  },
];

const SIXTY_DAYS_MS = 60 * 24 * 60 * 60 * 1000;

/** Deals that haven't been re-checked in 60 days are hidden. */
export function isFresh(spot: Spot, now = new Date()): boolean {
  return now.getTime() - new Date(spot.lastChecked).getTime() <= SIXTY_DAYS_MS;
}

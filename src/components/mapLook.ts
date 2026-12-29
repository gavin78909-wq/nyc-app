// How every map in the app looks: the city by day until the sun sets, then the
// city at night. Both are quiet enough for the prices to stand out.

import { Platform } from 'react-native';
import { MapStyleElement, PROVIDER_GOOGLE } from 'react-native-maps';
import { USE_GOOGLE_MAPS_ON_IOS } from '../config';
import { isDaylight } from '../lib/sun';
import { C } from '../theme';

export const APPLE_MAPS = Platform.OS === 'ios' && !USE_GOOGLE_MAPS_ON_IOS;

/** Apple Maps has its own light and dark looks. Google Maps needs its colors spelled out. */
const GOOGLE_NIGHT: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#101A24' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8494A2' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0A1017' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#12261F' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#22303D' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#4A3A22' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#06223A' }] },
];

const GOOGLE_DAY: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#EEF0F1' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#5C6B78' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#CFE6CF' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#F3DDB3' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#B5D6EA' }] },
];

const EVERY_MAP = {
  mapType: APPLE_MAPS ? 'mutedStandard' : 'standard',
  provider: USE_GOOGLE_MAPS_ON_IOS ? PROVIDER_GOOGLE : undefined,
  showsPointsOfInterests: false,
  toolbarEnabled: false,
} as const;

/** Spread onto a MapView. */
export const MAP_PROPS = {
  day: { ...EVERY_MAP, userInterfaceStyle: 'light', customMapStyle: APPLE_MAPS ? undefined : GOOGLE_DAY },
  night: { ...EVERY_MAP, userInterfaceStyle: 'dark', customMapStyle: APPLE_MAPS ? undefined : GOOGLE_NIGHT },
} as const;

/** Colors for what's drawn on the map. */
export const ON_MAP = {
  day: { edge: C.white, on: C.blue, later: '#5C6B78', route: C.page, picked: { bg: C.card, fg: C.white } },
  night: { edge: C.page, on: C.link, later: C.off, route: C.white, picked: { bg: C.white, fg: C.onOrange } },
} as const;

export type MapLook = keyof typeof MAP_PROPS;

/** Day or night over New York at that time. */
export const lookAt = (at: Date): MapLook => (isDaylight(at) ? 'day' : 'night');

// How every map in the app looks: the city at night, quiet enough for the
// prices to stand out.

import { Platform } from 'react-native';
import { MapStyleElement, PROVIDER_GOOGLE } from 'react-native-maps';
import { USE_GOOGLE_MAPS_ON_IOS } from '../config';

export const APPLE_MAPS = Platform.OS === 'ios' && !USE_GOOGLE_MAPS_ON_IOS;

/** Apple Maps has its own dark look. Google Maps needs its colors spelled out. */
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

export const NIGHT_MAP = {
  mapType: APPLE_MAPS ? 'mutedStandard' : 'standard',
  provider: USE_GOOGLE_MAPS_ON_IOS ? PROVIDER_GOOGLE : undefined,
  userInterfaceStyle: 'dark',
  customMapStyle: APPLE_MAPS ? undefined : GOOGLE_NIGHT,
  showsPointsOfInterests: false,
  toolbarEnabled: false,
} as const;

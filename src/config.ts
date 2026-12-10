// App-wide settings you might want to change.

/**
 * Which map to draw.
 *
 * false (default): iPhone uses Apple Maps, Android uses Google Maps. This works
 *   in Expo Go with NO API key, so you can test right away.
 *
 * true: use Google Maps on both phones. Only turn this on after you have a
 *   Google Maps API key in app.json and have made a development build
 *   (see README, "Adding your Google Maps key"). Expo Go on iPhone can't show
 *   Google Maps, so leave this false while you test in Expo Go.
 */
export const USE_GOOGLE_MAPS_ON_IOS = false;

/** How close (meters) you must be to a spot to check in. */
export const CHECK_IN_RADIUS_M = 150;

/** Where the map starts: all five boroughs in view. */
export const NYC_REGION = {
  latitude: 40.7128,
  longitude: -73.95,
  latitudeDelta: 0.42,
  longitudeDelta: 0.42,
};

/** Where the deals map starts: Greenpoint, Williamsburg and the Upper East Side in view. */
export const DEALS_REGION = {
  latitude: 40.743,
  longitude: -73.955,
  latitudeDelta: 0.085,
  longitudeDelta: 0.06,
};

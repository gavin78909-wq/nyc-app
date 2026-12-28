// Links out of the app: maps, rides, sharing, the App Store and our own pages.

import { Linking, Platform, Share } from 'react-native';
import { AREA_LABEL, Place } from '../data/deals';
import { TravelMode, describeWindows, formatPrice, formatTime } from './deals';
import type { PlanStop } from './plan';

const APP_STORE = 'https://apps.apple.com/app/id6850012335';

export const PRIVACY_URL = 'https://claude.ai/artifact/Xk8KcHWcs3orKw8kTBzb1w';
/** Apple's standard license, which covers apps that don't bring their own. */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export const open = (url: string) => Linking.openURL(url).catch(() => {});

export const rateApp = () => open(`${APP_STORE}?action=write-review`);

export function directions(place: Place, mode: TravelMode) {
  const dest = encodeURIComponent(place.address);
  if (Platform.OS === 'ios' && mode !== 'bike') {
    return open(`http://maps.apple.com/?daddr=${dest}&dirflg=${mode === 'transit' ? 'r' : 'w'}`);
  }
  const gm = mode === 'transit' ? 'transit' : mode === 'bike' ? 'bicycling' : 'walking';
  return open(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=${gm}`);
}

/** Opens the app if it's on the phone, or its website. */
export function ride(app: 'uber' | 'lyft', p: Place) {
  return open(
    app === 'uber'
      ? `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${p.latitude}&dropoff[longitude]=${p.longitude}&dropoff[nickname]=${encodeURIComponent(p.name)}&dropoff[formatted_address]=${encodeURIComponent(p.address)}`
      : `https://lyft.com/ride?id=lyft&destination[latitude]=${p.latitude}&destination[longitude]=${p.longitude}`,
  );
}

const share = (message: string) => Share.share({ message }).catch(() => {});

export const shareApp = () =>
  share(`Five Dollar Pint: a map of New York bars with beer for $5 or less and cocktails for $10 or less. ${APP_STORE}`);

export function shareBar(p: Place, lines: string[]) {
  return share(
    [`${p.name}, ${AREA_LABEL[p.area]}`, ...lines, describeWindows(p.windows), p.address, '', `From Five Dollar Pint: ${APP_STORE}`].join('\n'),
  );
}

export function sharePlan(night: string, stops: PlanStop[]) {
  const lines = stops.map((s) =>
    [
      `${formatTime(s.arrive)}: ${s.place.name}, ${s.place.address}`,
      s.best && s.until && ` (${formatPrice(s.best)} ${s.best.label}, until ${formatTime(s.until)})`,
    ]
      .filter(Boolean)
      .join(''),
  );
  return share([`${night}:`, ...lines, '', `From Five Dollar Pint: ${APP_STORE}`].join('\n'));
}

/** "Oct 28", or "Oct 28, 2025" when it's another year. */
export function shortDate(iso: string) {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' });
}

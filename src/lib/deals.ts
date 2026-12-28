// Deal logic: is it running at a given time, how good is it, and how long
// to get there. No network or API keys needed for any of this.
//
// The pure rules (tiers, chips, time windows, labels) live in dealCore.ts so
// they can be tested in plain Node; they're re-exported here.

export * from './dealCore';
export { travelMinutes } from './geo';
export type { TravelMode } from './geo';

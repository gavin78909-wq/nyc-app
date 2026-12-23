// A check-in, and the ones saved by versions before 1.1. Newer ones are part
// of your saved things: see useUserState.ts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Category } from '../data/spots';

export type CheckIn = {
  spotId: string;
  neighborhoodCode: string;
  category: Category;
  pricePaid: number; // dollars, for the "28 outings, $142 spent" stat
  at: string; // ISO date
};

const KEY = 'checkins:v1';

export async function loadCheckIns(): Promise<CheckIn[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : [];
}

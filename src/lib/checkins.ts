// Check-ins are saved on the phone for now. When Supabase is added, this is
// the one file that changes: load/save will talk to the database instead.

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

export async function saveCheckIns(all: CheckIn[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(all));
}

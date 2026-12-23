// Google's photo of a bar. The `bar-photo` server function holds the Google
// key and stops at a monthly limit; then the app shows the price instead.
//
// Google doesn't allow photo links to be stored, so they're only remembered
// while the app is open.

import { useEffect, useState } from 'react';
import type { Place } from '../data/deals';
import { supabase } from './supabase';

/** Google requires the photographer's name next to the photo. */
export type Photo = { uri: string; author?: string; authorUri?: string };

const loaded = new Map<string, Promise<Photo | undefined>>();
/** The month's limit is used up, or the function isn't set up. */
let off = !supabase;

async function load(placeId: string): Promise<Photo | undefined> {
  if (off || !supabase) return undefined;
  const { data, error } = await supabase.functions.invoke('bar-photo', { body: { placeId } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 404 || status === 429 || status === 503) off = true;
    else loaded.delete(placeId); // a network hiccup: try again next time
    return undefined;
  }
  return data?.uri ? (data as Photo) : undefined;
}

/** The photo, once it's here. Pass `want: false` to not load one yet. */
export function usePhoto(place: Place, want = true): Photo | undefined {
  const id = place.googlePlaceId;
  const [photo, setPhoto] = useState<{ id: string; photo?: Photo }>();
  useEffect(() => {
    if (!id || !want) return;
    let stop = false;
    if (!loaded.has(id)) loaded.set(id, load(id).catch(() => undefined));
    loaded.get(id)!.then((p) => !stop && setPhoto({ id, photo: p }));
    return () => {
      stop = true;
    };
  }, [id, want]);
  return photo && photo.id === id ? photo.photo : undefined;
}

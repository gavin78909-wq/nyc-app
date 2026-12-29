// A bar's photo: the one kept in the app if there is one, or Google's. The
// `bar-photo` server function holds the Google key and stops at a monthly
// limit; then the app shows the price instead.
//
// Google doesn't allow photo links to be stored, so they're only remembered
// while the app is open.

import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { BAR_PHOTOS } from '../data/barPhotos';
import type { Place } from '../data/deals';
import { supabase } from './supabase';

/** Always show `credit` next to a big photo. */
export type Photo = {
  hero: ImageSourcePropType;
  card: ImageSourcePropType;
  small: ImageSourcePropType;
  /** Short, for a corner of the photo. */
  credit?: string;
  /** In full, for the bar's page. */
  creditLong?: string;
  creditUrl?: string;
};

type GooglePhoto = { uri: string; author?: string; authorUri?: string };

const loaded = new Map<string, Promise<Photo | undefined>>();
/** The month's limit is used up, or the function isn't set up. */
let off = !supabase;

/** The photo kept in the app, for small pictures that aren't worth asking Google for. */
export function keptPhoto(placeId: string): Photo | undefined {
  const p = BAR_PHOTOS[placeId];
  return (
    p && {
      hero: p.hero,
      card: p.card,
      small: p.small,
      credit: `${p.author}, ${p.license}`,
      creditLong: `Photo by ${p.author}, ${p.license} on Wikimedia Commons. Cropped.`,
      creditUrl: p.url,
    }
  );
}

async function load(placeId: string): Promise<Photo | undefined> {
  if (off || !supabase) return undefined;
  const { data, error } = await supabase.functions.invoke('bar-photo', { body: { placeId } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 404 || status === 429 || status === 503) off = true;
    else loaded.delete(placeId); // a network hiccup: try again next time
    return undefined;
  }
  const g = data as GooglePhoto | undefined;
  if (!g?.uri) return undefined;
  const source = { uri: g.uri };
  return {
    hero: source,
    card: source,
    small: source,
    credit: g.author,
    creditLong: g.author && `Photo by ${g.author}, Google.`,
    creditUrl: g.authorUri,
  };
}

/** What came back, so a card that scrolls off and returns has its photo from the first frame. */
const known = new Map<string, Photo | undefined>();

function ask(id: string): Promise<Photo | undefined> {
  let asked = loaded.get(id);
  if (!asked) {
    asked = load(id)
      .catch(() => undefined)
      .then((p) => {
        // Not after a network hiccup, which is tried again.
        if (loaded.has(id)) known.set(id, p);
        return p;
      });
    loaded.set(id, asked);
  }
  return asked;
}

/**
 * The photo, once it's here. `loading` means one may still come, so leave room for it.
 * Pass `want: false` to not ask Google for one yet.
 */
export function usePhoto(place: Place, want = true): { photo?: Photo; loading: boolean } {
  const kept = keptPhoto(place.id);
  const id = kept ? undefined : place.googlePlaceId;
  const [answer, setAnswer] = useState<{ id: string; photo?: Photo }>();
  useEffect(() => {
    if (!id || !want || known.has(id)) return;
    let stop = false;
    ask(id).then((photo) => !stop && setAnswer({ id, photo }));
    return () => {
      stop = true;
    };
  }, [id, want]);
  if (kept) return { photo: kept, loading: false };
  if (!id) return { loading: false };
  if (known.has(id)) return { photo: known.get(id), loading: false };
  if (answer?.id === id) return { photo: answer.photo, loading: false };
  return { loading: !off };
}

const roomFor = new Map<string, boolean>();

/**
 * Whether a bar's card has a place for a photo. Decided the first time the card
 * shows and then kept, so cards never change height while you scroll.
 */
export function keepsPhotoRoom(placeId: string, mayHavePhoto: boolean): boolean {
  if (!roomFor.has(placeId)) roomFor.set(placeId, mayHavePhoto);
  return roomFor.get(placeId)!;
}

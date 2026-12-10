// Loads NYC's official neighborhood shapes (2020 Neighborhood Tabulation Areas)
// from NYC Open Data, simplifies them for the phone, and caches them so the
// download only happens once.
//
// Dataset: https://data.cityofnewyork.us/d/9nt8-h7nd
// Catalog: https://catalog.data.gov/dataset/2020-neighborhood-tabulation-areas-ntas

import AsyncStorage from '@react-native-async-storage/async-storage';
import { LatLng, pointInRing, simplifyRing } from './geo';

export const NTA_GEOJSON_URL =
  'https://data.cityofnewyork.us/resource/9nt8-h7nd.geojson?$limit=1000';

const CACHE_KEY = 'nta2020:v1';
const SIMPLIFY_TOLERANCE = 0.00008; // about 8 m; raise it if the map feels slow

export type Borough = 'Manhattan' | 'Brooklyn' | 'Queens' | 'Bronx' | 'Staten Island';

/** One polygon piece. Some neighborhoods (islands, for example) have several. */
export type Shape = { outer: LatLng[]; holes: LatLng[][] };

export type Neighborhood = {
  code: string; // e.g. "BK0101"
  name: string; // e.g. "Greenpoint"
  borough: Borough;
  /**
   * NTAType from the city: "0" means residential. Other codes are parks,
   * airports, cemeteries and other special areas.
   */
  type: string;
  shapes: Shape[];
};

type GeoJsonFeature = {
  properties: Record<string, string | undefined>;
  geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: any } | null;
};

export async function loadNeighborhoods(): Promise<Neighborhood[]> {
  const cached = await AsyncStorage.getItem(CACHE_KEY);
  if (cached) return JSON.parse(cached);

  const res = await fetch(NTA_GEOJSON_URL);
  if (!res.ok) throw new Error(`NYC Open Data answered ${res.status}`);
  const geojson: { features: GeoJsonFeature[] } = await res.json();

  const neighborhoods = geojson.features
    .filter((f) => f.geometry)
    .map(toNeighborhood)
    .sort((a, b) => a.name.localeCompare(b.name));

  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(neighborhoods));
  return neighborhoods;
}

/** Forget the cached shapes, so the next launch downloads them again. */
export function clearNeighborhoodCache() {
  return AsyncStorage.removeItem(CACHE_KEY);
}

function toNeighborhood(f: GeoJsonFeature): Neighborhood {
  const p = f.properties;
  const g = f.geometry!;
  const polygons: number[][][][] = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;

  const shapes: Shape[] = polygons.map((rings) => {
    const [outer, ...holes] = rings.map((ring) =>
      simplifyRing(
        ring.map(([lon, lat]) => ({
          latitude: round(lat),
          longitude: round(lon),
        })),
        SIMPLIFY_TOLERANCE,
      ),
    );
    return { outer, holes };
  });

  return {
    code: p.nta2020 ?? p.NTA2020 ?? '',
    name: p.ntaname ?? p.NTAName ?? 'Unknown',
    borough: (p.boroname ?? p.BoroName ?? 'Manhattan') as Borough,
    type: String(p.ntatype ?? p.NTAType ?? '0'),
    shapes,
  };
}

const round = (n: number) => Math.round(n * 1e5) / 1e5;

/** Which neighborhood contains this point, if any. */
export function findNeighborhood(point: LatLng, all: Neighborhood[]): Neighborhood | undefined {
  return all.find((n) =>
    n.shapes.some(
      (s) => pointInRing(point, s.outer) && !s.holes.some((h) => pointInRing(point, h)),
    ),
  );
}

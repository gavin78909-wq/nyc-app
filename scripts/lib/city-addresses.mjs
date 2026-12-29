// Asks New York City's open data for the exact spot of street addresses.
//
// Source: AddressPoint, by the NYC Office of Technology and Innovation. One
// point for each address, about 5 feet inside the building's front.
//   https://data.cityofnewyork.us/d/uf93-f8nk
// Free, no key, and the city puts "no restrictions on the use of Open Data"
// (https://www.nyc.gov/opendata/get-started/FAQs), so saving it is fine.
// A few numbers are missing there. For those we ask NYC Planning's GeoSearch
// (https://geosearch.planninglabs.nyc), which reads the city's property address
// list. Its points are the middle of the building, so it only goes second.
// Don't swap in Google or Apple here: their terms limit saving coordinates.

import { matchAddress, parseAddress, streetKey, toPoint } from './address.mjs';

export const CITY_SOURCE = 'https://data.cityofnewyork.us/d/uf93-f8nk';
const API = 'https://data.cityofnewyork.us/resource/uf93-f8nk.json';
const GEOSEARCH = 'https://geosearch.planninglabs.nyc/v2/search';
const BOROUGH_NAME = { 1: 'Manhattan', 2: 'Bronx', 3: 'Brooklyn', 4: 'Queens', 5: 'Staten Island' };
const FIELDS = 'house_number,house_number_suffix,house_number_range,full_street_name,boroughcode,zipcode,the_geom';
const MAX_ROWS = 20000; // asked for at once

async function query(params, fetchFn, api = API, tries = 3) {
  const url = `${api}?${new URLSearchParams(params)}`;
  for (let i = 1; ; i++) {
    try {
      const res = await fetchFn(url, { headers: { 'User-Agent': 'nyc-address-check/1.0' }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`${new URL(api).host} answered ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

const quoted = (s) => `'${s.replace(/'/g, "''")}'`;

/**
 * GeoSearch guesses when it isn't sure (292 Bedford Ave came back as 391), so
 * the number, street and borough all have to be the ones we asked for.
 */
async function geosearch(p, fetchFn) {
  const borough = BOROUGH_NAME[p.borough];
  const text = `${p.text}${p.suffix ?? ''} ${p.street}, ${borough}, NY ${p.zip ?? ''}`.trim();
  const { features = [] } = await query({ text, size: 10 }, fetchFn, GEOSEARCH);
  const hit = features.find(
    ({ properties: f }) =>
      f.borough === borough &&
      String(f.housenumber).toUpperCase() === `${p.text}${p.suffix ?? ''}` &&
      streetKey(f.street ?? '', p.borough) === p.key,
  );
  return hit && { how: 'geosearch', point: toPoint({ the_geom: hit.geometry }) };
}

/**
 * Looks up many addresses. Returns one matchAddress() result for each, in order.
 * Throws if the city's site can't be reached, so a bad connection never looks
 * like "address not found".
 */
export async function lookupAddresses(addresses, fetchFn = fetch) {
  const parsed = addresses.map(parseAddress);

  // 1. How the city spells every street, and how many addresses each has.
  const streets = await query(
    { $select: 'boroughcode,full_street_name,count(*) as n', $group: 'boroughcode,full_street_name', $limit: 50000 },
    fetchFn,
  );
  const wanted = new Set(parsed.filter(Boolean).map((p) => `${p.borough}|${p.key}`));
  const names = streets
    .filter((s) => s.full_street_name && s.boroughcode)
    .map((s) => ({ ...s, id: `${s.boroughcode}|${streetKey(s.full_street_name, s.boroughcode)}`, n: Number(s.n) }))
    .filter((s) => wanted.has(s.id));

  // 2. Every address on those streets, a few streets at a time.
  const batches = [];
  for (const s of names.sort((a, b) => a.boroughcode.localeCompare(b.boroughcode))) {
    const last = batches.at(-1);
    if (last && last.borough === s.boroughcode && last.n + s.n <= MAX_ROWS && last.names.length < 40) {
      last.names.push(s.full_street_name);
      last.n += s.n;
    } else batches.push({ borough: s.boroughcode, names: [s.full_street_name], n: s.n });
  }
  const rows = new Map();
  for (const b of batches) {
    const got = await query(
      {
        $select: FIELDS,
        $where: `boroughcode='${b.borough}' AND full_street_name in(${b.names.map(quoted).join(',')})`,
        $order: 'objectid',
        $limit: 50000,
      },
      fetchFn,
    );
    if (got.length < b.n * 0.9) throw new Error(`NYC Open Data sent ${got.length} of about ${b.n} addresses. Try again.`);
    for (const r of got) {
      const id = `${r.boroughcode}|${streetKey(r.full_street_name, r.boroughcode)}`;
      if (!rows.has(id)) rows.set(id, []);
      rows.get(id).push(r);
    }
  }

  const found = parsed.map((p) => matchAddress(p, (p && rows.get(`${p.borough}|${p.key}`)) ?? []));

  // 3. The few that are missing: ask the city's other list.
  for (const [i, p] of parsed.entries()) {
    if (found[i].how !== 'none' || !p) continue;
    found[i] = (await geosearch(p, fetchFn)) ?? found[i];
    await new Promise((r) => setTimeout(r, 200)); // be polite
  }
  return found;
}

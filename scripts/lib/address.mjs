// Reads a street address and finds it in New York City's own address list
// (AddressPoint). Pure functions, no network: see city-addresses.mjs for that.

const BOROUGH_BY_CITY = { 'new york': '1', manhattan: '1', bronx: '2', 'the bronx': '2', brooklyn: '3', 'staten island': '5' };

function boroughOf(zip, city) {
  if (zip) {
    if (/^10[012]/.test(zip)) return '1';
    if (/^104/.test(zip)) return '2';
    if (/^112/.test(zip)) return '3';
    if (/^103/.test(zip)) return '5';
    if (/^11[01346]/.test(zip)) return '4';
  }
  // Queens addresses use the neighborhood as the city: "Astoria", "Woodside".
  return city ? (BOROUGH_BY_CITY[city.toLowerCase()] ?? '4') : undefined;
}

const WORDS = {
  FIRST: '1', SECOND: '2', THIRD: '3', FOURTH: '4', FIFTH: '5', SIXTH: '6',
  SEVENTH: '7', EIGHTH: '8', NINTH: '9', TENTH: '10', ELEVENTH: '11', TWELFTH: '12',
  AVENUE: 'AVE', STREET: 'ST', SAINT: 'ST', BOULEVARD: 'BLVD', PLACE: 'PL', ROAD: 'RD', LANE: 'LN',
  SQUARE: 'SQ', PLAZA: 'PLZ', CIRCLE: 'CIR', PARKWAY: 'PKWY', DRIVE: 'DR', TERRACE: 'TER', COURT: 'CT',
  EAST: 'E', WEST: 'W', NORTH: 'N', SOUTH: 'S',
};

// Streets with two names, where the city's list only has one of them.
const ALSO_CALLED = {
  1: { MALCOLMXBLVD: 'LENOXAVE', '6AVE': 'AVEOFTHEAMERICAS', ADAMCLAYTONPOWELLBLVD: 'ADAMCLAYTONPOWELLJRBLVD' },
  3: { ALBEESQW: 'ALBEESQ' },
};

/** "East 70th Street", "E 70th St" and the city's "E  70 ST" all give "E70ST". */
export function streetKey(street, borough) {
  const key = street
    .toUpperCase()
    .replace(/[.,'’]/g, '')
    .split(/\s+/)
    .map((w) => WORDS[w] ?? w.replace(/^(\d+)(ST|ND|RD|TH)$/, '$1'))
    .join('');
  return ALSO_CALLED[borough]?.[key] ?? key;
}

/**
 * "675B 9th Ave, New York, NY 10036" → { text: '675', number: 675, suffix: 'B', street, key, borough: '1', zip }.
 * Building names and floors around the street are skipped. Undefined when
 * there's no house number to look up.
 */
export function parseAddress(address) {
  const parts = String(address ?? '').replace(/,\s*USA$/i, '').split(',').map((s) => s.trim()).filter(Boolean);
  const zip = parts.at(-1)?.match(/^NY\s+(\d{5})/i)?.[1];
  const city = /^NY\b/i.test(parts.at(-1) ?? '') ? parts.at(-2) : undefined;
  const borough = boroughOf(zip, city);
  for (const part of parts) {
    const m = part.match(/^(\d+)(?:-(\d+))?([A-Za-z])?\s+(?:(1\/2)\s+)?(.*[A-Za-z].*)$/);
    if (!m || !borough) continue;
    const [, first, second, letter, half, street] = m;
    const base = { suffix: (letter ?? half)?.toUpperCase(), street, key: streetKey(street, borough), borough, zip };
    // In Queens "31-01" is one house number. Elsewhere "79-81" is two joined buildings.
    if (borough === '4') return { ...base, text: second ? `${first}-${second}` : first, number: Number(first + (second ?? '')) };
    return { ...base, text: first, number: Number(first) };
  }
  return undefined;
}

export function metersBetween(a, b) {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.hypot(x, y) * 6371000;
}

// "47-20" and "4720" are the same Queens number, so numbers compare without the dash.
const digits = (s) => Number(String(s).replace(/\D/g, ''));
const round = (n) => Math.round(n * 1e5) / 1e5; // about 1 m
export const toPoint = (row) => ({
  latitude: round(row.the_geom.coordinates[1]),
  longitude: round(row.the_geom.coordinates[0]),
});

// Two doors with the same number this far apart are two different places.
const SAME_DOOR_M = 60;
// A neighbor this many numbers away is close enough to suggest: 159 for 157.
const NEXT_DOOR = 6;

/**
 * Finds the address among the city's rows for its street. Returns
 *   { how: 'exact', point }              that house number
 *   { how: 'range', point }              inside a building listed as "79 to 81"
 *   { how: 'none', reason, nextDoor? }   a person has to look
 * `nextDoor` is the closest number on the same side of the street, if it's near.
 */
export function matchAddress(parsed, rows) {
  if (!parsed) return { how: 'none', reason: 'no house number in the address' };
  const street = rows.filter((r) => r.the_geom && r.house_number);
  if (!street.length) return { how: 'none', reason: `the city has no "${parsed.street}" in that borough` };

  const pick = (how, found) => {
    // The right letter first ("675B"), then the plain number, then other letters.
    const rank = (r) => ((r.house_number_suffix ?? '') === (parsed.suffix ?? '') ? 0 : r.house_number_suffix ? 2 : 1);
    const best = Math.min(...found.map(rank));
    let left = found.filter((r) => rank(r) === best);
    const inZip = left.filter((r) => r.zipcode === parsed.zip);
    if (inZip.length) left = inZip;
    const points = left.map(toPoint);
    if (points.some((p) => metersBetween(p, points[0]) > SAME_DOOR_M)) {
      return { how: 'none', reason: 'the city lists that number in more than one spot' };
    }
    return { how, point: points[0] };
  };

  const written = street.filter((r) => r.house_number === parsed.text);
  if (written.length) return pick('exact', written);
  const exact = street.filter((r) => digits(r.house_number) === parsed.number);
  if (exact.length) return pick('exact', exact);

  const sameSide = street.filter((r) => digits(r.house_number) % 2 === parsed.number % 2);
  const inside = sameSide.filter(
    (r) => r.house_number_range && digits(r.house_number) < parsed.number && parsed.number <= digits(r.house_number_range),
  );
  if (inside.length) return pick('range', inside);

  const away = (r) => Math.abs(digits(r.house_number) - parsed.number);
  const near = sameSide.filter((r) => away(r) <= NEXT_DOOR).sort((a, b) => away(a) - away(b))[0];
  return {
    how: 'none',
    reason: 'the city has the street but not that number',
    ...(near && { nextDoor: { address: `${near.house_number} ${near.full_street_name.replace(/\s+/g, ' ')}`, ...toPoint(near) } }),
  };
}

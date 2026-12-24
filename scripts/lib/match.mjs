// Is our deal still on the source page? Pure functions, no network.
//
// We look for the place's name, then check that each priced item ("$5", or
// "free" for price 0, or "pay what you wish" for PWYW entry) and
// each happy hour start/end time (3pm, 3 PM, 3-6pm, 15:00, "4-7", "4 to 7")
// shows up near it. Guide pages list many places, so by default we only look
// in the text right after the name (`span` characters).

// Lower case, no accents or apostrophes, "&" → "and", dashes → "-".
export function normalizeText(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’‘`´']/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/&/g, ' and ')
    .replace(/\ba\.m\./g, 'am')
    .replace(/\bp\.m\./g, 'pm')
    .replace(/[^\p{L}\p{N}$%.:\-\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Neighborhoods we add to a chain's name to tell its branches apart.
const AREA_SUFFIX =
  / (upper east side|upper west side|hells kitchen|flatiron|chelsea|williamsburg|greenpoint|bushwick|astoria|gramercy|murray hill|midtown|lic)$/;

// Ways the name might be written: "The Pony Bar" → "pony bar", "pony".
export function nameVariants(name) {
  const base = normalizeText(name.replace(/\(.*?\)/g, ' ')).replace(/\.$/, '');
  const out = new Set();
  const noThe = base.replace(/^the /, '');
  out.add(noThe);
  const noSuffix = noThe.replace(/ (bar|pub|co\.?|nyc|ues|cafe|bk)$/, '');
  if (noSuffix.length >= 4) out.add(noSuffix);
  // A branch named after its neighborhood: "Tacombi Upper East Side" → "tacombi".
  const noArea = noThe.replace(AREA_SUFFIX, '');
  if (noArea.length >= 4) out.add(noArea);
  return [...out].filter(Boolean);
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (w) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, 'gu');

// Where the name appears: [{ index, length }] in the normalized text.
export function findName(normText, name) {
  const hits = new Map();
  for (const v of nameVariants(name)) {
    for (const m of normText.matchAll(wordRe(v))) {
      if (!hits.has(m.index)) hits.set(m.index, m[0].length);
    }
  }
  return [...hits].sort((a, b) => a[0] - b[0]).map(([index, length]) => ({ index, length }));
}

// "$5", "$5.00", "$ 5" but not "$50" or "$5.50". 1.5 → "$1.50" or "$1.5".
export function priceRegex(price) {
  const whole = Math.trunc(price);
  const cents = Math.round((price - whole) * 100);
  if (cents === 0) return new RegExp(`\\$\\s?${whole}(?:\\.00)?(?!\\d|\\.\\d)`);
  const c = cents % 10 === 0 ? `${cents / 10}0?` : String(cents).padStart(2, '0');
  return new RegExp(`\\$\\s?${whole}\\.${c}(?!\\d)`);
}

const HOUR = 60;
const DAY = 24 * HOUR;
const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h * HOUR + m) % DAY; // "24:00" is midnight
};

// Every time of day the text mentions, as minutes after midnight, plus
// whether it says "close"/"closing" (for late-night windows).
export function parseTimes(normText) {
  const TOKEN =
    /(?<![\d$.:/])(\d{1,2})(?![\d/])(?::(\d{2}))?(?:\s?(am|pm)(?![a-z])|(a|p)(?![a-z]))?|\b(noon|midnight|close|closing)\b/g;
  const tokens = [];
  for (const m of normText.matchAll(TOKEN)) {
    const [, h, min, suffix, letter, word] = m;
    tokens.push({
      start: m.index,
      end: m.index + m[0].length,
      word,
      h: h === undefined ? undefined : Number(h),
      min: min === undefined ? 0 : Number(min),
      hasMin: min !== undefined,
      suffix: suffix ?? (letter ? `${letter}m` : undefined),
    });
  }

  const times = new Set();
  let close = false;
  const add = (h, min, suffix) => {
    if (h > 24 || min > 59) return;
    if (suffix) {
      if (h < 1 || h > 12) return;
      times.add(((h % 12) + (suffix === 'pm' ? 12 : 0)) * HOUR + min);
    } else {
      // No am/pm: could be either ("4-7", "4:30"). 24h times count as is.
      times.add((h * HOUR + min) % DAY);
      if (h >= 1 && h < 12) times.add((h + 12) * HOUR + min);
    }
  };
  const addWord = (w) => {
    if (w === 'noon') times.add(12 * HOUR);
    else if (w === 'midnight') times.add(0);
    else close = true;
  };

  const JOIN = /^\s*(?:-|to|until|til|till|thru|through)\s*$/;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    const isRange = next && JOIN.test(normText.slice(t.end, next.start));
    if (t.word) {
      addWord(t.word);
      continue;
    }
    if (isRange) {
      // "3-6pm": the start borrows the end's am/pm, but we accept either.
      add(t.h, t.min, t.suffix);
      if (!t.suffix && next.suffix) add(t.h, t.min, next.suffix);
      if (next.word) addWord(next.word);
      else add(next.h, next.min, next.suffix);
      i++;
    } else if (t.suffix || t.hasMin) {
      // A lone number ("5") is probably not a time, so it needs am/pm or ":00".
      add(t.h, t.min, t.suffix);
    }
  }
  return { times, close };
}

// 900 → "3 PM", 980 → "4:20 PM", 720 → "noon", 0 → "midnight".
export function timeLabel(minutes) {
  if (minutes === 0) return 'midnight';
  if (minutes === 12 * HOUR) return 'noon';
  const h = Math.floor(minutes / HOUR);
  const m = minutes % HOUR;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

// Free and pay-what-you-wish wording, on normalized text ("Free admission",
// "no charge", "pay-what-you-wish", "pay what you can", "suggested admission").
export const FREE_RE = /(?<![\p{L}\p{N}])(?:free|no charge)(?![\p{L}\p{N}])/u;
export const PWYW_RE = /(?<![\p{L}\p{N}])(?:pay[\s-]what[\s-]you[\s-](?:wish|can)|suggested)(?![\p{L}\p{N}])/u;

// An item with no price that is "pay what you wish" / "suggested admission".
export function isPayWhatYouWish(item) {
  return PWYW_RE.test(normalizeText(item.label ?? ''));
}

const money = (p) => (Number.isInteger(p) ? `$${p}` : `$${p.toFixed(2)}`);

// What we expect to see on the page for this place.
export function checksFor(place) {
  const checks = [];
  for (const it of place.items ?? []) {
    if (it.price === 0) {
      // Free entry is written in words, not "$0".
      checks.push({ label: it.label, kind: 'price', re: FREE_RE });
    } else if (it.price === undefined && isPayWhatYouWish(it)) {
      checks.push({ label: it.label, kind: 'price', re: PWYW_RE });
    } else if (typeof it.price === 'number') {
      checks.push({ label: `${it.label} ${money(it.price)}`, kind: 'price', re: priceRegex(it.price) });
    } else {
      // "$2 off beer": look for "$2 off".
      const off = /\$(\d+(?:\.\d+)?) off/i.exec(it.label);
      if (off) {
        const re = new RegExp(`${priceRegex(Number(off[1])).source}\\s?off`);
        checks.push({ label: it.label, kind: 'price', re });
      }
    }
  }
  const seen = new Set();
  for (const w of place.windows ?? []) {
    for (const [hhmm, role] of [[w.start, 'start'], [w.end, 'end']]) {
      const minutes = toMinutes(hhmm);
      if (seen.has(minutes)) continue;
      seen.add(minutes);
      // Late windows are often written "10pm-close".
      const late = role === 'end' && (minutes >= 23 * HOUR || minutes <= 4 * HOUR);
      checks.push({ label: timeLabel(minutes), kind: 'time', minutes, late });
    }
  }
  return checks;
}

function runChecks(checks, snippet) {
  const { times, close } = parseTimes(snippet);
  const found = [];
  const missing = [];
  for (const c of checks) {
    const ok = c.kind === 'price' ? c.re.test(snippet) : times.has(c.minutes) || (c.late && close);
    (ok ? found : missing).push(c.label);
  }
  return { found, missing };
}

/**
 * Check one place against a page's text.
 *   scope 'near-name' (default): only look in the `span` characters after
 *     each mention of the name, stopping early where one of `otherNames`
 *     (other places on the same guide page) starts. Keeps the best mention.
 *   scope 'page': look at the whole page (the bar's own website).
 * Returns { status: 'ok' | 'changed', nameFound, found, missing, note }.
 * ok = name found and at least `threshold` of the prices/times found.
 */
export function matchDeal(place, text, { scope = 'near-name', span = 1500, threshold = 0.66, otherNames = [] } = {}) {
  const norm = normalizeText(text);
  const hits = findName(norm, place.name);
  const checks = checksFor(place);
  if (hits.length === 0) {
    return { status: 'changed', nameFound: false, found: [], missing: checks.map((c) => c.label), note: 'Name not found on source page' };
  }

  let snippets = [norm];
  if (scope !== 'page') {
    const others = otherNames.flatMap((n) => findName(norm, n).map((h) => h.index));
    snippets = hits.map(({ index, length }) => {
      const next = Math.min(...others.filter((o) => o > index + length - 1), Infinity);
      return norm.slice(index, Math.min(index + span, next));
    });
  }
  let best;
  for (const s of snippets) {
    const r = runChecks(checks, s);
    if (!best || r.found.length > best.found.length) best = r;
  }
  const total = checks.length;
  const ok = total === 0 || best.found.length / total >= threshold;
  return {
    status: ok ? 'ok' : 'changed',
    nameFound: true,
    ...best,
    note: ok ? undefined : `Not found on source: ${shortList(best.missing)}`,
  };
}

// "a, b, c and 2 more"
export function shortList(list, max = 3) {
  if (list.length <= max) return list.join(', ');
  return `${list.slice(0, max).join(', ')} and ${list.length - max} more`;
}

// Rough guess: is this URL the bar's own website (not a guide)? Then the
// whole page is about this place.
export function looksLikeOwnSite(url, name) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').split('.').slice(0, -1).join('');
    const compactName = normalizeText(name).replace(/^the /, '').replace(/[^\p{L}\p{N}]/gu, '');
    const compactHost = host.replace(/[^a-z0-9]/g, '');
    if (compactHost.length < 4 || compactName.length < 4) return false;
    return compactHost.includes(compactName) || compactName.includes(compactHost);
  } catch {
    return false;
  }
}

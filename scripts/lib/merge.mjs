// Mixes what app users said ("Is this deal still right?") into what the
// source check found. Pure functions, no network.
//
// Rules, over the last 7 days:
//   gone      3+ "No" answers saying closed / happy hour gone, with no "Yes" after them
//             (hides the place, so it takes one more person than a warning)
//   reported  2+ "No" and more No than Yes
//   ok        2+ "Yes" and no "No": "Confirmed by N people this week"
//             (this beats a source page that changed or couldn't load)
//   otherwise the source check's result stands.
// gone and reported beat whatever the source check found.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const GONE_REPORTS = 3;

const REASON_LABEL = {
  price: 'price',
  hours: 'hours',
  gone: 'happy hour gone',
  closed: 'closed',
};

/** YYYY-MM-DD in New York for a Date or ISO string. */
export function nyDate(d) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(d));
}

const trim = (s, max) => {
  const one = String(s).replace(/\s+/g, ' ').trim();
  return one.length <= max ? one : `${one.slice(0, max - 1).trimEnd()}…`;
};

/**
 * rows: verifications for ONE place ({ answer, reason, details, created_at }).
 * source: { status, note } from the source check (may be undefined).
 * Returns { status, note, yes7d, no7d, confirmedOn? } where confirmedOn is the
 * New York date of the latest Yes when the deal counts as confirmed.
 */
export function mergeCommunity({ source, rows, now = new Date() }) {
  const since = now.getTime() - WEEK_MS;
  const recent = (rows ?? [])
    .filter((r) => new Date(r.created_at).getTime() >= since)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const yes = recent.filter((r) => r.answer === 'yes');
  const no = recent.filter((r) => r.answer === 'no');
  const counts = { yes7d: yes.length, no7d: no.length };

  const lastYes = yes.at(-1);
  const lastYesTime = lastYes ? new Date(lastYes.created_at).getTime() : -Infinity;
  const goneReports = no.filter(
    (r) => (r.reason === 'gone' || r.reason === 'closed') && new Date(r.created_at).getTime() > lastYesTime,
  );

  if (goneReports.length >= GONE_REPORTS) {
    const closed = goneReports.filter((r) => r.reason === 'closed').length;
    const what = closed > goneReports.length / 2 ? 'closed' : 'happy hour ended';
    return { status: 'gone', note: `${goneReports.length} people say it's ${what}`, ...counts };
  }

  if (no.length >= 2 && no.length > yes.length) {
    // The note goes into the public feed, so it only names the reasons.
    // What people typed stays in the pull request report (reviewDetail).
    return { status: 'reported', note: reportedNote(no), reviewDetail: userDetails(no), ...counts };
  }

  if (yes.length >= 2 && no.length === 0) {
    return {
      status: 'ok',
      note: `Confirmed by ${yes.length} people this week`,
      confirmedOn: nyDate(lastYes.created_at),
      ...counts,
    };
  }

  return { status: source?.status, note: source?.note, ...counts };
}

// "3 people say it's wrong this week (price ×2, hours)"
function reportedNote(no) {
  const tally = new Map();
  for (const r of no) {
    const label = REASON_LABEL[r.reason];
    if (label) tally.set(label, (tally.get(label) ?? 0) + 1);
  }
  const reasons = [...tally].map(([label, n]) => (n > 1 ? `${label} ×${n}` : label)).join(', ');
  let note = `${no.length} people say it's wrong this week`;
  if (reasons) note += ` (${reasons})`;
  return note;
}

// Up to 2 recent comments, for the person reviewing the pull request only.
function userDetails(no) {
  const details = no
    .filter((r) => r.details && String(r.details).trim())
    .slice(-2)
    .reverse()
    .map((r) => `"${trim(r.details, 60)}"`);
  return details.length ? `users wrote: ${details.join('; ')}` : undefined;
}

/** Group verification rows by place id. */
export function groupByPlace(rows) {
  const map = new Map();
  for (const r of rows ?? []) {
    if (!map.has(r.place_id)) map.set(r.place_id, []);
    map.get(r.place_id).push(r);
  }
  return map;
}

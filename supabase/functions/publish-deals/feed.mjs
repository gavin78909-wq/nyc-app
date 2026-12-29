// What the publish-deals function decides. No network, so the tests can run it in Node.

/**
 * main: text of data/deals.json on main. live: text of the feed phones read now, or undefined.
 * Returns { changed: false } or { changed: true, body, places, updatedAt }. Throws if main is broken,
 * so a bad edit never replaces a good feed.
 */
export function nextFeed(main, live, now = new Date()) {
  const feed = JSON.parse(main);
  const n = feed?.places?.length;
  if (feed?.version !== 1 || !n || Number.isNaN(Date.parse(feed.updatedAt))) throw new Error('deals.json on main is not a valid feed');

  let old;
  try {
    old = JSON.parse(live);
  } catch {
    // Nothing live yet, or it's broken: replace it.
  }
  const oldTime = Date.parse(old?.updatedAt);
  if (!Number.isNaN(oldTime)) {
    if (JSON.stringify(old.places) === JSON.stringify(feed.places)) return { changed: false, places: n, updatedAt: old.updatedAt };
    if (n < old.places.length / 2) throw new Error(`main has ${n} places and the live feed ${old.places.length}: not publishing`);
    // Phones only take a newer date, and an edit made by hand may not have changed it.
    if (Date.parse(feed.updatedAt) <= oldTime) feed.updatedAt = now.toISOString();
  }
  return { changed: true, body: JSON.stringify(feed), places: n, updatedAt: feed.updatedAt };
}

/** The commit main points at, from GitHub's list of branches (the reply to a git fetch). */
export function mainCommit(refs) {
  const sha = /([0-9a-f]{40}) refs\/heads\/main\n/.exec(refs)?.[1];
  if (!sha) throw new Error('could not find main on GitHub');
  return sha;
}

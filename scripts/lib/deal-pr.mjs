// Opens the "Daily deal check" pull request, or updates it if one is open.
// Tries again when GitHub fails for a moment, and says why when it gives up.

const BRANCH = 'bot/deal-refresh';
const TITLE = 'Daily deal check';
const WAITS = [0, 10_000, 30_000, 60_000, 120_000];

export async function openDealPr({
  repo,
  token,
  body,
  fetch = globalThis.fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  log = console.log,
}) {
  const call = async (method, path, data, accept = 'application/vnd.github+json') => {
    const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, accept },
      body: data && JSON.stringify(data),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text();
    if (res.ok) return text;
    const error = new Error(
      `${method} ${path.split('?')[0]}: HTTP ${res.status} ${text.slice(0, 500) || '(no reason given)'} ` +
        `[request ${res.headers.get('x-github-request-id') ?? 'unknown'}]`,
    );
    // A clear "no" (not allowed, not valid) stays a no. Anything else may pass.
    error.final = [400, 401, 403, 404, 422].includes(res.status) && !/rate limit/i.test(text);
    throw error;
  };

  let last;
  for (const [i, wait] of WAITS.entries()) {
    if (wait) await sleep(wait);
    try {
      // Never present an older check's results as today's.
      const saved = await call(
        'GET',
        `contents/data/review/refresh-report.md?ref=${BRANCH}`,
        undefined,
        'application/vnd.github.raw+json',
      );
      if (saved.trim() !== body.trim()) {
        throw new Error(`The ${BRANCH} branch does not hold today's results.`);
      }
      // Look first: an earlier try may have worked even though GitHub said it failed.
      const head = encodeURIComponent(`${repo.split('/')[0]}:${BRANCH}`);
      const [open] = JSON.parse(await call('GET', `pulls?state=open&base=main&head=${head}`));
      const pr = JSON.parse(
        open
          ? await call('PATCH', `pulls/${open.number}`, { title: TITLE, body })
          : await call('POST', 'pulls', { title: TITLE, body, head: BRANCH, base: 'main' }),
      );
      log(`${open ? 'Updated' : 'Opened'} ${pr.html_url}`);
      return pr;
    } catch (e) {
      last = e;
      log(`Try ${i + 1} of ${WAITS.length} failed. ${e.message}`);
      if (e.final) break;
    }
  }
  throw last;
}

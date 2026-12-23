// Polite web reading, shared by the deal collector and the daily refresh job.
//
//   - Says who we are in the User-Agent.
//   - Skips pages whose robots.txt says no (rules for "User-agent: *").
//   - Gives up on a page after `timeout` ms.
//
// `makeWeb()` takes its own fetch so tests can pass a fake one.

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

export function makeWeb({ userAgent, fetch = globalThis.fetch, sleep = sleepMs } = {}) {
  if (!userAgent) throw new Error('makeWeb needs a userAgent');
  const robotsCache = new Map();

  // One try. Throws on network errors, timeouts, non-2xx and non-HTML pages.
  async function fetchText(url, timeout = 10000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': userAgent }, signal: ctrl.signal, redirect: 'follow' });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const type = res.headers.get('content-type') ?? '';
      if (!type.includes('html') && !type.includes('text')) throw new Error(`not html (${type})`);
      return await res.text();
    } catch (e) {
      if (e?.name === 'AbortError') throw new Error(`timed out after ${timeout / 1000}s`);
      // Node's fetch hides the real reason (DNS, refused...) in `cause`.
      if (e?.cause && !e.status) throw new Error(`${e.message} (${e.cause.code ?? e.cause.message})`);
      throw e;
    } finally {
      clearTimeout(t);
    }
  }

  // Up to `tries` attempts with growing waits (2s, 4s...). A 4xx answer other
  // than 408/429 won't change by asking again, so it isn't retried.
  async function fetchTextWithRetry(url, { tries = 3, timeout = 10000, backoffMs = 2000 } = {}) {
    let lastError;
    for (let attempt = 1; attempt <= tries; attempt++) {
      try {
        return await fetchText(url, timeout);
      } catch (e) {
        lastError = e;
        const s = e?.status;
        if (s && s >= 400 && s < 500 && s !== 408 && s !== 429) break;
        if (attempt < tries) await sleep(backoffMs * attempt);
      }
    }
    throw lastError;
  }

  async function allowedByRobots(url) {
    const u = new URL(url);
    if (!robotsCache.has(u.host)) {
      const disallow = [];
      try {
        const r = await fetchText(`${u.protocol}//${u.host}/robots.txt`, 5000);
        let applies = false;
        for (const line of r.split('\n')) {
          const [k, ...rest] = line.split(':');
          const v = rest.join(':').replace(/#.*/, '').trim();
          if (/^user-agent$/i.test(k.trim())) applies = v === '*';
          else if (applies && /^disallow$/i.test(k.trim()) && v) disallow.push(v);
        }
      } catch {
        // No robots.txt (or it couldn't be read): allowed.
      }
      robotsCache.set(u.host, disallow);
    }
    return !robotsCache.get(u.host).some((rule) => u.pathname.startsWith(rule));
  }

  return { fetchText, fetchTextWithRetry, allowedByRobots };
}

export function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&dollar;/g, '$')
    .replace(/&[nm]dash;/g, '-')
    .replace(/&(?:rsquo|lsquo|apos);/g, "'")
    // Any character written as a number: &#39; &#039; &#x27; &#36; &#8211; …
    .replace(/&#(?:x([0-9a-f]{1,6})|(\d{1,7}));/gi, (whole, hex, dec) => {
      const code = hex ? parseInt(hex, 16) : Number(dec);
      if (code === 160) return ' ';
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .replace(/&amp;/g, '&') // last, so "&amp;#39;" isn't decoded twice
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

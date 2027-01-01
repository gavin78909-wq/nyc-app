import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDealPr } from './deal-pr.mjs';

const REPORT = '# Daily deal check\n';

// A pretend GitHub. `create` gives the answer to each try at opening one.
function github({ open = [], create = [], saved = REPORT } = {}) {
  const calls = [];
  const waits = [];
  const fetch = async (url, { method, body }) => {
    const path = url.split('/repos/me/app/')[1];
    calls.push(`${method} ${path.split('?')[0]}`);
    if (path.startsWith('contents/')) return new Response(saved);
    if (method === 'GET') return Response.json(open);
    if (method === 'PATCH') return Response.json({ html_url: 'updated', ...JSON.parse(body) });
    return create.shift()(open);
  };
  const run = () =>
    openDealPr({ repo: 'me/app', token: 't', body: REPORT, fetch, sleep: async (ms) => waits.push(ms), log() {} });
  const count = (call) => calls.filter((c) => c === call).length;
  return { run, count, waits };
}
const ok = () => Response.json({ html_url: 'opened' }, { status: 201 });
const blank = () => new Response('', { status: 502 });

test('tries again after a blank error, like on Dec 31, 2026', async () => {
  const gh = github({ create: [blank, blank, ok] });
  assert.equal((await gh.run()).html_url, 'opened');
  assert.equal(gh.count('POST pulls'), 3);
  assert.deepEqual(gh.waits, [10_000, 30_000]);
});

test('updates the open pull request instead of opening another', async () => {
  const gh = github({ open: [{ number: 7 }] });
  assert.equal((await gh.run()).html_url, 'updated');
  assert.equal(gh.count('POST pulls'), 0);
  assert.equal(gh.count('PATCH pulls/7'), 1);
});

test('does not open a second one when the failed try had worked', async () => {
  const gh = github({ create: [(open) => (open.push({ number: 8 }), blank())] });
  await gh.run();
  assert.equal(gh.count('POST pulls'), 1);
  assert.equal(gh.count('PATCH pulls/8'), 1);
});

test('a clear no is not repeated, and the reason is kept', async () => {
  const gh = github({ create: [() => Response.json({ message: 'not permitted' }, { status: 403 })] });
  await assert.rejects(gh.run(), /HTTP 403 .*not permitted/);
  assert.equal(gh.count('POST pulls'), 1);
});

test('gives up after five tries and says what GitHub answered', async () => {
  const gh = github({ create: Array(5).fill(blank) });
  await assert.rejects(gh.run(), /HTTP 502 \(no reason given\)/);
  assert.equal(gh.count('POST pulls'), 5);
});

test("never opens one with an older check's results", async () => {
  const gh = github({ saved: '# Yesterday\n' });
  await assert.rejects(gh.run(), /does not hold today's results/);
  assert.equal(gh.count('POST pulls'), 0);
});

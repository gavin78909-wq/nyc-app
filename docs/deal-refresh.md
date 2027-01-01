# The daily deal check

Happy hours change. Once a day, a robot on GitHub re-reads every deal's source
page and checks that our prices and times are still there. It also counts the
"Is this deal still right?" answers from the app. Then it tells you what it
found in a pull request you can merge with one click.

**It never changes a price, a time or an item on its own.** Only you do that,
by editing `data/deals.json`.

## What runs when

| When | What happens |
| --- | --- |
| Every day at 10:00 UTC (5 or 6 AM in New York) | Checks every deal, uploads the live feed, opens or updates a pull request called **Daily deal check**. |
| You press **Run workflow** (see below) | The same, right now. |
| `data/deals.json` changes on `main` (you merged a pull request or edited it on GitHub) | Just uploads the file, so the app has it within about 5 minutes. No pull request. |

The code is `scripts/refresh-deals.mjs`; the schedule is
`.github/workflows/refresh-deals.yml`.

## What the statuses mean

Each deal gets a status, shown in the app and in the pull request:

| Status | Meaning | What to do |
| --- | --- | --- |
| ok | The source page still shows our prices and times, or 2+ people confirmed it this week. "Last checked" moves to today. | Nothing. |
| changed | The page loaded but our prices or times weren't all on it. | Open the source link. If the deal changed, fix it in `data/deals.json`. |
| unreachable | The page didn't load after 3 tries. | Usually temporary. If it lasts a week, find a new source. |
| reported | 2+ app users said it's wrong this week (more No than Yes). | Go check, or look at their notes in the pull request. |
| gone | 3+ app users said it closed or the happy hour ended. Hidden from the map. | Confirm, then remove the place or fix it. |

If you add a Claude key, Claude reads the pages marked **changed** and writes a
suggested fix to `data/review/proposed-changes.json`, with a quote from the
page as proof. You copy over what's right by hand.

## One-time setup (about 10 minutes)

### 1. Make the feed bucket in Supabase

Supabase → **SQL Editor** → **New query** → paste all of
[`supabase/migrations/0002_deals_feed.sql`](../supabase/migrations/0002_deals_feed.sql)
→ **Run**. This makes a public storage bucket called `feeds`. The app reads the
deals from `https://xxxx.supabase.co/storage/v1/object/public/feeds/deals.json`.

### 2. Add the secrets on GitHub

On GitHub, open the repo → **Settings** → **Secrets and variables** →
**Actions** → **New repository secret**. Add these (all optional; with none,
the check still runs and opens the pull request, it just can't upload, read app
answers or ask Claude):

| Name | Where to find it |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API → **Project URL** (like `https://xxxx.supabase.co`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → **API keys** → the **service_role** (secret) key. |
| `ANTHROPIC_API_KEY` | Your Claude API key (`sk-ant-...`), from console.anthropic.com. |

**The service_role key can do anything in your database.** Keep it only in
GitHub secrets. Never put it in the app, `.env` files you share, or code. (The
app uses the separate *anon* key, which is safe to be public.)

### 3. Let the robot open pull requests

GitHub repo → **Settings** → **Actions** → **General** → at the bottom, under
"Workflow permissions", tick **Allow GitHub Actions to create and approve pull
requests** → **Save**.

## The live feed without keys on GitHub

The simplest way to turn on the live feed. A small Supabase function,
`publish-deals`, copies `data/deals.json` from `main` to the feed after each
merge. GitHub needs no Supabase key, and only merged deals go out.

- **Turn on:** deploy it once with
  `npx supabase functions deploy publish-deals --no-verify-jwt`, then call it once:
  `node scripts/publish-live.mjs`. Bucket step 1 above has to be done first.
- **Turn off:** delete the function, and delete `deals.json` from the `feeds`
  bucket. Phones that already downloaded it keep their last copy until a newer
  one arrives, so to undo a bad price, fix it on `main` instead.
- **If the feed is down:** the app shows the last deals it downloaded, or the
  ones that came with the app. No error shows. The bottom of the list says how
  old the prices are.
- **Not included:** app users' answers still need the secrets in step 2.
- **It reads the public GitHub page**, so it stops updating if the repo goes private.

## Running it by hand

GitHub repo → **Actions** tab → **Daily deal check** (left side) → **Run
workflow** → **Run workflow**. It takes 2 to 3 minutes. When it's done, look
for the **Daily deal check** pull request.

On your computer (from the `nyc-app` folder):

```bash
node scripts/refresh-deals.mjs --dry-run              # check only, change nothing
node scripts/refresh-deals.mjs --dry-run --only layla # one place
node --env-file=.env scripts/refresh-deals.mjs        # the real thing, keys from .env
```

Other options: `--no-fetch` (only app users' answers), `--publish-only` (just
upload `data/deals.json`), `--max-ai 5` (at most 5 Claude calls; default 15).
`--dry-run` never calls Claude.

## Costs

- **GitHub Actions:** free. Private repos get 2,000 free minutes a month; this
  uses about 2 to 3 minutes a day (under 100 a month). Public repos are free
  without limit.
- **Supabase:** fits easily in the free tier (one small file, a few reads).
- **Claude (optional):** only called for pages marked "changed", at most 15 a
  run. A few cents per run at most, and nothing on days when nothing changed.

## Good to know

- If GitHub fails while opening the pull request, the run tries again for about
  4 minutes. If it still can't, the run fails and its page says why. The
  results are safe on the `bot/deal-refresh` branch.
- Many deals share one guide page (like happy-hour.nyc's Williamsburg page).
  Each page is downloaded once per run, with a pause between pages, and pages
  whose robots.txt says no are skipped (they show as unreachable).
- Some big sites block robots. If a source is always unreachable, it's worth
  switching that deal to the bar's own website or menu.
- The daily run uploads the checked feed right away; the pull request keeps
  the same results in the repo. If you merge another edit to `data/deals.json`
  before merging the pull request, the upload uses your version until the next
  daily run.

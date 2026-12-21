# NYC App

Get out of the house for cheap. The map opens on the happy hour deals closest
to you, ranked so the real steals (cocktails under $8, beer under $5) stand out.
Pick a time like 7 PM and only spots with a deal running then stay on the map.
Tap one to see its best deals, how long they last, and travel time by subway,
bike and walking. Confirm a deal with one tap to earn AI credits, then spend
them asking the deals assistant ("cheapest margarita near me?").

First test areas: **Williamsburg, Greenpoint and the Upper East Side** (105 happy
hours, 12 free spots and 9 cheap eats, each with a source link). Tap
**🎟️ Free** or **🍜 Cheap eats** to see only those. The neighborhood map from the starter app is still
there: tap **My map** to show it, and **Check in** at a bar lights up the neighborhood.

- Built with [Expo](https://expo.dev) (React Native), so one codebase runs on iPhone and Android.
- **No keys needed to try it.** Accounts, credits in the cloud and Ask AI switch on when you add Supabase and Claude keys (see "Turning on accounts").

---

## Already set up on Replit? Get the new version

In the Replit **Shell**:

```bash
git pull
npm install
npx expo start --tunnel
```

Scan the QR code with your iPhone Camera (it opens Expo Go). If Expo asks you to log in, you can press Enter to skip; you don't need an Expo account for Expo Go.

### Try it

1. Allow location when asked. Outside NYC, the map still shows the three test areas.
2. Tap a price pin, or pull up the list at the bottom. Green = Super deal, blue = Great, amber = Good.
3. Tap **🕖 Now ▾** and pick, say, Today 7 PM. The map only keeps spots with a deal at 7.
4. In a spot, tap 👍 **Yes** or 👎 **No** under "Is this deal still right?". No asks what changed. Your credits show on the avatar in the search bar.
5. Tap the travel chips (🚇 🚲 🚶) or **Directions** to open Apple Maps with the route.
6. **✨ Ask AI** says it needs accounts until you add the keys below.

## Run it on your phone (about 15 minutes the first time)

You need a computer (Mac or Windows) and your phone on the **same Wi‑Fi**.

### 1. One-time installs on your computer

1. **Node.js**: download the "LTS" version from <https://nodejs.org> and install it.
2. **Git**: Macs usually have it (macOS may offer to install it the first time you type `git`). On Windows, install from <https://git-scm.com>.
3. **VS Code** (optional, for editing code): <https://code.visualstudio.com>.

### 2. One-time install on your phone

Install **Expo Go** from the App Store (iPhone) or Google Play (Android). It's free.

### 3. Download the code

Open **Terminal** (Mac) or **PowerShell** (Windows) and paste these lines one at a time, pressing Enter after each:

```bash
git clone https://github.com/gavin78909-wq/nyc-app.git
cd nyc-app
npm install
```

`npm install` downloads the app's building blocks into a `node_modules` folder. It takes a minute or two.

### 4. Start the app

Still in the `nyc-app` folder, run:

```bash
npx expo start
```

A QR code appears in the terminal.

- **iPhone:** open the normal Camera app, point it at the QR code, and tap the banner that appears.
- **Android:** open Expo Go and tap "Scan QR code".

The app opens in Expo Go. The first launch downloads the neighborhood shapes from NYC Open Data (a few seconds); after that they're saved on your phone.

To stop the app server, click in the terminal and press `Ctrl + C`. To start again next time: open the terminal, `cd nyc-app`, then `npx expo start`.

### 5. Try the loop (neighborhood map)

1. Tap **My map** to show neighborhoods. Close it, then tap a bar.
2. Tap **📍 I'm here**. The app checks your location once, and only counts it if you're within 150 m of the spot.
3. Not at the museum? Tap **Test check-in** under the button. It skips the distance check and only shows up while you're developing (it's hidden in real App Store builds).
4. Watch the neighborhood color in and the counter at the top go up. Tap any neighborhood to see its level.

### If something goes wrong

| Problem | Fix |
| --- | --- |
| Phone can't connect / spins forever | Make sure the phone and computer are on the same Wi‑Fi. Or run `npx expo start --tunnel` instead. |
| "Project is incompatible with this version of Expo Go" | Update Expo Go from the app store. |
| "Couldn't load neighborhoods" | Check the phone has internet, then tap **Try again**. |
| Something looks stuck after a code change | In the terminal, press `r` to reload. Or stop it and run `npx expo start --clear`. |

When you edit a file in VS Code and save it, the app on your phone updates by itself.

---

## Adding your Google Maps key (later, not needed for Expo Go)

You only need a key when you make a **real build** of the app (a development build, TestFlight, the App Store or Google Play). Expo Go doesn't need one.

1. Get the key by following "Step 2: Map key" in the [concept doc](https://claude.ai/artifact/6C6wg6fkApjeVR2eDteJ44): create a Google Cloud project, turn on **Maps SDK for Android** and **Maps SDK for iOS**, create an API key, restrict it to those two SDKs, and set a $1 budget alert.
2. In the `nyc-app` folder, make a copy of `.env.example` named `.env`.
3. Open `.env` and paste your key after the `=`:
   ```
   GOOGLE_MAPS_API_KEY=AIza...your key...
   ```
   `.env` is listed in `.gitignore`, so the key never gets uploaded to GitHub.
4. That's it for Android: Android builds use Google Maps automatically once the key is there.
5. iPhone builds keep using Apple Maps unless you also set `USE_GOOGLE_MAPS_ON_IOS = true` in `src/config.ts`. (Keep it `false` while testing in Expo Go, because Expo Go on iPhone can't show Google Maps.)
6. Make a new build (for example `npx eas-cli@latest build --profile development`). A key only takes effect in a new build.

Where the key is wired in: [`app.config.js`](app.config.js) reads `GOOGLE_MAPS_API_KEY` and passes it to the `react-native-maps` plugin.

**Building on EAS (Expo's cloud):** `.env` stays on your computer, so EAS can't see it. Add the key as an EAS environment variable named `GOOGLE_MAPS_API_KEY` on your project page at expo.dev (Project → Environment variables), and EAS uses it during the build.

---

## Turning on accounts, cloud credits and Ask AI

Until you do this, credits are saved on the phone so you can test everything else. About 20 minutes, one time.

### 1. Supabase project

1. At [supabase.com](https://supabase.com), create a new project (e.g. `nyc-app`).
2. **SQL Editor → New query**: paste all of [`supabase/migrations/0001_deals_credits.sql`](supabase/migrations/0001_deals_credits.sql) and click **Run**. This makes the verification and credit tables and the rules (5 credits per answer, 10 when you say what changed, 10 to start, 1 per AI question).
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key into `.env` (copy `.env.example` to `.env` first):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   On Replit, add these two as **Secrets** instead (Tools → Secrets) with the same names.
4. Restart `npx expo start --tunnel`. The avatar sheet now shows sign-in buttons.

### 2. Apple and Google sign-in

In Supabase: **Authentication → Sign In / Providers**.

- **Apple:** turn it on. Under "Client IDs", add `host.exp.Exponent` (that's Expo Go, for testing) and `com.gavin78909.nycapp` (the real app). Reuse the Apple keys from your other app if Supabase asks for a secret key (only needed for web sign-in).
- **Google:** turn it on and paste the Client ID and Secret from your other app's Google Cloud **Web** OAuth client. In Google Cloud, add `https://xxxx.supabase.co/auth/v1/callback` to that client's authorized redirect URIs.
- **Authentication → URL Configuration → Redirect URLs:** add `nycapp://**` and `exp://**`, so Google sign-in can come back to the app.

### 3. Ask AI (your Claude key stays on the server)

From the `nyc-app` folder (Replit Shell works):

```bash
npx supabase login
npx supabase link --project-ref xxxx          # xxxx = the id in your Supabase URL
npx supabase functions deploy ask-deals
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
```

The key is never put in the app. Each question costs 1 credit and a fraction of a cent to a few cents of API usage.

---

## Keeping deals fresh automatically

Deals live in one file, [`data/deals.json`](data/deals.json). Every morning a free GitHub job ([`.github/workflows/refresh-deals.yml`](.github/workflows/refresh-deals.yml)) does this:

1. Opens every deal's source page and checks the bar's name, prices and times are still there. If so, "last checked" moves to today.
2. Adds what app users said this week: 2+ "No" (and more No than Yes) shows a "People say this changed" warning, 3+ "it closed" hides the spot, 2+ "Yes" counts as confirmed.
3. Optional: when a page changed, Claude reads it and suggests the new prices with a quote from the page. **It never changes prices, hours or items by itself.** You approve changes.
4. Uploads the result as the live feed. The app downloads it on launch and when you come back to it, so **phones get new deals without a new app release**. Pull down on the deal list to refresh by hand.
5. Opens a "Daily deal check" pull request with a report of what needs a look. Merge it to keep the repo up to date.

**To change a deal yourself:** edit `data/deals.json` on GitHub (pencil icon), keep the `sourceUrl`, and commit to `main`. The job publishes it within a few minutes.

Until the job has keys it only checks pages and opens the report. To switch on the live feed and app users' answers, follow [docs/deal-refresh.md](docs/deal-refresh.md) (about 10 minutes: run one SQL file and add 2 or 3 GitHub secrets).

---

## Running the deal collector

[`scripts/collect-deals.mjs`](scripts/collect-deals.mjs) finds new happy hours in the three areas:

1. Lists bars and restaurants with Google's official **Places API** (it does not scrape Google Maps, which Google's terms forbid).
2. Reads each place's own website and menu pages (skipping sites whose robots.txt says no).
3. Has Claude pull out days, times, items and prices, with a word-for-word quote from the page, and checks the quote is really there.

It never changes the app by itself. It writes `scripts/output/candidates-DATE.json` for you to review. Copy good ones into `data/deals.json` with their `sourceUrl`.

Setup: in Google Cloud, turn on **Places API (New)** and make an API key (restrict it to Places API; set a budget alert). Put it and your Claude key in `.env` as `GOOGLE_PLACES_API_KEY` and `ANTHROPIC_API_KEY`, then:

```bash
npm run collect -- --area greenpoint --limit 20 --dry-run   # just list places, no Claude calls
npm run collect -- --area greenpoint                         # the real thing
```

---

## How the code is organized

| File | What it does |
| --- | --- |
| `App.tsx` | The map screen: search bar, chips, price pins, bottom sheet, check-ins. |
| `data/deals.json` | All 126 spots (happy hours, free, cheap eats). **Every spot needs a `sourceUrl` and `lastChecked` date.** |
| `src/data/deals.ts` | Deal types, plus the copy of the deals bundled in the app (used when offline). |
| `src/lib/feed.ts`, `src/lib/useDealsFeed.ts` | Downloads the live deals feed and keeps the last good copy on the phone. |
| `src/lib/deals.ts` | Deal tiers (edit `CUTOFFS` to re-rank), "is it on at 7 PM", time left, travel estimates. |
| `src/lib/credits.ts` | Yes/no verification and credits (Supabase when signed in, the phone otherwise). |
| `src/lib/supabase.ts`, `src/lib/auth.ts` | Supabase connection and Apple/Google sign-in. |
| `src/lib/ask.ts` | Sends Ask AI questions to the server function. |
| `src/components/` | Search bar, time picker, bottom sheet, deal list, spot details, verify card, Ask AI, account sheet. |
| `supabase/` | Database setup (SQL) and the `ask-deals` server function. |
| `scripts/collect-deals.mjs` | The deal collector. |
| `scripts/refresh-deals.mjs` | The daily deal check (see "Keeping deals fresh automatically"). Tests: `npm test`. |
| `src/data/spots.ts`, `src/lib/neighborhoods.ts`, `src/lib/levels.ts` | The neighborhood map from the starter app. |

### Deal tiers

| Kind | Super deal | Great | Good |
| --- | --- | --- | --- |
| Cocktail / martini / margarita | under $8 | $8 to $10 | $11 to $12 |
| Beer | under $5 | $5 to $6 | $7 to $8 |
| Beer + shot | under $8 | $8 to $9 | $10 |
| Wine | under $7 | $7 to $9 | $10 to $12 |
| Well drink / shot | under $6 | $6 to $7 | $8 |
| Oysters (each) | $1.50 or less | $2 | up to $3 |
| Food | $6 or less | up to $10 | up to $15 |

With no chip picked, a drink beats food of the same tier.

### About the data

Researched 10 Dec 2026 from [happy-hour.nyc](https://happy-hour.nyc) area pages (re-checked against bars' own menus in Oct to Nov 2026), [The Infatuation](https://www.theinfatuation.com/new-york/guides/the-best-brooklyn-happy-hours) and [Time Out](https://www.timeout.com/newyork/bars/the-best-happy-hours-in-nyc). Pins are placed from street addresses and can be off by about a block; the collector replaces them with exact Places coordinates. Spots whose source is over 90 days old, or that the daily check flags, show "Needs a check" so verifiers go there first.

Travel times are estimates (walk 4.8 km/h, Citi Bike 13 km/h, subway with walking and waiting). The Directions button gives the exact route.

### Level rules (neighborhood map)

| Level | What it takes |
| --- | --- |
| Unvisited | 0 check-ins |
| Spark | 1 check-in |
| Regular | 3 different spots |
| Local | 6 check-ins, 3+ spots, at least 2 categories |

### Privacy

The app reads your location only while it's open, to sort deals by distance and confirm check-ins. It never tracks you in the background or records routes.

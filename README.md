# NYC App

Get out of the house and fill in your NYC map. Every cheap thing you do (free
museum nights, happy hours, cheap eats) lights up the neighborhood it's in.

This is the starter app: a map of NYC's ~260 official neighborhoods, a few
real free-museum deals with their sources, and a working "I'm here" check-in
that colors in the neighborhood.

- Built with [Expo](https://expo.dev) (React Native), so one codebase runs on iPhone and Android.
- Neighborhood shapes: NYC's [2020 Neighborhood Tabulation Areas](https://catalog.data.gov/dataset/2020-neighborhood-tabulation-areas-ntas) from NYC Open Data (free).
- **No API key needed to try it.** In Expo Go, iPhone shows Apple Maps and Android shows Google Maps with no key.

---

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

### 5. Try the loop

1. Tap a museum pin in Manhattan (Whitney, MoMA, Guggenheim or Cooper Hewitt).
2. Tap **I'm here**. The app checks your location once, and only counts it if you're within 150 m of the spot.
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

## How the code is organized

| File | What it does |
| --- | --- |
| `App.tsx` | The map screen: draws neighborhoods and spots, handles taps and check-ins. |
| `src/config.ts` | Settings: map provider, check-in distance (150 m), starting map view. |
| `src/data/spots.ts` | The list of cheap spots. **Every spot needs a source link and a "last checked" date.** Spots not re-checked in 60 days are hidden. |
| `src/lib/neighborhoods.ts` | Downloads, simplifies and caches the NYC neighborhood shapes. |
| `src/lib/levels.ts` | The level rules (Unvisited, Spark, Regular, Local) and the borough colors. |
| `src/lib/checkins.ts` | Saves check-ins on the phone. This is what moves to Supabase later. |
| `src/lib/geo.ts` | Distance and "is this point inside this shape" math. |
| `src/components/` | The progress header and the bottom cards. |

### Level rules

| Level | What it takes |
| --- | --- |
| Unvisited | 0 check-ins |
| Spark | 1 check-in |
| Regular | 3 different spots |
| Local | 6 check-ins, 3+ spots, at least 2 categories (e.g. a happy hour and a free museum night) |

### Adding a spot

Add an entry to `SPOTS` in `src/data/spots.ts` with its coordinates, deal, hours, price, `sourceUrl` (the exact page or post where you found the deal) and `lastChecked` date. The app works out which neighborhood it's in by itself. Keep everything free or under $15 per person.

### Privacy

The app reads your location **once**, only when you tap "I'm here". It never tracks you in the background or records routes.

---

## What's next

- Add 30 to 50 hand-checked spots in 3 neighborhoods (with sources).
- Filters: tonight, this weekend, free, under $10, under $15.
- Supabase: sign-in and saving check-ins to the cloud (swap out `src/lib/checkins.ts`).
- "Report this deal is wrong" button.

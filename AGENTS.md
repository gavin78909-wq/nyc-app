This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- **Expo Router**: routes only in `src/app/` (tabs in `(tabs)/`, pages that slide up next to them), non-route code in `src/lib`, `src/components`, `src/data`.
- Shared state is `useApp()` from `src/lib/AppState.tsx`. What a person saves (bars, plan, check-ins) goes through its `update`, which keeps the phone and the account the same.
- Onboarding (`src/components/Onboarding.tsx`) covers everything until the 21+ question is answered.
- Docs: https://docs.expo.dev/router/introduction.md

## Project rules

- The premise: beer $5 or less and cocktails $10 or less (`MAX_BEER` / `MAX_COCKTAIL` in `src/lib/dealCore.ts`). Only places with one of those show on the map; free nights and cheap eats stay in the data but are hidden (`MAP_CATEGORIES`).
- Every deal in `data/deals.json` and `src/data/spots.ts` must have a `sourceUrl` and `lastChecked` date. Keep spots free or under $15 per person. Edit deals in `data/deals.json` only; the refresh job (`scripts/refresh-deals.mjs`) may update `lastChecked` and `freshness` but must never change prices, hours or items.
- Look and feel lives in `src/theme.ts`. The app is always dark, except its maps: they're light by day and turn dark at sunset in New York (Gavin, Dec 28 2026; `src/components/mapLook.ts`, `src/lib/sun.ts`). Draw on a map with the colors in `ON_MAP`. For the rest: use its colors, fonts and shadow, and `src/components/Icon.tsx` for icons. No emoji in the UI. Orange is only for Super deals, with `onOrange` text on it; blue is for "on now" and things you can tap (`blue` behind white words, `link` for blue words). `ink` is the main text color, not a dark one.
- Abe Lincoln (`src/components/Abe.tsx`) is the mascot (Gavin, Dec 26 2026). He leads the tour, thanks people and fills empty screens, with a mood to match. Not on the map, the bar cards or the 21+ page, and never drinking. He's a realistic side profile, not a cartoon (Gavin, Dec 28 2026). The drawing is `store/abe/portrait.py`, which also makes the app icon.
- The lifelike pint on the $5 bill (`assets/night/hero.webp`) is only on the welcome page, and Abe's coin (`assets/night/coin.webp`) only on Rewards. Gavin doesn't want the same picture twice (Dec 28 2026). The bill is a made-up note. Don't use or trace a real one. Paper and cards sit above the page with `lifted` or `resting` from `src/theme.ts`; don't go back to flat icon lists on the first pages (Gavin, Dec 28 2026).
- Never guess `latitude` and `longitude`, and never copy them from Google or Apple Maps (their terms limit saving them). After adding a place or changing an address in `data/deals.json`, run `npm run locations`: it fills in the pin from the city's address list. `npm test` fails if a pin is far from its address.
- The Plan tab builds the night itself and never sends people back to Discover to do it (Gavin, Dec 28 2026). The rules for picking bars and working out arrival times are in `src/lib/plan.ts`, about an hour at each bar.
- Never put secret keys (Claude, Places) in the app. Only `EXPO_PUBLIC_SUPABASE_*` and the public `EXPO_PUBLIC_DEALS_FEED_URL` go in the app; the Claude and Places keys live in Supabase secrets.
- A bar shows a real photo of that bar or its price, never a stock, generated or stand-in picture (Gavin, Dec 28 2026). `usePhoto` in `src/lib/photos.ts` picks the photo, and always show its credit. Two sources:
  - Kept in the app: `src/data/barPhotos.ts` and `assets/bars/`. Free licenses from Wikimedia Commons only, with the author, license and link, and the photo checked against the bar's sign or address.
  - Google, through `supabase/functions/bar-photo`, which stops at a monthly limit. Save place ids only, never Google's photos or photo names.
- No background location, route recording or street coverage. Location is read only while the app is open (nearest deals, check-ins).

## Builds

- **Build on Gavin's Mac mini:** `npx eas-cli@latest build --local -p ios --profile production`.
- **Never start a build on Expo's cloud builders by yourself.** They cost money past the monthly credit. That means `eas build` without `--local`, an EAS workflow, or the Expo connector's `build_run` and `workflow_run`.
- **Mac offline, or it can't do the build?** Ask Gavin before using a cloud build. A yes covers that one build.
- **Only checking screens?** Use `npx expo run:ios` on the Mac's simulator.
- Local builds don't get EAS variables marked "Secret". Set those on the Mac first.
- `eas submit` and `eas update` are separate from building. Docs: https://docs.expo.dev/build-reference/local-builds/

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --local --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Save tokens

- Search first, then read only the files and lines you need.
- For a big change, write a short plan before any code.

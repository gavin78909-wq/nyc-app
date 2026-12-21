# Launching on the App Store

What's set up in the repo, and the few steps only the Apple account owner can do.

## In the repo

- `app.json`: store name "Five Dollar Pint", new icon, linked to the Expo project
  (`extra.eas.projectId`, owner `gavinpobrien`), iPhone only (no iPad screenshots
  needed), and `usesNonExemptEncryption: false` so TestFlight doesn't ask about
  export compliance on every build.
- `eas.json`: `production` (App Store, build number goes up by itself),
  `preview` (install on your own phone) and `simulator` (for screenshots).
- `store.config.json`: the App Store listing (description, keywords, category,
  age rating, review notes). Push it with `npx eas-cli@latest metadata:push`.
- 21+ check on first launch (`src/components/AgeGate.tsx`).
- Ask AI and sign-in only show when Supabase keys are in the build. Production
  builds have no `.env`, so v1 ships without accounts: nothing to sign in to,
  no personal data collected. When accounts are turned on, "Delete account" is
  in the account sheet (Apple requires it), backed by
  `supabase/functions/delete-account`.

## Steps for Gavin (one time, about 15 minutes, from Replit's Shell)

```sh
git pull && npm install
export EXPO_TOKEN=...            # same token as before
npx eas-cli@latest build -p ios --profile production --auto-submit
```

EAS asks you to sign in with your Apple ID (and the 2FA code). Answer **yes** to
every "generate a new …" question: it makes the signing certificate, the
provisioning profile, the App Store Connect app record and an API key, then
uploads the build to TestFlight. After that, builds and submissions can run
without you.

Then:

1. Fill the `REPLACE` values in `store.config.json` (review contact, and the
   public privacy/support page URL) and run `npx eas-cli@latest metadata:push`.
2. In App Store Connect, App Privacy: choose **Data Not Collected**.
3. Add screenshots (6.9" iPhone, 1320 x 2868) and press **Add for Review**.

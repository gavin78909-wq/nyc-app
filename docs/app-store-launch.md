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
- 21+ check on first launch (`src/components/Onboarding.tsx`).
- Sign-in only shows when the Supabase address and public key are in the build.
  They're in `eas.json` (both are meant to be public; secret keys never go there). "Delete
  account" is on the Profile tab (Apple requires it), backed by
  `supabase/functions/delete-account`.

## Before submitting a build with accounts

1. README, "Turning on accounts", is done, and signing in with Apple and with
   Google both work in TestFlight.
2. The privacy page is the version that covers accounts, and is live. Draft:
   [privacy-with-accounts.md](privacy-with-accounts.md).
3. App Privacy in App Store Connect matches it (next section).
4. The review recording, made on a real iPhone, starts at launch and shows
   signing up, signing out and in, and deleting the account.

5. `version` in `app.json` is higher than the one on the App Store. Once 1.1.0 is approved,
   Apple takes no more 1.1.0 builds, so the next one needs a new number (such as 1.2.0).
6. The App Store text and "What's New" in `store.config.json` match the build.

### App Privacy answers with accounts on

All linked to the person, none used for tracking, all for app functionality:

| Apple's type | What it is here |
| --- | --- |
| Name, Email address | From Apple or Google, when you sign in |
| User ID | The account's id |
| Other user content | Price checks and suggested bars |
| Other data | Saved bars, plan and check-ins (bar, neighborhood and time) |

Location stays on the phone, so it isn't "collected". Check-ins do say which bar
you were at and when, so the privacy page says that in plain words. The live deals feed
and bar photos are fetched without any personal details.

## Steps for Gavin (one time, about 15 minutes, on the Mac mini)

```sh
git pull && npm install
export EXPO_TOKEN=...            # same token as before
npx eas-cli@latest build --local -p ios --profile production --output ./app.ipa
npx eas-cli@latest submit -p ios --profile production --path ./app.ipa
```

EAS asks you to sign in with your Apple ID (and the 2FA code). Answer **yes** to
every "generate a new …" question: it makes the signing certificate, the
provisioning profile, the App Store Connect app record and an API key, then
uploads the build to TestFlight. After that, builds and submissions can run
without you.

Then:

1. Fill the `REPLACE` values in `store.config.json` (review contact, and the
   public privacy/support page URL) and run `npx eas-cli@latest metadata:push`.
2. In App Store Connect, App Privacy: choose **Data Not Collected** for a build without
   accounts. With accounts, use the table above.
3. Add screenshots (6.9" iPhone, 1320 x 2868) and press **Add for Review**.

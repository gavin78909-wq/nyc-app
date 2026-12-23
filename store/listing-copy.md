# Five Dollar Pint: App Store product page kit

Modeled on Gavin's own listing, Progressive Overload / "Overload: Gym Log" (id6759585621, same developer).
Researched 2026-12-21. Char counts are exact (Python `len`, a "•" or "…" counts as 1).

## 1. Listing copy

### Promotional text (165 / 170)
```
Go out for less in NYC. Beer $5 or less and cocktails $10 or less on one map, across Manhattan, Williamsburg, Greenpoint, DUMBO and LIC. Every deal cites its source.
```
PO: no promo text on the current version. The old 1.1.4 text was a short slogan with a contrast ("Train smarter, not harder"), then one line on what the app does. Ours follows the same pattern: a slogan, then what it does, then why you can trust it.

### Subtitle (28 / 30), recommended
```
NYC Happy Hour & Drink Deals
```
Fallback (the current one, 29 / 30): `$5 beers & $10 cocktails, NYC`
PO: "Progressive Overload Tracker". That's the search phrase plus what the app is, with no slogan. The recommended subtitle does the same for the phrases people search ("happy hour", "drink deals", "nyc"). It also keeps prices out of the subtitle, which is the safer choice under 2.3.7 (see section 5). The name already says "$5".

### Keywords (99 / 100), for the recommended subtitle
```
beer,cocktails,cheap,bars,brooklyn,manhattan,williamsburg,greenpoint,dumbo,queens,lic,nightlife,map
```
None of these words is in "Five Dollar Pint" or "NYC Happy Hour & Drink Deals". Apple already indexes title and subtitle words, so repeating them wastes space.
If you keep the fallback subtitle (it has beers, cocktails and NYC), use this instead (99 / 100):
```
happy hour,drink deals,cheap,bars,brooklyn,manhattan,williamsburg,greenpoint,dumbo,queens,nightlife
```
Neither list has trademarks, other app names, "free" or any price words (all 2.3.7).
PO: keywords aren't public.

### Description (1388 / 4000)
```
Going out in New York shouldn't cost a fortune.

Cheap drinks are out there, but finding them means digging through bar websites, social posts and old lists, and you never know what's on tonight.

I built Five Dollar Pint to put it all in one place. It maps every beer for $5 or less and every cocktail for $10 or less that we've found, happy hours included, and shows you what's on near you. No ads. No sign-up. No ten open tabs. Just the closest cheap pour.

What it does:
• Maps cheap beers and cocktails across Manhattan, Williamsburg, Greenpoint, DUMBO and Long Island City
• Shows what's on right now, or pick a time to plan for later tonight
• Lists the best deals first, with "Super deal" tags on the cheapest pours
• Search by bar, neighborhood or drink (margarita…)
• Estimates walking, biking and subway time to each spot
• Cites a source for every deal and shows when it was last confirmed
• Check in at spots to fill in your neighborhood map as you explore

If you like going out but hate overpaying, this is your map.

Go out for less. Know before you go.

Prices and hours change. Every deal shows its source and the date it was last confirmed, so check with the bar before you order. Your location is only used while the app is open, to sort deals by distance and confirm check-ins. It is never tracked in the background. For adults 21 and older. Please drink responsibly.
```
How each part maps to PO's description (about 1,200 chars, written in the first person):

| PO | Ours |
|---|---|
| Hook: "Progressive overload shouldn't be guesswork." | "Going out in New York shouldn't cost a fortune." |
| The problem (add weight or reps?) | Cheap drinks are scattered across sites and posts |
| "I built this" origin (tired of e1RM calculator tabs) | "I built Five Dollar Pint…" **Gavin: this is your voice, so edit it to your real reason** |
| A run of "No…" lines, then "Just clear, data-driven progression." | "No ads. No sign-up. No ten open tabs. Just the closest cheap pour." |
| "What it does:" plus 4 "•" bullets | "What it does:" plus 7 "•" bullets, each one checked against the code |
| "If you're serious about getting stronger…" | "If you like going out but hate overpaying…" |
| Closing tagline: "Train with intention. Progress with clarity." | "Go out for less. Know before you go." |
| (none) | Fine print: prices change, location use, 21+, drink responsibly |

What I checked against the code:
- Travel times are rough estimates in `travelMinutes`, so the copy says "estimates".
- "Super deal" comes from `TIER_LABEL.steal`.
- Search placeholder, time picker, `sourceUrl` link and "last confirmed" are all in the code.
- Check-ins need you within 150 m of the spot.

What I left out on purpose:
- Ask AI and accounts.
- "Verified daily" and "up to date".
- The current description's "Confirm a deal… to keep the map fresh for everyone". It isn't true in v1: with accounts off, `submitVerification` only saves on the phone (`src/lib/credits.ts:106-116`).

## 2. Screenshot analysis (PO vs ours)

**I couldn't see PO's screenshots this session.** Apple's page text has no screenshot captions or alt text, and the network policy here blocks `apps.apple.com`/`itunes.apple.com` image and lookup requests. So I couldn't read PO's headline per screen. What we know of PO's visual style comes from what `make_images.py` already copies:
- Navy background with a yellow band along the bottom 22%.
- Condensed all-caps headline in 2 lines, line 2 in yellow.
- A phone that bleeds off the bottom.

Gavin: paste PO's 5 headlines (or allow `apps.apple.com` / `is1-ssl.mzstatic.com`) and I'll do a line-by-line mapping.

Our set, in order (the story is: hook → now → detail → later → explore):
1. CHEAP BEERS / & COCKTAILS / NEAR YOU, plus a pill: the hero. It's the only 3-line screen.
2. WHAT'S ON / RIGHT NOW: map and list, the core use.
3. EVERY DEAL, / ONE TAP AWAY: place details.
4. PLAN FOR / LATER TONIGHT: time picker.
5. LIGHT UP / YOUR CITY: check-ins and the neighborhood map.

Changes made to `store/make_images.py` (tested, see the contact sheet check below):
1. **Pill changed from "FREE · NO ADS · NO SIGN-UP" to "NO ADS · NO SIGN-UP · 21+".** 2.3.7 says screenshots must not include pricing information, and "Free" is the classic way to get flagged for it. "21+" signals the age gate.
2. **One headline size for screens 2-5.** Before, each screen was sized to fit its own headline, so "LATER TONIGHT" came out smaller and the phones sat at different heights. Now they line up as a series, like PO's.
3. **It now also writes `6.3-inch/screenN.png` at 1206x2622.** App Store Connect now lists **iPhone with Dynamic Island (medium display) 6.3"** as the *required* iPhone size. 6.9" (1320x2868) is optional. Upload both.

Recommended, not applied (it depends on what your raw screen3 shows):
- Change screen 3 to **EVERY DEAL, / CITES ITS SOURCE**, but only if the source line is visible in the shot. Sourcing is the one thing that sets us apart, and it's the honest version of "trusted".
- Keep screen 5's "LIGHT UP YOUR CITY". It's about exploring, not drinking. Don't show outings or "$ spent" totals large in that screenshot (see 1.4.3 below).

## 3. Header and search results (`store/make_header.py`)
These fields exist now. WWDC26 added **creative assets**: an optional **Product page header** and **Search results** image or video. You set them in App Store Connect > app > Asset Library, then Product Page Information > "Header and Search Results". They show on iOS 27 / iPadOS 27 and later, and are reviewed with a version or as a standalone submission. They are "distinct from the in-use functionality requirement" of screenshots, so brand art is allowed. The script makes:

| file | size | safe area |
|---|---|---|
| header_3840x1646.png | 21:9, PNG only | 1646x661 at (1097,493) |
| search_results_3840x2560.png | 3:2 (min 1920x1280), PNG/JPEG | 2168x1030 at (836,765) |
| universal_5244x2950.png | 16:9, PNG only; one asset for both placements ("Use header asset in search results") | 1402x962 at (1921,660) |

Run: `python3 store/make_header.py store/out/header --shots <raw_screens_dir> --guides`. Upload the files that are *not* named `_guides`. Before you submit, use the template preview in App Store Connect to check how each one crops on each device.

## 4. App preview (`store/make_preview.py`) and shot list
Run: `python3 store/make_preview.py raw.mov -o store/out/preview.mp4 --start <s> --duration 22 --endcard`. You need ffmpeg (`brew install ffmpeg`).
It outputs 886x1920 at 30 fps, H.264 High L4.0 at about 11 Mb/s, with a silent stereo AAC track (256k, 48 kHz). It refuses anything shorter than 15 s and caps at 30 s, then re-probes its own output against these specs. Captions fade in near the top over the map. The end card dims the real footage and puts the icon and name on top, so every frame is still app capture (2.3.4). If a reviewer objects to the end card, re-run without `--endcard`.

Recording: use the iPhone 17 Pro Max simulator, a fresh install, and pass the age gate *before* you start recording. Set the simulated location to Williamsburg (Features > Location > Custom: 40.7142, -73.9614), and keep the status bar clean (`xcrun simctl status_bar booted override --time 9:41 --batteryLevel 100 --cellularBars 4`). Then `xcrun simctl io booted recordVideo --codec=h264 raw.mov`. Move slowly, about 1 s between taps.

| time | action | caption (default) |
|---|---|---|
| 0-4 s | App open on the map. Tap ◎ to center on you, and the pins settle | CHEAP DRINKS NEAR YOU |
| 4-8 s | Drag the bottom sheet up and scroll the deal list slowly | WHAT'S ON RIGHT NOW |
| 8-12 s | Tap the top deal. Details open, scroll down to "Source: … · checked …" | EVERY DEAL CITES ITS SOURCE |
| 12-16 s | Close it, tap the time chip, pick a time about 2 h later, and the list updates | PLAN FOR LATER TONIGHT |
| 16-20 s | Tap search and type "margarita", and the results filter | SEARCH ANY DRINK |
| 20-22 s | Clear the search and let the map sit (end card goes here) | (end card) |

Don't show: anyone drinking or drunk, Ask AI, the account sheet, or the 🍻 age gate screen.

## 5. Guideline check (App Review Guidelines numbers)
| Risk | Item | Guideline | Fix |
|---|---|---|---|
| **High** | Account button (👤 with a credits badge) is still in the top bar. Its sheet says "Sign-in and Ask AI are coming in a later update", and credits do nothing in v1 | 2.1 (completeness, no placeholder or "coming soon" features), 2.3.1 | Hide the avatar button and credits badge when `!accountsEnabled` (TopBar.tsx:33). App change, not done here |
| **High** | Current store description claims confirming a deal "keeps the map fresh for everyone". In v1 it only saves on the phone | 2.3.1 (misleading marketing) | Replaced in the new copy |
| Med | "FREE" in the screenshot pill | 2.3.7 (no pricing info in screenshots/previews) | Removed |
| Med | Prices in the subtitle ("$5 beers & $10 cocktails") | 2.3.7 ("Metadata such as … subtitles … should not include prices") | Use "NYC Happy Hour & Drink Deals". The name "Five Dollar Pint" is a brand and lower risk |
| Med | Alcohol app: must not encourage excessive drinking. Check-in progress shows "N outings, $X spent", and neighborhoods "level up" | 1.4.3 | Keep the copy about saving money and exploring. Avoid "bar crawl", "bottomless", "drink more". Don't feature the "$ spent" counter in screenshots |
| Med | Screenshots, previews and header must suit a **4+** audience even though the app is 18+. No drinking people, no drunk imagery. Text that mentions beer is fine | 2.3.8 | Current designs are compliant. Keep raw shots to the map and the UI |
| Low | Age rating: `alcoholTobaccoOrDrugUseOrReferences: FREQUENT_OR_INTENSE` gives **18+** (iOS 26+) and 17+ on older OS. That's correct for this app. In the new "Age Assurance" in-app control question, answer **No**: a tap-to-confirm 21+ gate isn't age assurance (no Declared Age Range API, no ID) | 2.3.6 | None in config. Don't select age assurance |
| Low | Age gate: "No" isn't saved, so relaunching asks again. That's acceptable but weak | 1.4.3 (minors) | Optional: persist "under" |
| Low | Location: when-in-use only, purpose string is accurate, background off (`app.json`) | 5.1.1(ii)/(iii), 2.5.4 | OK. Make sure the app still works if location is denied (5.1.1(iv): offer another way, here the default map) |
| Low | Privacy policy URL is a claude.ai artifact link | 5.1.1(i) | Works, but a domain you own looks more official |
| Low | Name/subtitle must not mention other apps or trademarks (e.g. Citi Bike) | 2.3.7, 2.3.10 | New copy says "biking" |
| Info | Deal data shows "Needs a check" | 2.3.1 | Copy says "cites its source" and "last confirmed", never "verified" or "always up to date" |

## Spec sources
- Screenshots: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- App previews: https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications
- Creative assets (header / search results): https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications and https://developer.apple.com/help/app-store-connect/manage-app-information/manage-your-app-store-assets ; WWDC26 session 205 https://developer.apple.com/videos/play/wwdc2026/205/
- Age ratings: https://developer.apple.com/help/app-store-connect/reference/age-ratings
- Guidelines: https://developer.apple.com/app-store/review/guidelines/
- PO listing: https://apps.apple.com/us/app/id6759585621

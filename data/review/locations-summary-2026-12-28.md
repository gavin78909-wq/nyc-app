# Bar locations fixed (Dec 28, 2026)

## What was wrong

The pins were guessed from the street address when bars were added in batches. No address lookup was used. Most were about half a block off. Some were several blocks off.

## What changed

- 669 of 677 places moved. The middle one moved 63 m.
- 188 of them moved more than 100 m.
- 8 were already right. One is the Met museum, which is set by hand because the building is four blocks long.
- 13 of the 669 waited for a yes from Gavin, who gave it on Dec 28, 2026 (below).
- Names, prices, hours, areas and hidden bars are the same as before.

## The 13 that needed a yes

These 10 moved over 400 m, so the script waited for a person.

| Bar | Address | Moved | Second source |
| --- | --- | --- | --- |
| La'Mode BK | 1401 Bedford Ave, Brooklyn | 639 m | OpenTable lists this address |
| Peek Inn | 38 Driggs Ave, Brooklyn | 604 m | OpenStreetMap, 2 m from the new spot |
| Bar Freda | 801 Seneca Ave, Ridgewood | 571 m | NYC Tourism lists this address, but marks its restaurant "Out of Business". Check it's open |
| Brooklyn Bagel | 7 Heyward St, Brooklyn | 564 m | OpenStreetMap, 32 m |
| Witching Hour | 1312 Decatur St, Brooklyn | 540 m | OpenStreetMap, 5 m |
| Locksmith Bar | 4463 Broadway, Manhattan | 508 m | OpenStreetMap, 3 m |
| La Cantina Heights | 4460 Broadway, Manhattan | 504 m | OpenStreetMap, 1 m |
| Salsa Greenpoint | 40 Clifford Pl, Brooklyn | 471 m | MapQuest lists this address, but showed it as "Closed". Check it's open |
| Casanova | 338 McGuinness Blvd, Brooklyn | 439 m | OpenStreetMap, 3 m |
| The Seneca | 582 Seneca Ave, Ridgewood | 414 m | OpenStreetMap, 5 m |

The city doesn't list these 3 house numbers. Their pins are a few doors away.

| Bar | Address | Pin is at number | Moved |
| --- | --- | --- | --- |
| Orion Bar | 157 Suydam St, Brooklyn | 159 | 132 m |
| Two Hands | 262 Kent Ave, Brooklyn | 266 | 53 m |
| The Shell Seafood Kitchen & Bar | 635 Amsterdam Ave, Manhattan | 641 | 49 m |

Still to check: are Bar Freda and Salsa Greenpoint open?

## How it was checked

- 413 of the bars are also on OpenStreetMap, close to their address. OpenStreetMap was only used to compare. Nothing from it was saved.
- Standing at the bar, check-in (150 m) would work for 412 of those 413. Before, it was 356. The last is Westville Chelsea: OpenStreetMap has it 260 m away, but OpenTable and AAA agree with our address.
- 26 were read one by one: 8 or 9 each in Manhattan, Brooklyn and Queens. Tryon Public House was 319 m off and is now 4 m. Super Burrito was 68 m off and is now 5 m.
- 39 bars now count toward a different neighborhood when you check in, because their old pin was over the line.

## Where the locations come from

New York City's AddressPoint list: https://data.cityofnewyork.us/d/uf93-f8nk. It has one point for each address, just inside the front of the building. It's free and needs no key. The city says "There are no restrictions on the use of Open Data" (https://www.nyc.gov/opendata/get-started/FAQs, read Dec 28, 2026).

Seven numbers were missing there and came from the city's GeoSearch (https://geosearch.planninglabs.nyc). It reads the city's property address list. Its site has no terms page.

Nothing was saved from Google or Apple.

The first 656 moves, bar by bar, are in `data/review/locations-report.md` in commit 7e37a3c. The report is rewritten on every run.

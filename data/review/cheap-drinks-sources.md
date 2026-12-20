# Cheap drinks sweep: sources (Dec 20 2026)

Premise: beer $5 or less, cocktails (and well/house mixed drinks) $10 or less. 184 places added.

## How it was collected

- Every happy-hour.nyc area page for Manhattan, plus DUMBO and Long Island City, read on 2026-12-20. `lastChecked` is the page's "last updated" date, or 2026-12-20 when the page shows none.
- Bars with cheap *regular* prices (category `all-day`) from Time Out (Feb 2026), Secret NYC (Feb 2025), Tasting Table (Mar 2025), Mashed (Nov 2025) and OpenTable.
- Pins are estimated from street addresses (no geocoder reachable). The collector (`npm run collect`) replaces them with exact Google Places coordinates when it runs.
- The fetch tool summarized pages rather than quoting them, so item labels are paraphrased. Prices and times were asked for venue by venue.

## Left out on purpose

- Venues with no days/times, no final price ("half off", "$3 off"), or drinks only above the caps.
- 12 all-day bars whose only source was atly.com (a review aggregator): Welcome to the Johnsons, White Horse Tavern FiDi, Clockwork, Blue Ruin, Lucky, Rocka Rolla, Caribbean Social Club, Duff's, H&H Reserve, Evil Twin DUMBO, Jing Li, El Coco 8th Ave. Worth adding once a menu or 2025+ guide confirms them.
- Plug Uglies (Gramercy): deal predates the bar's 2024 move.
- Penn Station and Washington Heights pages failed to load; re-run later.

## Spot-check first (sources disagreed; the chosen value is in each place's note)

Miss Nellie's ($10 vs $12 cocktails), The Wayland, Botanica Bar, Time Out Market, Theory Lounge, Westville Dumbo, Teddy's F&B, Seven Sins, Banter, Crown Alley, Chelsea Bell, Mad Dog & Beans, Sagaponack, At The Wallace.

## Pages used

- https://happy-hour.nyc/brooklyn/dumbo-happy-hour (2)
- https://happy-hour.nyc/manhattan/alphabet-city-happy-hour (3)
- https://happy-hour.nyc/manhattan/chelsea-happy-hour (4)
- https://happy-hour.nyc/manhattan/chinatown-happy-hour (2)
- https://happy-hour.nyc/manhattan/columbus-circle-happy-hour (1)
- https://happy-hour.nyc/manhattan/east-harlem-happy-hour (3)
- https://happy-hour.nyc/manhattan/east-village-happy-hour (9)
- https://happy-hour.nyc/manhattan/fidi-happy-hour (6)
- https://happy-hour.nyc/manhattan/flatiron-happy-hour (8)
- https://happy-hour.nyc/manhattan/garment-district-happy-hour (3)
- https://happy-hour.nyc/manhattan/gramercy-happy-hour (1)
- https://happy-hour.nyc/manhattan/grand-central-happy-hour (3)
- https://happy-hour.nyc/manhattan/greenwich-village-happy-hour (6)
- https://happy-hour.nyc/manhattan/hamilton-heights-happy-hour (6)
- https://happy-hour.nyc/manhattan/harlem-happy-hour (9)
- https://happy-hour.nyc/manhattan/hells-kitchen-happy-hour (8)
- https://happy-hour.nyc/manhattan/hudson-yards-happy-hour (4)
- https://happy-hour.nyc/manhattan/inwood-happy-hour (4)
- https://happy-hour.nyc/manhattan/kips-bay-happy-hour (8)
- https://happy-hour.nyc/manhattan/koreatown-happy-hour (2)
- https://happy-hour.nyc/manhattan/lower-east-side-happy-hour (3)
- https://happy-hour.nyc/manhattan/meatpacking-happy-hour (2)
- https://happy-hour.nyc/manhattan/midtown-east-happy-hour (7)
- https://happy-hour.nyc/manhattan/midtown-happy-hour (1)
- https://happy-hour.nyc/manhattan/morningside-heights-happy-hour (3)
- https://happy-hour.nyc/manhattan/murray-hill-happy-hour (3)
- https://happy-hour.nyc/manhattan/noho-happy-hour (1)
- https://happy-hour.nyc/manhattan/nolita-happy-hour (3)
- https://happy-hour.nyc/manhattan/nomad-happy-hour (8)
- https://happy-hour.nyc/manhattan/soho-happy-hour (4)
- https://happy-hour.nyc/manhattan/south-street-seaport-happy-hour (3)
- https://happy-hour.nyc/manhattan/theater-district-happy-hour (5)
- https://happy-hour.nyc/manhattan/times-square-happy-hour (5)
- https://happy-hour.nyc/manhattan/tribeca-happy-hour (6)
- https://happy-hour.nyc/manhattan/union-square-happy-hour (8)
- https://happy-hour.nyc/manhattan/upper-west-side-happy-hour (11)
- https://happy-hour.nyc/manhattan/west-village-happy-hour (3)
- https://happy-hour.nyc/queens/long-island-city-happy-hour (6)
- https://secretnyc.co/best-dive-bars-in-nyc/ (2)
- https://tastingtable.com/1814596/best-affordable-cheap-bars-nyc (2)
- https://www.opentable.com/r/el-coco-9th-ave-new-york (1)
- https://www.timeout.com/newyork/bars/best-dive-bars-in-nyc (5)

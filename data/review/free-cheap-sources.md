# Free and cheap-eats places: sources

Added to `data/deals.json` on 2026-12-11. Every row was opened with WebFetch on
2026-12-11; the quotes are copied from what the page showed. Some pages were
served from the fetch tool's cache, and where it gave a retrieval date that
date is noted. Toast pages (toast.app / toasttab.com) are each restaurant's own
online ordering page; their hours are the hours Toast lists for the
restaurant.

Pins come from the street address (and well-known landmark positions for the
museums), not from a geocoder, so they can be off by about a block. Zucker's
(356 Devoe St) is the least certain: it may be off by 2 to 3 blocks along
Devoe St.

## Free / pay what you wish (category `free`)

| Place | Area | Source | What confirms price | What confirms hours |
|---|---|---|---|---|
| The Metropolitan Museum of Art | ues | https://www.metmuseum.org/plan-your-visit | "the amount you pay for admission is up to you, but you must pay something ($00.01 minimum per ticket)" (NY State residents; "you must have a New York State billing address" to buy online) | "Sunday 10 am–5 pm", "Monday 10 am–5 pm", "Tuesday 10 am–5 pm", "Wednesday Closed", "Thursday 10 am–5 pm", "Friday 10 am–9 pm", "Saturday 10 am–9 pm" |
| Guggenheim Museum | ues | https://www.nyc.gov/site/dcla/resources/free-and-suggested-admission.page (cache: 2026-12-11) | "Pay What You Wish Tuesdays and Sundays 4:00 PM – 5:30 PM"; "Advance reservations are strongly recommended" | same line. guggenheim.org pages need JavaScript and could not be read. Address "1071 Fifth Avenue" confirmed on a Guggenheim press kit: https://www.guggenheim.org/wp-content/uploads/2022/07/press-kit-sensory-poetics-collecting-abstraction-20220708.pdf |
| Cooper Hewitt, Smithsonian Design Museum | ues | https://www.cooperhewitt.org/visit/plan-your-visit/ | "Pay What You Wish, 5 to 6 p.m. daily" | "Museum, SHOP, and Garden: Daily 10:00 a.m. to 6:00 p.m."; address "2 East 91st Street New York NY 10128" |
| Neue Galerie New York | ues | https://neuegalerie.org/visit | "The museum is open late and offers free admission from 5 to 8 p.m. on select Fridays." FAQ: "free admission to the museum from 5 to 8 p.m. on the first Friday of each month."; "Admission is granted on a first-come, first-served basis." | same; address "1048 Fifth Avenue / New York, NY 10028" |
| The Jewish Museum | ues | https://thejewishmuseum.org/visit/ | "Free admission every Saturday, the third Thursday of the month from 5 - 8 pm, and on select holidays." | "Saturday: 11 am - 6 pm"; "Third Thursdays, 5 - 8 pm" "Free"; address "1109 5th Ave at 92nd St." |
| El Museo del Barrio | ues (104th St, East Harlem edge of Museum Mile) | https://elmuseo.org/visit/plan-your-visit/ (cache: 2026-12-10) | "El Museo del Barrio is pleased to be a Pay-What-You-Can museum." Adults "$9", Students and Seniors "$5" | "We are open Thursday through Sundays from 11:00 AM – 5:00 PM."; address "1230 5th Avenue New York, NY 10029" |
| Museum of the City of New York | ues (103rd St, East Harlem edge of Museum Mile) | https://www.mcny.org/visit | "Wednesdays – Free for everyone**"; "** With ID, does not apply to groups (10+ people)"; "Free Wednesday tickets only available at ticket counters." | "Open: Mon-Fri 10-5 \| Sat-Sun 10-6 \| Open Late on Wednesdays until 9"; address "1220 Fifth Avenue @ 103rd St." |
| The Frick Collection | ues | https://www.frick.org/visit (cache: 2026-12-11) | Wednesday "Pay-What-You-Wish: 1:30 to 5:30 p.m.*" (online reservation minimum $5; onsite not guaranteed); "free Louis Vuitton First Fridays on the first Friday evening of every month (except January and September)" | Friday "5:30 to 9:00 p.m."; address "1 East 70th Street, New York, NY 10021". Also https://www.frick.org/tickets/discounted_free: "Pay-what-you-wish admission is offered on Wednesdays from 1:30 to 5:30 p.m." |
| Asia Society Museum | ues | https://asiasociety.org/new-york/plan-your-visit (cache date unknown) | "We are pleased to offer free museum admission on Fridays." | "Open Tuesday through Sunday, 11 a.m. to 5 p.m. Closed Mondays."; address "725 Park Avenue (at 70th Street)" |

## Cheap eats (category `cheap-eats`)

| Place | Area | Source | What confirms price | What confirms hours |
|---|---|---|---|---|
| Karczma | greenpoint | https://karczmabrooklyn.com/menu/ | "Zurek podawany w chlebie" $8.00 (served with egg and potatoes); "Flaki" $7.50 | Monday–Thursday "12:00 PM - 10:30 PM", Friday–Saturday "12:00 PM - 11:30 PM", Sunday "12:00 PM - 10:00 PM"; address "136 Greenpoint Ave, Brooklyn, NY 11222" |
| Frankel's Delicatessen | greenpoint | https://toast.app/r/frankel-s-delicatessen-631-manhattan-ave/order | "Egg & Cheese" / "egg & American cheese on our signature challah roll" / "$9.95"; "All-Beef Hot Dog" / "$6.00" | "Sunday 8:00 am - 2:45 pm" (same every day); address "631 Manhattan Ave, Brooklyn, NY 11222" |
| Retro Polish Restaurant | greenpoint | https://toast.app/r/retro-polish-restaurant-and-wine-bar/order | "Two Eggs any style" "$10.00"; "Create your own omelette" "$10.00" | section heading "Breakfast (9.30am-2pm)"; restaurant "Sunday 9:30 am - 9:15 pm" ... "Friday 9:30 am - 10:15 pm", "Saturday 9:30 am - 10:15 pm"; address "853 Manhattan Avenue, Brooklyn, NY 11222" |
| Zucker's Bagels (Devoe St) | williamsburg (East Williamsburg) | https://www.toasttab.com/local/order/zuckers-356-devoe-street-356-devoe-st (cache date unknown) | "Two Eggs on a Bagel" $6.25 | every day "7:00 am - 2:00 pm"; address "356 Devoe St, Brooklyn, NY 11211" |
| La Esquina (Upper East Side) | ues | https://toast.app/r/la-esquina-upper-east-side/order | "BREAKFAST BURRITO" "$10.00" (MAINS section, no separate hours); "TINGA DE POLLO TACO" $5.50 | "Sunday \| 11:00 am - 9:30 pm" ... "Saturday \| 11:00 am - 9:30 pm"; address "1402 2nd Ave, New York, NY 10021" |

## Looked at and left out

| Place | Why |
|---|---|
| Whitney Museum, MoMA (from `src/data/spots.ts`) | Not in or next to Williamsburg, Greenpoint or the Upper East Side. |
| Williamsburg Biannual | City list says free Fri/Sat by appointment, but its own page gives hours ("Thursdays, 1-5PM"; Fri/Sat by appointment) without saying it's free. No single page confirms both. |
| Pete's Candy Store (Williamsburg) | Calendar says "All shows are free ... (unless otherwise listed)" but no page gives opening hours. |
| City Reliquary | Not free ("General Admission: $10"). |
| Brooklyn Brewery | Tours paused; no free entry stated. |
| Gracie Mansion | Tours are "$10 per attendee". |
| Asia Society "Free Friday Leo Bar" page | 2019 event page; used the current visit page instead. |
| Best Pizza, Paulie Gee's Slice Shop, Joe's Pizza (Williamsburg), Williamsburg Pizza, Vinnie's, Two Boots UES | Own/ordering pages list only whole pies, no slice prices. |
| Little Italy Pizza (179 Bedford), Mimi's Pizza, Gotham Pizza (UES) | Slice prices confirmed on Slice, but no closing time on the page. |
| Peter Pan Donut & Pastry Shop, Lite Bites (Greenpoint), Pick-A-Bagel (UES) | Prices confirmed, but the page gives only a single "online ordering hours" line (no days) or none. |
| La Superior (Williamsburg) | Tacos $5.50 each; two make a meal at $11. |
| Taqueria Bar II, Cocina del Sur, Joju UES | Nothing filling at $10 or less. |
| Xi'an Famous Foods, Vanessa's Dumplings, Mamoun's, Schaller's Stube | Own sites show hours but no prices (or a menu image that couldn't be read). |
| Apollo Bagels, Modern Bread & Bagel UES, Orwashers UES | Only plain bagels/pastries at $10 or less, or no hours by day. |

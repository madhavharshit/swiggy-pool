# Swiggy Pool

Private, unofficial hackathon prototype. See [the full specification](BRIEF.md).
[Storefront](http://localhost:5173/) · [Judge dashboard](http://localhost:5173/impact) · [Recording script](WALKTHROUGH.md) · [Architecture and production notes](PRODUCTION.md)

Run locally with Node 24 or later. The campus demo works without a Swiggy login or external database. All ordering, payments and dispatch are simulated.

## Checkpoints

- [x] 1. TypeScript pricing and matching engines, terminal demo and logic tests.
- [x] 2. Mobile and desktop onboarding, restaurant search, menus, cart and solo checkout with pool recommendations. Check official Swiggy MCP documentation and access, isolate provider and seed offline catalog.
- [x] 2.5A. Swiggy Food OAuth and tool discovery. The first sign-in reported 20 tools.
- [x] 2.5B. Verified live location lookup, restaurant search, menus, dish search, empty offer responses and the empty Swiggy cart.
- [x] 2.5C. Live menu selection, campus cart review, simulated pool estimates and fallback.
- [x] 3. Persistent backend, pool discovery, create/join/leave, synchronized lobby, simulated participant and demo reset. Test separate sessions.
- [x] 4. Bill revisions, independent simulated payments, confirmation, pickup codes, tracking and savings history.
- [x] 5. Judge dashboard, campus calculator, walkthrough script, production notes and end-to-end verification.
- [x] 6. Mobile and desktop checks, dialog accessibility, Swiggy status recovery and demo rehearsal.

## Run the web app

Use Node 24+ and run `npm ci` once, then `npm run dev -- --host 127.0.0.1`. Open [the campus storefront](http://localhost:5173/) on the printed port. Use localhost consistently so the demo and live pages share the same tab storage.
The React app and its local catalog API run together. Use `npm run build` followed by `npm run preview`
to test the build. The included Vite server runs the catalog, pool and MCP endpoints in both modes.

Click Hostel A Gate or the student initials to change the selected campus, hostel, gate or student.
The default is Aarav at Thapar University, Hostel A, Hostel A Gate. Choose Campus Burgers,
add a Classic Veg Burger and open the cart. Compare ₹176 solo with an estimated ₹146 in a pool.
Add another burger to see proportional discounts. Hostel C Gate demonstrates an empty pool list.
**Refresh demo pools** restores missing examples without extending any active timer.
Demo photos and art are AI generated. The separate live catalog uses Swiggy data and available restaurant images.

### Thapar University example

The Patiala demo uses Hostels A, B, C, D, E, H, J, K, L and M. Each selects its corresponding gate by default. Students from different hostels can select the same meeting point, including [COS or Jaggi](https://www.reddit.com/r/ThaparUniversity/comments/1p2yu32/top_5_things_to_eat_in_thapar/), [Nirvana Park](https://www.collegebatch.com/reviews/17009-thapar-institute-of-engineering-and-technology-patiala) or the [Nava Nalanda library garden](https://tslas.thapar.edu/life/library). These are proposed demo locations. The 10,000-student starting population is a student estimate. The prototype has no university endorsement or verified delivery access.

### Phase 5 · Judge dashboard

Open **Judge dashboard** at the bottom of the campus app or keep [Campus impact](http://localhost:5173/impact) open in a separate tab while two students check out. Choose Thapar University for the burger walkthrough. The aggregate stream updates automatically. A fresh database has no confirmed pools until you complete a demo checkout. Switching campuses changes the observed metrics. The hypothetical scenario stays independent.

**Demo accounts** are Aarav Mehta, Diya Singh, Kabir Rao and Isha Nair. Use the profile initials to switch. A second tab can use **Open as Diya** in the lobby. For the scripted example, both students must select the same campus and Hostel A Gate. Sample dishes and lobby examples come from [the local provider](src/server/provider.ts) and [pool fixtures](src/pools.ts). SQLite schema and initialization live in [PoolStore](src/server/poolStore.ts) and [OrderStore](src/server/orderStore.ts).

[Join measurements](src/server/impactStore.ts) start with the first student-controlled cart in each pool. A match requires two nonempty carts. Pre-filled examples can match immediately. The denominator includes expired and cancelled attempts. Match timings are available only since the dashboard was added. Confirmed totals include earlier demo checkouts and simulated participants, excluding preloaded sample orders and solo purchases. The dashboard sends aggregate data without individual receipts or pickup codes.

**Campus calculator** models a hypothetical month. Choose Pilot, Base case or High adoption and adjust the sliders or type values. Select a group size in the sensitivity chart to see the same-volume trade-off. The model has no connection to Swiggy financial accounts or campus research.

| Base case illustration | Calculation | Result |
| --- | --- | --- |
| Active adopters | 10,000 students × 60% food buyers × 20% adoption | 1,200 |
| Monthly student orders | 1,200 × 4 | 4,800 |
| Food GMV | 4,800 × ₹150 | ₹7,20,000 |
| Incremental food GMV | 720 assumed recovered checkouts × ₹150 | ₹1,08,000 |
| Modelled revenue | 20% commission plus 1,200 pooled trips × ₹40 | ₹1,92,000 |
| Pooled contribution | Revenue less ₹58 per pooled trip and ₹3 per student order | ₹1,08,000 |
| Equal-volume contribution change | ₹1,70,400 cost saved less ₹1,44,000 lost fees and ₹14,400 offer funding | +₹12,000 |
| Change vs no-pool baseline | ₹1,08,000 less contribution from 4,080 solo orders | +₹26,400 |

The Pilot scenario shows a ₹480 decrease. No lift is guaranteed. See [the formulas](src/impact.ts), [pilot evaluation and production constraints](PRODUCTION.md) and the [2 minute 35 second recording script](WALKTHROUGH.md).

### Verification

Run from the project root after installing dependencies. The build runs TypeScript and Vite.

```sh
npm test
npm run lint
npm run build
```

The browser suites need Python 3, Playwright and Chromium. If missing, install Playwright in a virtual environment and run `python3 -m playwright install chromium`. Launch the in-memory test server in a separate terminal.

```sh
npm run dev -- --mode test --host 127.0.0.1 --port 5193 --strictPort
```

Run the scripts sequentially. Each checks the test server mode before resetting its own data.

```sh
python3 -B test/browser_phase3.py
python3 -B test/browser_phase4.py
python3 -B test/browser_phase5.py
python3 -B test/browser_phase6.py
```

Phase 6 checks cover 320, 390, 768 and 1440 px layouts, keyboard focus after closing the campus dialog, catalog retry and recovery from unavailable or malformed MCP status responses. The browser tests simulate Swiggy responses. To check a real connection separately, refresh the setup page, choose **Browse live food** and **Show saved locations**. Keep account details out of recordings. If the service is unavailable, use the campus demo.

Phase 5 verification passed all 42 automated tests, lint, build and all three Chromium suites. The build emits non-blocking module directive warnings from lucide-react. The walkthrough verified two student sessions and a live judge tab, including the ₹176 → ₹146 → ₹119 example, distinct codes, ₹480 in food GMV and ₹260 in group savings. Dashboard checks covered 320–1300 px, campus isolation, presets, custom assumptions, negative contribution, zero adoption and reset. The checks use the local demo and mocked MCP responses. Live-account checks from earlier phases are described below.

### Phase 3 · Try a shared pool

1. Choose **Explore pools**. Filter by cuisine, savings or closing time, or use the search field.
   Join Campus Burgers with one Classic Veg Burger. With three demo carts the group reaches
   ₹360, leaving ₹39 to unlock the ₹100 offer.
2. In the lobby, choose **Open as Diya** to open a second tab at the same pickup. Choose a
   dish and join. Both tabs update as quantities change. This link uses the next available
   demo profile. **Simulate a join** adds a labelled demo student instead.
3. Try **Mark my cart ready** in both tabs. Any change to group membership or food clears
   student readiness. Empty carts contribute nothing and share no delivery charges.
   Once all carts are ready, each student can review and confirm their simulated payment.
4. Try **Leave pool** to keep the individual cart. Use **Create a pool** to pick the
   restaurant, gate, capacity (2–6) and wait (1, 3, 5 or 10 minutes). The host can
   cancel for everyone. If the host leaves, the next human member takes over or the pool closes.
5. **Reset demo** clears shared pools and campus carts across tabs, then returns to the
   default profile and examples. It also replaces the local order history with the two sample orders. It leaves the Swiggy session and real cart untouched.

[PoolStore](src/server/poolStore.ts) keeps memberships, pooled quantities, frozen menus,
readiness and deadlines in SQLite under `.pool-data/campus.sqlite`. The [local API](src/server/poolApi.ts)
serializes changes in transactions, recalculates costs in paise and pushes updates through
server-sent events. Reloading or reopening a lobby preserves the original deadline. Expiry
returns students to individual checkout. Profile selection and individual cart copies remain
in each tab's session storage. Use different demo students for independent sessions.
The four selectable profiles are fictional and have no authentication. Use on a trusted
local machine only. Imported menus are client-supplied snapshots for simulation. Creating
a pool shares the saved public menu and dish selections with that pickup. Live availability
and prices are not rechecked. Swiggy account information stays out of the pool database.

Run `npm test`, `npm run lint` and `npm run build`. For the multi-window browser walkthrough
use Python Playwright with Chromium installed. Run `npm run dev -- --mode test --host 127.0.0.1 --port 5193 --strictPort`
in another terminal, then `python3 test/browser_phase3.py`. The test checks for an isolated
in-memory database before resetting it and waits for a one-minute pool to expire.

### Phase 4 · Checkout, pickup and savings

1. In the Hostel A Gate burger example, let Diya join with a Classic Veg Burger. With
   three demo fries and two burgers the combined food total is ₹480. Each burger
   costs ₹119 including charges after the offer, saving ₹57 compared with ₹176 solo.
   For a one-tab demo, choose **Simulate a join** instead of opening Diya's tab.
2. Mark each human cart ready, then choose **Review & pay**. Check the two columns
   and confirm only your own share. Demo students approve automatically. To see
   recovery, choose **Simulate payment failure** and retry. Human approvals can be
   withdrawn until the last confirmation.
3. For a revision test, approve in one tab and edit the other cart before confirming.
   Both students must mark their carts ready again. **Review revised bill** shows
   the updated split. An expired or cancelled pool releases pending approvals.
4. After the last approval, both lobbies show the same delivery with individual
   receipts and six-digit pickup codes. The demo advances every 12 seconds, or use
   **Next demo step**. At the pickup point choose **Collect my bag** in each tab.
   Demo students collect automatically. After a minute at pickup, the simulation
   marks any remaining bags collected. Delivery progress survives a restart.
5. [Savings & orders](http://localhost:5173/orders) lists this student's confirmed
   orders and two labelled examples. Filter by pooled or individual orders and
   open a receipt to track it. Lifetime savings include sample history. Estimated
   trips saved count group size minus one per pool. Offline solo practice without
   the campus server does not create a receipt or affect history.

The [pool store](src/server/poolStore.ts) validates the current student, readiness,
bill version and exact amount in integer paise. Membership and food changes invalidate
earlier approvals. The last approval moves the pool into a single order in the same
SQLite transaction. The [order store](src/server/orderStore.ts) saves per-student
receipts and codes, keeps the delivery clock and returns only the selected student's
code and receipt. Demo profiles are selectable, so codes are illustrative. No real
payments, Swiggy writes, restaurant orders, delivery requests or pickup checks occur.
The same simulation works with menus imported from the read-only Food MCP.

Run `python3 -B test/browser_phase4.py` against the isolated server above after the
Phase 3 test finishes. Both scripts reset the isolated demo. The Phase 4 walkthrough
covers two students, changed bills, retries, pickup, history and individual checkout.

### Phase 2.5A · Connect the local app

Start the local server as above. Open [Swiggy MCP setup](http://localhost:5173/swiggy)
or use the storefront footer link for the active port. Keep the hostname localhost
throughout sign-in. The setup endpoints accept local connections only.

Choose **Connect Swiggy Food**. Review Swiggy’s consent screen and sign in on
mcp.swiggy.com using your phone and OTP. Never paste codes, tokens, or the callback URL into chat.
Success shows the tool names returned by the Food server. No shopping tools are invoked.
Swiggy's tools permission is broad and can include purchases. The setup page only performs the MCP handshake and discovery. Saved locations are requested from the Live food page on demand.

The [local middleware](src/server/swiggy.ts) registers a public OAuth client and uses PKCE
with a browser-bound state check. The callback is http://localhost:5173/api/swiggy/callback
at the default port. Start over if sign-in takes longer than ten minutes.
The server holds the access token in memory for a local session valid up to one hour.
No refresh tokens are saved. Disconnect locally or restart the server to clear access.
Local disconnect does not revoke the authorization on Swiggy. Use only on a trusted development machine.
This connection belongs to the app, independent of Codex tools or demo student profiles.

Verified public OAuth metadata, Food authentication challenge and dynamic client registration.
The initial authenticated connection discovered 20 tools. A restart clears this session.
See [Swiggy authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/).

### Phase 2.5B · Live food

Use **Browse live food** after signing in, or choose [Live food](http://localhost:5173/live)
from the campus demo. Select **Show saved locations**, choose a label and search for
a restaurant or cuisine. Open a restaurant to browse more menu pages, search for
a specific dish or check coupons. **View Swiggy cart** reads the existing cart separately.
The local practice cart uses demo charges on top of listed base prices, ignores customizations
and clears on leaving the menu. It never edits Swiggy's cart. No payment or order tools are enabled.

[Food adapter](src/server/food.ts) restricts calls to get_addresses, search_restaurants,
get_restaurant_menu, search_menu, fetch_food_coupons and get_food_cart. The server
checks the session's discovered tools and filters responses before returning them.
Only location labels and IDs are returned for addresses. Street addresses, phone numbers
and payment details are omitted. See the [Swiggy Food reference](https://mcp.swiggy.com/builders/docs/reference/food/search_restaurants/).
The standalone [campus demo](http://localhost:5173/) uses the local catalog and remains
available offline or if the MCP service fails.

Phase 2.5B checks passed with `npm test` (18 tests), `npm run lint` and `npm run build`.
The SDK transport test uses simulated HTTP responses. Browser checks with mock data covered
location selection, restaurant and menu search, practice totals, coupons and the read-only
cart at 320, 390 and 1280 px. Live account checks confirmed restaurant results, menu images, a ₹75 burger and a ₹128.75
practice estimate. Both restaurants returned empty coupon lists, one after a retry.
After the parser fix, both saved locations correctly displayed Swiggy’s empty cart.
The practice cart stayed local. Populated cart totals and positive coupon eligibility were
tested using sample responses only. No products or coupons were added to the real cart.
The local server keeps sessions in process memory across Vite config reloads. Exiting the
process, disconnecting or reaching the original expiry still ends access.

Phase 2 checks passed with `npm test` (8 tests), `npm run lint` and `npm run build`.
Chromium checks covered the demo checkout, price changes, refresh, student switch,
empty pickup and dish search at 320, 390, 768 and 1360 px.

### Phase 2.5C · From live dishes to a campus estimate

1. In the same localhost tab, choose **Live food**, sign in if needed and browse a restaurant.
2. Add dishes and choose **Review campus cart**. Check the student and gate, or choose
   **Change**. The saved Swiggy location only determines which live restaurants you see.
3. Continue to the campus cart. If that demo student already has a cart, review the
   replacement warning. **Keep browsing** leaves the existing cart intact.
4. Choose **Find a pool & save** when a match exists, or **Create a pool** with three demo students to try the preview. Try changing quantities, or use
   **Add more** to browse the saved selections and currently loaded menu items.
   The restaurant also appears on the campus home screen while its cart is active.

The [cart adapter](src/campusCart.ts) records public restaurant and dish fields, the
selected quantities and import time in this tab. The saved menu includes selected
items and up to 100 dishes in total when fewer than 100 are selected. No address,
account credential or real cart data is copied. Prices are snapshots. Import again
to update them. When disconnected you can still use saved items and the demo catalog.
The five-minute example pool uses three simulated students with sample subtotals
from low-priced items on the same menu. Hostel C Gate has no pool. The demo ₹100
offer at ₹399, taxes, fees and fulfillment are illustrative. No Swiggy coupon,
order, payment or cart update is sent.

Checks passed with 22 tests, lint and build. Chromium checks with sample responses
covered 320, 390, 768 and 1280 px, including student isolation, refresh, cancellation
and signed-out fallback. The signed-in walkthrough imported a ₹75 burger. Solo and
pooled estimates were ₹128.75 and ₹98.75. At three burgers the example pool
reached ₹460 and unlocked the group discount. Returning to one removed it.

## Run phase 1

Node 24+ runs the TypeScript directly. No installation or credentials needed.
Run `npm run demo` for two estimates and `node --test test/engine.test.ts` for the six engine tests.
All inputs are simulated.

[Pricing](src/pricing.ts) uses integer paise. The sample rates are 5% tax on food before discounts,
₹10 per person and ₹40 delivery per order. Only an explicitly pool-eligible offer applies,
at most once, proportional to qualifying food. Rounding uses largest remainders with student ID
as the tie-breaker. All quotes are estimates. Pass the updated cart list after any change.

[Matching](src/matching.ts) takes a campus-specific pickup ID and one proposed cart per
acceptable restaurant. Only open, unexpired pools with space and no duplicate membership qualify.
Ranking weights are 55% savings up to ₹40, 20% projected offer progress, 15% projected occupancy
and 10% closing sooner within five minutes. A single restaurant choice restricts the search.

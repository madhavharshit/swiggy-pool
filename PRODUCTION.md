# From local demo to campus pilot

## System boundary

The running prototype uses React, TypeScript and a Vite middleware backend on the same machine. A trusted tester can choose any of four fictional identities. The local database and OAuth session are separate. A campus identity does not represent a verified Swiggy customer.

| Area | What runs today | Pilot requirement |
| --- | --- | --- |
| Discovery | Demo menus and prices or read-only Swiggy Food MCP searches, menus, locations, coupon lookup and cart inspection when connected | Serviceability, live availability, consent and vendor-approved quote APIs |
| Pools | Local SQLite transactions, campus and pickup matching, seat limits, deadlines, private cart editing and server-sent events | Authenticated memberships, cross-device sync, access controls, rate limits and durable event delivery |
| Checkout | Local estimates in integer paise, individual approvals, failed-payment simulation and a single shared receipt | Payment provider approvals, reconciliation, refunds and a supported consolidated ordering service |
| Fulfilment | A clock advances delivery status. Each demo student has a labelled bag and a unique code | Restaurant pack verification, dispatch integration, rider compensation and authenticated collection |
| Impact | Aggregate demo receipts and join timestamps plus a separate calculator | A controlled incrementality study, measured costs and finance-approved accounting |

## Architecture and data

- [Pool middleware](src/server/poolApi.ts) exposes loopback-only event streams and actions. [PoolStore](src/server/poolStore.ts) creates the schema at startup. The meta row tracks revision and reset generation. Pools freeze a restaurant menu, deadline and pickup. Members store item counts and readiness. Payments record approvals against the current version.
- [Pricing](src/pricing.ts) splits eligible delivery equally and allocates the offer proportionally in paise. [Matching](src/matching.ts) filters for mandatory compatibility before ranking. The final approval writes one order plus individual parcels and removes the active pool in one transaction. [OrderStore](src/server/orderStore.ts) keeps receipts, pickup codes, staged timestamps and two labelled historical examples.
- [Impact queries](src/server/impactStore.ts) aggregate by campus. The attempts table records the first student-controlled join and the first time two filled carts meet. The judge stream sends counts and the latest group summary. It omits student names, codes, address data and individual items. Timings before this instrumentation are unavailable. [The calculator](src/impact.ts) uses only its editable assumptions.
- [Swiggy connection](src/server/swiggy.ts) keeps OAuth tokens in process memory. The [Food adapter](src/server/food.ts) allows six read operations. Saving a menu creates a local snapshot of public fields. A snapshot cannot guarantee that a restaurant is still accepting orders or that current prices match. The live adapter never sends payment or order instructions.
- One process with SQLite suits a local presentation. For a pilot, use a transactional shared database, server-side identity and role checks, unique request IDs, an outbox for state changes, resumable subscriptions and monitored expiry jobs. Preserve the bill version and per-user receipt boundary. Minimize profile data, encrypt sensitive records, set retention periods and provide a deletion path.

## Operational gates

1. **Independent payments.** Obtain each student's consent to an exact, time-limited quote. Authorize each share separately. Invalidate stale approvals and release holds on departure, timeout or failed group confirmation. Require a new approval for every changed amount. Submit a single idempotent restaurant request. Coordinate capture with acceptance and compensate partial success with voids or refunds. Reconcile provider events, platform records and merchant settlement.
2. **Offers, pricing and tax.** Request a server-authoritative combined quote including minimums, item exclusions, packaging, personal fees and taxes. Apply only pool-eligible promotions once. Record the funding split between platform and merchant. Allocate the discount to eligible items with deterministic paise rounding. Requote on inventory or price changes and provide solo checkout or cancellation.
3. **Restaurant consolidation.** Verify stock, kitchen capacity and serviceability immediately before submission. Keep individual substitutions, allergy notes, receipts and opaque package labels under one restaurant ticket. Require acceptance and bag count checks. A rejection or missing item needs a new quote and approval or an explicit refund path.
4. **Delivery and pickup.** Check carrying capacity, route feasibility, campus access, safe handoff locations and food quality limits. Compensate riders for distance, bag count, waiting time, handling and failed handoffs. A shared fee does not establish rider cost. Issue expiring single-use codes, verify each bag at collection and support late or disputed pickups. Never auto-collect in production.
5. **Campus safety.** Verify campus affiliation with consent, expose only common pickup points and pseudonymous profiles, and prevent access to another student's cart, code or payment details. Apply abuse controls and restrict low-volume analytics to avoid identifying individuals.

## What would justify expansion?

Start with a few restaurants and pickup points at high-density meal times. Randomize comparable pickup areas or time windows to limit spillover between participants. Compare completed student orders per eligible checkout against a control, including shifts from existing solo orders. Track time to match, opt-out, failure and refund rates, repeat use, kitchen delays, rider earnings per hour, missed collections and support costs.

The calculator assumes one solo delivery per order. Existing batching can reduce the attainable trip savings. Measure actual route cost and net trips against the control. Count only additional purchases as incremental GMV. Model fees lost, commissions earned, discounts funded and extra handling. Validate a positive contribution change alongside service and rider outcomes before extending to another campus.

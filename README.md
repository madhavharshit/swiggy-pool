# Swiggy Pool

Private, unofficial hackathon prototype. See [the full specification](BRIEF.md).
Work one phase per request to conserve Codex usage.

## Checkpoints

- [x] 1. TypeScript pricing and matching engines, terminal demo and logic tests.
- [ ] 2. Mobile and desktop onboarding, restaurant search, menus, cart and solo checkout with pool recommendations. Check official Swiggy MCP documentation and access, isolate provider and seed offline catalog.
- [ ] 3. Persistent backend, pool discovery, create/join/leave, synchronized lobby, simulated participant and demo reset. Test separate sessions.
- [ ] 4. Bill revisions, independent simulated payments, confirmation, pickup codes, tracking and savings history.
- [ ] 5. Judge dashboard, campus calculator, walkthrough script, production notes and end-to-end verification.

## Run phase 1

Node 24+ runs the TypeScript directly. No installation or credentials needed.
Run `npm run demo` for two estimates and `npm test` for the six engine tests.
No web server yet. No Swiggy tool was listed in the initial environment. All inputs are simulated.

[Pricing](src/pricing.ts) uses integer paise. The sample rates are 5% tax on food before discounts,
₹10 per person and ₹40 delivery per order. Only an explicitly pool-eligible offer applies,
at most once, proportional to qualifying food. Rounding uses largest remainders with student ID
as the tie-breaker. All quotes are estimates. Pass the updated cart list after any change.

[Matching](src/matching.ts) takes a campus-specific pickup ID and one proposed cart per
acceptable restaurant. Only open, unexpired pools with space and no duplicate membership qualify.
Ranking weights are 55% savings up to ₹40, 20% projected offer progress, 15% projected occupancy
and 10% closing sooner within five minutes. A single restaurant choice restricts the search.

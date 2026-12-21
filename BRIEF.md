# PROJECT: SWIGGY POOL — Order Together, Save Together

## 1. Your Role

Act as an experienced full-stack developer, product designer, UI/UX expert and product architect. Build a high-quality, functional web application prototype for the Swiggy Food for Thought 2.0 competition.

Do not build a generic food delivery website or a static landing page. Build an interactive, realistic product experience that feels like a new feature Swiggy could introduce within its existing application.

Take ownership of implementation decisions, handle edge cases, test the application and ensure the complete user journey works.

## 2. Project Background

College students, particularly those living in hostels and PGs, frequently face problems while ordering food individually:

- Delivery charges make small orders expensive.
- Additional ordering fees discourage purchases.
- Some restaurants and offers have minimum cart value requirements.
- Students manually search for other people through friends, WhatsApp groups and hostel communities to place combined orders.
- Coordinating food selections, payments and delivery is inconvenient.
- Students sometimes abandon their carts because the total cost becomes too high.

Our solution is Swiggy Pool, a location-based food ordering matchmaking platform that connects students ordering from the same restaurant and sharing a common delivery location.

Users should be able to discover other students, combine their food orders, share eligible delivery charges, unlock eligible combined-cart offers and pay individually.

Users are sharing ordering expenses, not their food.

The solution must not suggest avoiding GST or other mandatory taxes. Applicable taxes must remain part of each user's bill.

## 3. Hackathon Context

This project is being developed for Swiggy Food for Thought 2.0.

Evaluation framework:

- Business Case Submission: 70% weightage.
- Prototype Demonstration: 30% weightage.

The prototype must support the business case by demonstrating:

- Problem-solution fit.
- A complete and functional user journey.
- Relevant Swiggy MCP integration.
- Technical and operational feasibility.
- Potential business impact.
- Scalability across college campuses.

The submission requires a short video walkthrough of a functional or simulated prototype, preferably a web application.

Therefore, prioritize a polished, reliable and demonstrable core experience over unnecessary production-level infrastructure.

## 4. Product Vision

Swiggy Pool should operate like carpooling for food delivery.

Instead of requiring users to invite people they already know, the application automatically discovers compatible users within the same campus community.

The three core product pillars are:

**Find → Pool → Save**

The primary business objective is converting abandoned and fragmented food-ordering demand into completed purchases.

The application should demonstrate how Swiggy can improve affordability, increase order conversion and potentially consolidate delivery operations.

## 5. Target Users

Initially target:

- College students.
- Hostel residents.
- PG residents.
- Students living in campus accommodation.

For the demonstration, create a fictional university campus environment with multiple hostels and common delivery points.

Users belonging to the same compatible delivery location should be able to participate in pooled orders.

The architecture should allow future expansion to offices, residential societies and coworking spaces.

## 6. Design and UI/UX Requirements

Create a premium, modern, mobile-first interface inspired by Swiggy's visual identity.

Design requirements:

- Use Swiggy-inspired orange, white and neutral colours.
- Use clean typography and excellent visual hierarchy.
- Use realistic restaurant cards and food images.
- Make the application feel like a real consumer product.
- Include smooth micro-interactions and subtle animations.
- Make buttons, transitions, modals and interactions meaningful.
- Use animated savings counters and combined-cart progress bars.
- Show live participant avatars and activity indicators.
- Include countdown timers for active pools.
- Use loading skeletons where appropriate.
- Include proper empty, loading, error and success states.
- Ensure excellent mobile responsiveness.
- Maintain a polished desktop experience for the hackathon demonstration.

Avoid excessive gradients, glassmorphism, oversized text, generic AI-generated layouts and unnecessary animations.

The design should resemble an actual food delivery application rather than a developer dashboard or template website.

Clearly identify the application as an unofficial hackathon prototype.

## 7. Core Application Screens

### Screen 1: Campus Onboarding

Allow the user to select:

- University or campus.
- Hostel or residential community.
- Common delivery location.
- Demo student identity.

Provide multiple predefined student profiles to support the demonstration.

Do not require complicated authentication or actual university verification for the prototype. Simulate verified campus membership.

### Screen 2: Home Page

Build a realistic food delivery home page containing:

- Current delivery location.
- Restaurant search.
- Cuisine categories.
- Popular restaurants.
- Restaurant ratings and estimated delivery times.
- Active pools nearby.
- Estimated potential savings.
- A dedicated Swiggy Pool section.

Include a prominent section such as:

"Students near you are ordering together."

Display active pools with:

- Restaurant name.
- Restaurant image.
- Number of participants.
- Remaining time.
- Combined cart value.
- Estimated individual savings.
- Common pickup location.
- Join Pool button.

Users should be able to browse restaurants normally or discover pools directly.

### Screen 3: Restaurant and Menu Page

Display:

- Restaurant information.
- Menu categories.
- Food images.
- Item descriptions.
- Prices.
- Add to Cart controls.
- Quantity controls.
- Available eligible offers.
- Active campus pools from that restaurant.

Allow users to add food to their own individual cart.

If an active compatible pool exists, display a contextual recommendation to join it.

Example:

"3 students at your hostel are ordering from this restaurant. Join their pool and potentially save ₹30."

### Screen 4: Individual Checkout — Critical Feature

This is one of the most important screens because it demonstrates the business problem directly.

Display a realistic individual checkout containing:

- Food subtotal.
- Applicable taxes.
- Delivery charge.
- Other charges.
- Eligible discounts.
- Final payable amount.

Example:

Food subtotal: ₹120
Applicable taxes: ₹6
Delivery fee: ₹40
Other charges: ₹10
Total: ₹176

Show a prominent contextual recommendation:

"Why pay the full delivery fee alone?"

"Join 3 students ordering from the same restaurant and potentially save ₹30."

Provide two clear options:

- Order Individually.
- Find a Pool and Save.

The user must always retain the ability to order normally.

This screen should communicate how pooling could prevent checkout abandonment.

### Screen 5: Pool Discovery

Build a dedicated live marketplace of compatible food pools.

Allow users to:

- Discover active pools.
- Search by restaurant.
- Filter by cuisine.
- Filter by expected savings.
- Filter by closing time.
- Create a new pool.
- Join an existing pool.

Only display joinable pools that are compatible with the user's delivery location, restaurant selection and timing requirements.

Each pool card should display:

- Restaurant.
- Participants.
- Available slots.
- Countdown timer.
- Current combined cart value.
- Estimated savings.
- Eligible offer progress.
- Common delivery point.

### Screen 6: Create a Pool

Allow users to create a pool by selecting:

- Restaurant.
- Maximum participants.
- Waiting duration.
- Common delivery point.

Provide reasonable defaults.

Recommended default matching window: 5 minutes.

Allow a maximum of approximately 4–6 participants for the initial prototype.

After creating a pool, automatically make it discoverable to compatible demo users.

Users should be able to leave or cancel a pool before final confirmation.

### Screen 7: Live Pool Lobby — Main Product Experience

This must be the most impressive and functional screen of the application.

Display:

- Restaurant name and information.
- Pool identifier.
- Live participant count.
- Participant avatars or anonymous names.
- Individual cart status.
- Combined cart subtotal.
- Remaining time.
- Eligible offer progress.
- Estimated individual savings.
- Common delivery location.
- Payment readiness status.

Every participant should manage their own food cart independently.

For example:

Student A: Burger — ₹120
Student B: Wrap — ₹150
Student C: Fries — ₹80
Student D: Sandwich — ₹100

Combined cart: ₹450

When participants add or remove items, update the combined cart immediately.

When new participants join, automatically recalculate estimated shared charges and savings.

Implement an "Unlock Together" progress bar.

Example:

Current combined cart: ₹342
Offer threshold: ₹399
Remaining amount: ₹57

Display relevant suggestions:

"Only ₹57 more to unlock an eligible ₹100 combined-cart offer."

Use realistic animations when a participant joins, a target is reached or savings increase.

The lobby must synchronize across multiple browser sessions.

### Screen 8: Individual Pooled Checkout

Every participant should receive an independent checkout summary.

Display a clear before-and-after comparison.

Example:

Ordering individually:
Food: ₹120
Taxes: ₹6
Delivery: ₹40
Other charges: ₹10
Total: ₹176

Ordering through Swiggy Pool:
Food: ₹120
Taxes: ₹6
Shared delivery: ₹10
Other charges: ₹10
Total: ₹146

You save: ₹30

Show:

- Original individual cost.
- Updated pooled cost.
- Shared eligible fees.
- Allocated eligible discounts.
- Total savings.
- Individual payment button.

Simulate individual payments without integrating a real payment gateway.

Participants should never need to transfer money to another student.

Require confirmation from all included participants before finalizing a consolidated order.

### Screen 9: Order Confirmation and Tracking

After successful simulated payments, display:

- Consolidated order confirmation.
- Individual order summary.
- Restaurant preparation status.
- Delivery status.
- Common pickup point.
- Estimated arrival time.
- Unique individual collection code.
- Total money saved.

Simulate the delivery lifecycle:

Order Confirmed → Preparing → Out for Delivery → Ready for Collection → Delivered

Display individually labelled food packages and collection codes as a proposed solution to food distribution problems.

### Screen 10: Savings and Order History

Create a simple section displaying:

- Lifetime money saved.
- Number of pooled orders.
- Individual order history.
- Recent successful pools.
- Estimated delivery trips consolidated.

Clearly label demo statistics and simulated environmental or operational metrics.

This screen is secondary to the core ordering journey.

## 8. Smart Matchmaking Engine

Implement an actual rule-based matchmaking algorithm.

Do not simply display hardcoded pool recommendations.

Mandatory matching conditions:

- Same campus delivery community or compatible common pickup point.
- Same restaurant.
- Pool has not expired.
- Pool has available participant slots.
- Pool is still accepting participants.

Rank compatible pools using:

- Estimated individual savings.
- Remaining waiting time.
- Number of participants.
- Combined cart progress.
- Likelihood of satisfying an eligible cart requirement.

A possible scoring model is:

Match Score =
Savings Score × 0.45
+ Location Compatibility × 0.25
+ Offer Progress × 0.15
+ Completion Readiness × 0.15

Use sensible normalization and clearly defined scoring logic.

Treat location and restaurant compatibility as mandatory filters rather than relying on the ranking score to reject incompatible pools.

Support two discovery modes:

1. Users who already know which restaurant they want.
2. Users who are flexible and want to discover the most economical available pool.

A rule-based system is sufficient. Do not train a meaningless machine learning model without real data.

## 9. Pricing and Savings Engine

Create a centralized, reusable pricing engine.

Calculate:

- Individual food subtotal.
- Applicable taxes.
- Eligible shared delivery fees.
- Non-shareable individual charges.
- Eligible combined-cart discounts.
- Final payable amount.
- Individual savings.
- Total pool savings.

For the initial demo, split eligible shared delivery fees equally among confirmed participants.

Allocate eligible combined-cart discounts proportionally according to individual eligible food subtotals.

Ensure rounding is handled correctly and all allocated amounts reconcile with the consolidated total.

Important requirements:

- Never remove applicable taxes.
- Do not assume every fee is shareable.
- Do not assume all promotional offers support pooling.
- Do not allow the same discount to be applied multiple times.
- Keep the original individual bill visible.
- Clearly distinguish estimated savings from finalized savings.
- Avoid unexpected price changes after payment confirmation.
- Do not allow negative payable amounts.
- Use configurable pricing assumptions rather than hardcoding calculations throughout the frontend.

If a participant leaves before confirmation, immediately recalculate the remaining users' estimated costs.

If a pool changes after payment authorization, require affected users to reconfirm the updated bill before proceeding.

## 10. Real-Time Multi-User Functionality

This is mandatory for the hackathon demonstration.

The application must support multiple browser sessions representing different students.

For example:

Browser Window A: Student A
Browser Window B: Student B
Browser Window C: Student C

When Student B joins a pool created by Student A:

- Student A should immediately see Student B join.
- Participant count should update.
- Combined cart should update.
- Offer progress should update.
- Savings estimates should update.
- Payment status should synchronize.

Use a shared backend and real-time subscriptions or WebSockets.

Do not rely solely on isolated browser localStorage for multi-user state.

Persist the important application state so that refreshing a browser does not destroy active pools.

## 11. Swiggy MCP Integration — High Priority

The hackathon explicitly evaluates usage of available Swiggy MCP capabilities.

Investigate the official Swiggy MCP documentation and inspect the actual tools and permissions available in the development environment.

Use official Swiggy MCP capabilities wherever relevant and supported, particularly for:

- Restaurant discovery.
- Restaurant search.
- Menus.
- Food item information.
- Prices.
- Available offers.
- Cart operations.
- Checkout estimates.

Do not invent MCP endpoints, tool names, capabilities or authentication mechanisms.

Build an isolated provider or adapter layer that separates Swiggy-specific integrations from application business logic.

Our custom application should handle:

- Campus communities.
- Pool creation and management.
- Matchmaking.
- Real-time collaboration.
- Shared-cost allocation.
- Individual simulated payments.
- Consolidated delivery simulation.

If MCP credentials or required capabilities are unavailable:

- Provide a clearly labelled demo data provider.
- Implement realistic fallback restaurant and menu data.
- Document which capabilities are real and which are simulated.
- Keep the integration architecture ready for actual MCP access.

Do not claim MCP integration is working unless it has actually been tested.

Do not place real orders, execute real payments or perform irreversible actions through MCP.

Store credentials securely in server-side environment variables. Never expose secrets in frontend code or commit them to Git.

## 12. Business Impact Dashboard

Create a lightweight, separate demonstration dashboard for judges.

Its purpose is to connect the working prototype with the 70%-weightage business case.

Display:

- Active campus pools.
- Successful pool formation rate.
- Average participants per pool.
- Average savings per participant.
- Average matchmaking time.
- Potential checkout recovery.
- Consolidated food GMV.
- Estimated incremental GMV.
- Potential delivery consolidation.
- Repeat usage potential.
- Illustrative contribution economics.

Include an interactive campus impact calculator with adjustable assumptions:

- Campus student population.
- Addressable food-ordering students.
- Adoption percentage.
- Monthly transactions per participant.
- Average individual food order value.
- Average pool size.
- Incremental transaction percentage.
- Delivery costs.
- Delivery fee revenue.

Recalculate the projected business impact when assumptions change.

Distinguish clearly between:

- Total GMV through the feature.
- Incremental GMV.
- Swiggy revenue.
- Estimated contribution.
- Actual observed demo metrics.
- Hypothetical business projections.

Do not present hypothetical figures as actual Swiggy or campus research data.

Include a transparent comparison between individual fulfilment and pooled fulfilment economics, considering both fee revenue reduction and potential fulfilment savings.

This dashboard should remain secondary to the consumer ordering experience.

## 13. Edge Cases and Operational Feasibility

Handle the following situations properly:

- No compatible pools available.
- Pool reaches maximum capacity.
- Pool countdown expires.
- A participant leaves.
- A participant removes their food items.
- Minimum order requirement is not met.
- An offer becomes unavailable.
- A participant fails to confirm payment.
- Restaurant becomes unavailable.
- Delivery locations are incompatible.
- User refreshes the application.
- Duplicate join attempts.
- Concurrent cart updates.
- Backend connection errors.
- MCP unavailable or authentication fails.

If matchmaking fails, provide a normal checkout or cancellation option.

If an offer threshold is not met, allow users to explicitly proceed with a revised bill where permitted, or cancel.

Do not automatically commit users to a more expensive order.

Use anonymous participant identities and common pickup locations. Do not expose personal phone numbers, private room numbers or unnecessary personal information.

## 14. Suggested Technology Stack

Use a modern, maintainable full-stack architecture.

Preferred stack:

- Next.js with TypeScript.
- React.
- Tailwind CSS.
- Framer Motion or equivalent lightweight animations.
- Lucide icons.
- Supabase/PostgreSQL for persistence.
- Supabase Realtime or WebSockets for synchronized pools.
- Next.js API routes or an equivalent backend.
- Swiggy MCP through a secure server-side integration layer.
- Simulated payment service.

If an existing repository or project structure is available, inspect it before making architectural decisions.

Use an equivalent stack if it is better suited to the available environment.

Avoid unnecessary dependencies and complicated infrastructure.

Provide an easy-to-run local demo. If external database credentials are unavailable, implement a local persistent backend with shared real-time state that still supports multiple browser sessions.

## 15. Suggested Database Structure

Design appropriate models for:

- Users.
- Campuses.
- Delivery communities.
- Pickup points.
- Restaurants.
- Menu items.
- Restaurant offers.
- Pools.
- Pool participants.
- Individual carts.
- Cart items.
- Payment confirmations.
- Orders.
- Order participants.
- Analytics events.

Use appropriate relationships and constraints.

Suggested pool states:

- OPEN
- LOCKED
- PAYMENT_PENDING
- CONFIRMED
- PREPARING
- OUT_FOR_DELIVERY
- DELIVERED
- EXPIRED
- CANCELLED

Ensure invalid state transitions are prevented.

The backend should be the source of truth for membership, pricing, capacity and confirmation.

## 16. Demo Mode — Mandatory

Build a dedicated hackathon demo mode.

Seed the application with:

- Multiple student profiles.
- Multiple campus hostels.
- Several common delivery locations.
- Approximately 8–12 realistic demo restaurants.
- Restaurant menus.
- Eligible sample offers.
- Multiple active food pools.
- Realistic pricing scenarios.
- Sample historical orders.

Provide a convenient way to switch between demo students.

Include a clearly labelled option to simulate additional participants joining a pool.

This simulation must use the same backend logic as real demo participants rather than simply changing visual counters.

Provide a Reset Demo button that restores a clean demonstration state.

Make sure all important functionality remains demonstrable even if external services are unavailable during the presentation.

## 17. Feature Implementation Priorities

### P0 — Mandatory

Complete these first:

- Campus onboarding.
- Restaurant discovery.
- Restaurant menus.
- Individual food cart.
- Individual checkout.
- Contextual pooling recommendation.
- Pool discovery.
- Pool creation.
- Pool joining and leaving.
- Real-time multi-user lobby.
- Smart matchmaking.
- Shared pricing engine.
- Combined-cart offer progress.
- Individual simulated payments.
- Consolidated order confirmation.
- Working demo data.
- Relevant Swiggy MCP integration wherever supported.
- Responsive UI.
- Error handling.

### P1 — High Value

Implement after the complete P0 journey works:

- Business impact dashboard.
- Interactive campus economics calculator.
- Advanced pool filters.
- Savings history.
- Order tracking simulation.
- Individual collection codes.
- Recommended menu items for eligible offer thresholds.
- Enhanced animations and visual polish.
- Demo reset functionality.

### P2 — Optional

Implement only if all mandatory features are reliable:

- Scheduled lunch and dinner pools.
- Predictive restaurant recommendations.
- Personalized food suggestions.
- Campus notifications.
- Loyalty rewards.
- Campus ambassador features.
- Expansion to offices and residential communities.

Do not sacrifice core functionality to implement optional features.

## 18. Testing Requirements

Write meaningful tests for the important business logic.

Test:

- Correct shared delivery calculation.
- Proportional discount allocation.
- Accurate tax handling according to configured assumptions.
- Currency rounding and total reconciliation.
- Participant joining and leaving.
- Pool capacity.
- Pool expiration.
- Matchmaking compatibility.
- Concurrent participant actions.
- Payment readiness.
- Pool finalization.
- Persistence after refresh.
- MCP fallback handling.

Run build, lint and relevant tests.

Manually test the complete user journey using multiple independent browser sessions.

Check mobile and desktop layouts.

Fix broken interactions, console errors, overflow issues and inconsistent UI states before considering the project complete.

## 19. Required Hackathon Demonstration Scenario

Ensure this exact scenario can be demonstrated smoothly.

Step 1:
Student A opens the application and selects a campus hostel.

Step 2:
Student A discovers a restaurant and adds a ₹120 food item.

Step 3:
Individual checkout shows a total of ₹176 under the configured demo pricing.

Step 4:
The application recommends joining a compatible nearby food pool.

Step 5:
Student A joins the pool.

Step 6:
Another student joins using a separate browser session.

Step 7:
Both sessions update in real time.

Step 8:
Students add their individual food items, increasing the combined cart value.

Step 9:
The combined cart reaches an eligible minimum order or offer threshold.

Step 10:
The application recalculates individual savings and displays a before-and-after comparison.

Step 11:
Students independently confirm their simulated payments.

Step 12:
The consolidated order is confirmed.

Step 13:
The application displays a common pickup point and individual collection codes.

Step 14:
The business dashboard demonstrates how the concept could improve customer conversion, affordability and delivery economics.

The exact bill should be generated by the pricing engine, not hardcoded into the UI.

This entire journey should be demonstrable within approximately 2–3 minutes.

## 20. Deliverables

Provide:

1. A complete functional web application.
2. All frontend and backend source code.
3. Database schema and seed data.
4. Real-time pooling functionality.
5. Swiggy MCP integration adapter.
6. Demo fallback provider.
7. Environment variable example file without secrets.
8. README with clear installation instructions.
9. Local development commands.
10. Testing instructions and test results.
11. Demo account information.
12. Short architecture documentation.
13. A list of actual versus simulated capabilities.
14. A short hackathon video walkthrough script.
15. A summary of limitations and potential production improvements.

Document what would be required for Swiggy to implement real independent payments, combined-cart offer eligibility, restaurant order consolidation and delivery partner compensation.

Keep the code and project private. Do not publish, deploy publicly or push to a public repository without explicit approval.

## 21. Final Instructions

Start by inspecting the current development environment and available project files.

Create a concise implementation plan and then proceed with development immediately.

Do not stop after providing a plan, wireframe or architecture explanation. Actually implement the application.

Make reasonable technical decisions independently.

Do not ask unnecessary questions unless a genuinely essential credential or requirement prevents progress.

Where credentials are unavailable, implement a working demo fallback and continue.

Prioritize:

1. Complete end-to-end functionality.
2. Real-time multi-user pooling.
3. Accurate and transparent savings calculations.
4. Swiggy MCP integration.
5. Excellent consumer UI/UX.
6. Business impact demonstration.
7. Reliability during the hackathon walkthrough.

The final product should make judges immediately understand the student problem, experience the proposed solution and recognize its potential business value for Swiggy.

Build Swiggy Pool as a realistic new product feature, not just a college project.

Begin implementation now.
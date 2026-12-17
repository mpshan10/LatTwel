# HER

Interactive Next.js hackathon prototype for women balancing caregiving and flexible work. Crochet is the single skill category. The user need is a design assumption pending consent-based validation.

## Run

`npm install` then `npm run dev`. Open http://localhost:3000.

## Demo

1. Create a profile with 30 minutes per day and select beginner.
2. Review the generated plan and complete all three activities.
3. Apply for the sample coaster order.
4. Open Vendor studio and assign the order.
5. Return to Opportunities and submit completion notes.
6. Approve the submission in Vendor studio and open Impact.

Vendor studio also supports registering a sample business and publishing new orders. Circle supports adding a tip. Reset demo returns all screens to the initial sample state.

## Scope and AI disclosure

Core interactions run in React memory. Refreshing clears the session. The daily plan is rule-based and labeled simulated AI. The vendor role, order and earnings are simulated. There is no live payment, identity verification or employer integration. Codex helped design and implement the app using the Matt Pocock prototype skill's explicit state transitions, visible outcomes and runnable demo guidance.

Next milestone is a consent-based mobile pilot with learners and a local retailer. Test schedule fit, time to first application and completion of first paid order. Pilot dependencies include a retailer, consent and data handling, crochet sample review and payment operations. Likely costs include hosting, localization, staff time and payment processing.


## Project structure

The workspace root is the HER project. Next.js routes live in src/app, feature code lives in src/modules, and shared UI and utilities live in src/shared. The root layout keeps demo state available across route navigation. A full reload resets the session.

The Supabase and auth folders are reserved for future integration. The demo requires no Supabase credentials. The /api/health endpoint reports the current demo mode.

---
status: accepted
---

# Clean TypeScript/Supabase Fresh Start with Single-Assignee Opportunity Model

We are replacing the in-memory JS prototype with a clean Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Supabase build, using one-click Demo Switcher logins backed by two pre-seeded Supabase Auth accounts (Worker and Vendor) and a single-assignee `Opportunity` + 1-to-many `Application` schema with both skill readiness and daily time matching.

## Considered Options

- Evolving the existing plain-JS/in-memory prototype vs. rebuilding cleanly in TypeScript + Tailwind + Supabase for the 4-member vertical-slice hackathon plan.
- Cookie/client-only fake role switching vs. real Supabase Auth with pre-seeded demo accounts.
- Single `Order` entity (1-to-1) vs. `Opportunity` + `Application` (1-to-many with single assignee closing remaining pending applications as `not_selected`).
- Hardcoded Impact baseline offset vs. computing all Impact metrics strictly from seeded live Supabase records.

## Consequences

- Real Supabase Auth and RLS policies work from Hour 1 while preserving zero-friction 1-click switching during the live pitch.
- Assigning one Worker to an Opportunity must atomically close the Opportunity and mark competing pending Applications as `not_selected`.
- All Impact counters and charts read directly from Supabase (`supabase/seed.sql` provides the realistic initial MMK dataset), eliminating baseline/DB math drift.

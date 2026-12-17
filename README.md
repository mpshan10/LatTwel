# LatTwel — From Potential to Opportunity

Demand-driven flexible-work platform connecting **Vendors** who need handmade production with **Workers** developing marketable skills around caregiving schedules (MMK · Crochet MVP).

See [CONTEXT.md](./CONTEXT.md) for the canonical domain glossary and [docs/adr/](./docs/adr/) for key architectural decisions.

## Tech Stack
- **Next.js 16 (App Router) + TypeScript**
- **Tailwind CSS v4 + Lucide Icons + Recharts**
- **Supabase** (PostgreSQL + Auth + Storage)
- **Google Gemini (`gemini-2.5-flash`)** with deterministic Daily Plan fallback

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run immediately in **Local Preview** mode (zero credentials required):
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
3. Connect live **Supabase + Gemini** when ready:
   - Copy `.env.example` to `.env.local` and fill in your Supabase & Gemini keys.
   - Run `supabase/migrations/0001_initial_schema.sql` and `supabase/seed.sql` in the Supabase SQL Editor.
   - Run `npm run seed:demo` to create the pre-seeded Worker & Vendor Auth accounts and demo MMK dataset.

## Routes (8 Role-Aware Screens)
- **Shared:** `/` (Landing + 1-click Demo Switcher), `/impact` (LatTwel Impact Report & Vendor Impact Report)
- **Worker:** `/onboarding`, `/learn` (Daily Plan + Learning Path + Practice Sample), `/opportunities`, `/assignments`, `/circle` (Worker-only)
- **Vendor:** `/vendor` (Publish Opportunities, Assign Workers, Approve Work Submissions)

## Scripts
- `npm run dev` — start local dev server
- `npm run typecheck` — run `tsc --noEmit`
- `npm run build` — production build verification
- `npm run seed:demo` — seed demo Auth accounts & MMK records into Supabase

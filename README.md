# LatTwel — From Potential to Opportunity

Demand-driven flexible-work platform connecting **Vendors** who need handmade production with **Workers** developing marketable skills around caregiving schedules (MMK · Handmade Crafts).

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
   - Apply the migrations in `supabase/migrations` in numeric order to install the schema, assessments, and craft catalog.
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

## Learning assessments

Local Preview supports module navigation, video tutorials, practice checklists, and photo previews. Reviews and verified completion require live Supabase.

1. Apply migrations through `0005_worker_profile_visibility.sql` in order. All 18 modules require photo evidence and administrator approval. The profile migration limits full profile rows to the owner and learning assessors. Vendors receive only a safe summary for Workers who applied to their Opportunities. A craft skill requires approval of all three modules.
2. Configure the Supabase URL, anon key and server-only `SUPABASE_SERVICE_ROLE_KEY`. Evidence uploads use the private `learning-evidence` bucket created by the migration. Deploy the upload route on a host whose request body limit supports up to 15 MiB plus multipart overhead, or use smaller images where the host limit is lower.
3. Give designated reviewers `{ "learning_assessor": true }` in Supabase Auth **app_metadata** through a trusted admin operation. Do not put the flag in user_metadata. A reviewer may need to sign in again to refresh the claim.
4. Open `/admin/learning-assessments` and sign in with the reviewer account. Workers use `/learn` to submit and see decisions. Review decisions appear in the module and Learning Path status when the Worker returns or refreshes the page.
5. Set `opportunities.material_availability` to `provided`, `available`, or `awaiting` when confirmed by the Vendor. The app shows Availability Not Confirmed when the field is blank.

Photographs are opened through short-lived signed URLs. Approvals record the reviewer's identity and update completion and category verification in one database transaction. Revision requests record feedback and preserve the earlier submission.

## Sign-in and registration

Open `/sign-in` or `/register`. The registration form asks Workers about craft interest, daily availability and experience, and asks Vendors for their business name.

Without Supabase configured, Local Preview supports these demo accounts only:

| Role | Email | Password |
| --- | --- | --- |
| Worker | worker.demo@lattwel.local | LatTwelDemoPassword123! |
| Vendor | vendor.demo@lattwel.local | LatTwelDemoPassword123! |

For real registration, configure the public Supabase URL and anon key in `.env.local`. Enable email authentication and add your local and deployed `/auth/callback` URLs to Supabase Auth redirect URLs. Set the deployed site URL in Auth settings. Apply the account provisioning migration after reconciling the overlapping migration version numbers already present in this repository. Check the deployed migration history before changing any versions.

The live demo-login endpoint is disabled by default. For a dedicated demo environment only, set `ENABLE_DEMO_LOGIN=true` and provision demo accounts with `npm run seed:demo`. Keep the service-role key server-side.

---
status: accepted
---

# Worker-Only Peer Matching Privacy Boundary via Curated Discovery RPC

We are adding **Peer Match** recommendations and **Learning Partner** connection requests inside `LatTwel Circle` (`/circle`) while keeping `public.profiles` row-level security locked to the profile owner and learning assessors. Rather than relaxing `profiles` `SELECT` policies for all Workers, Worker-to-Worker discovery reads exclusively through a dedicated `security definer` RPC (`worker_peer_directory`) gated by `current_user_role() = 'worker'` and an explicit per-Worker discoverability flag (`peer_matching_enabled`, default `true` with a one-click pause toggle).

## Considered Options

- **Relax `profiles` RLS so Workers can read other Workers' rows (rejected):** Exposes private caregiving schedules (`busy_hours`), `daily_plan_json`, and future sensitive fields directly to any authenticated Worker client.
- **Opt-in hidden by default vs. discoverable by default with one-click pause (chosen):** Opt-in produces an empty Peer Matching state for new cohorts and demos. Default-discoverable with a prominent pause toggle on `/circle` and `/profile` enables immediate peer discovery while giving Workers full control over visibility.
- **Curated `security definer` projection RPC (chosen):** Returns only safe, non-sensitive peer discovery fields (`id`, `name`, `avatar_url`, `bio`, `skill_goal`, `craft_interests`, `skills`, `is_work_ready`, `work_mode`, `daily_minutes`, coarse `location`, and joined `Community` slugs) while strictly excluding `busy_hours`, `household_items`, `daily_plan_json`, `applications`, and payout records.

## Consequences

- Vendors and unauthenticated users remain completely excluded from `Community`, `Circle Post`, `Circle Comment`, `Peer Match`, and `Learning Partner` data at both UI and database RLS layers.
- Peer matching runs deterministically over the safe projection in both `local-preview` and `supabase-live`, with optional Gemini-generated Burmese match explanations and icebreakers that gracefully fall back when offline.
- Declined `Learning Partner` requests block the sender from re-requesting unless the decliner initiates a new request, preventing unwanted repeat contact inside the Worker-only safe space.

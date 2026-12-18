# Advisor database coverage

## Scope and evidence

Reviewed migrations 0001–0018, the cookie-based server client, the Circle peer matcher and live LatTwel schema metadata. Read-only catalog queries checked table columns, RLS flags, authenticated SELECT privileges, the peer RPC signature and execution grant, selected defaults/nullability and the SELECT policies for profiles, progress, communities, memberships and partner requests. All 18 live public tables had RLS enabled. No production user rows were read or modified for these checks. No migrations required.

The server constructs one advisor per request with a session-bound Supabase client. It validates the session via auth.getUser(), filters the own profile by verified ID and worker role, and never accepts identity or arbitrary query expressions in arguments. A role grant alone does not establish row access. Each read still runs with the caller's JWT. No service role is required. Inputs and returned projections are validated in src/lib/ai/advisor-data.ts. Invalid payloads and database errors use generic errors. No SQL, token, person, or returned field values are logged here.

## Coverage matrix

Test numbers refer to the eight tests in scripts/test-advisor-data.mjs in order. “Excluded” means no advisor read. Other features may retain separate access.

| Table or function | Relevant fields and relationships | Capability and tool | Classification and authorization | Tests |
|---|---|---|---|---|
| Auth user → profiles | auth.uid = profiles.id, role, skill_goal, skills, craft_interests, daily_minutes, experienced, work_mode, is_work_ready, peer_matching_enabled | Request profile for all tools, work mode only for ranking | Private, owner only even if caller has assessor privileges | 1–5 |
| worker_module_progress | worker_id → profile, module_id → learning_modules, completed | Profile completed module IDs | Private, owner only, no images | 2, 5, 6 |
| craft_skills | slug, label, label_my, is_active | learning, identify active categories | Public catalog restricted here to authenticated workers | 2, 5 |
| craft_products | skill_slug → craft_skills, title, is_active | learning, product suggestions | Same catalog bounds, no claim of course availability | 2, 5 |
| learning_modules | id, skill → craft_skills, title, summary, order_index, duration_minutes, archived_at | learning, course order, roadmap | Active lessons only | 2, 4, 5 |
| opportunities | id, title, description, skill_required → craft_skills, daily_minutes_needed, deadline_date, status, quantity, pay_amount_mmk, work_mode, material_provider, delivery_method | opportunities, requirements and qualification comparison | Open and unexpired only, no vendor location or contact | 2, 4–6 |
| communities | id, slug, name_en, name_my, description_my, category, optional skill_slug → craft_skills | communities, social or skill recommendations | Worker-readable curated metadata | 2, 4, 6 |
| community_memberships | worker_id → profile, community_id → communities | communities, own joined flag and peer overlap | Worker-readable, explicitly restricted to self and current community IDs | 2 |
| worker_peer_directory() | profiles and joined slugs, id, name, skill_goal, skills, craft_interests, work_mode, daily_minutes, is_work_ready, peer_matching_enabled | peers, rank via scorePeerMatches | Existing worker-only RPC, both parties enabled, exclude self. Work mode, daily minutes and readiness stay inside ranker. No bio, address, contact, location or posts | 2, 3, 5 |
| learning_partner_requests | sender_id and recipient_id → profiles | peers, remove prior requests in both directions | Private parties only. Omit all prior relationships including declines, no intro_note | 3, 5, 7 |
| learning_checklists, learning_assessments, worker_craft_certificates() | worker + module, evidence and approvals | Excluded, progress suffices | Private assessment and certification flow only | Scope review |
| applications | worker_id + opportunity_id | hasApplied, server-only duplicate confirmation guard | Current worker plus one exact job, boolean only, no model exposure | 8 |
| payout_transactions | worker + opportunity, payment and submission records | Excluded, separate user confirmation/application flow | Private, no application or payment writes | Scope review |
| circle_posts, circle_post_likes, circle_comments, circle_comment_upvotes | community/post/comment IDs and authors | Excluded, use community metadata only | Worker-authored content | Scope review |
| circle_direct_messages | sender, recipient, message body | Excluded, navigation only | Private conversations, no auto-send | Scope review |
| household_items | worker_id, routine, notes and times | Excluded from advisor, separate planning feature | Private, use aggregate learning minutes only | Scope review |
| Storage, push subscriptions and job reviews where deployed | upload objects, endpoints and feedback | Excluded | Sensitive or irrelevant, no downloads | Scope review |

## Constraints

- The schema provides aggregate experience and completed modules, not numeric per-skill proficiency, preferred peer language, explicit prerequisites or a separate block list. A goal may be the default crochet value. It is not proof of ability. Peer discoverability defaults to true in migration 0016. The matcher excludes disabled users even though the RPC can return prior contacts.
- Application policy 0004 checks an open opportunity, worker role, work readiness, exact skill membership and sufficient daily minutes. Advisor reads also exclude past deadlines using Myanmar local dates. No employment guarantee or change in progress follows a conversation.
- A single data instance has a 12-second bound, shortened by upstream cancellation. Each PostgREST query has a three-second timeout. Progress errors or a full 100-row cap set progressUnavailable. Other reads remain available. Search methods accept zero-based pages 0–49. One page contains at most 24 skills, 60 products, 24 lessons, 16 opportunities (one for ID), 24 communities or 32 directory candidates. Peer topic filtering and scoring happen after fetching that bounded directory page. No matches on one page do not prove global absence.
- Tests ran against isolated synthetic records and a real Supabase JS client with mocked HTTP transport. They validate query scoping and output handling, not live user impersonation or actual policy execution. To verify deployment, use isolated worker, opted-out worker and vendor sessions. Confirm the second worker never appears, vendor and anonymous requests fail, and only the first worker's progress is returned.

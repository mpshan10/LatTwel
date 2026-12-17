# LatTwel — Hackathon Tech Stack & 4-Member Division Plan

## 1. Recommended Tech Stack (24-Hour Hackathon Optimized)

Keep everything in **one language (TypeScript)** and **one repository** to avoid DevOps and CORS overhead:

| Layer | Recommendation | Why for a 24h Hackathon |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router) + TypeScript** | Frontend + Backend API routes in one codebase; instant Vercel deploys. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Fast, clean, accessible components without custom CSS fights. |
| **Database, Auth & Storage** | **Supabase** (PostgreSQL + Auth + Storage) | Built-in auth, instant DB, and image storage for crochet assignments & work submissions. |
| **AI (LatTwel Intelligence)** | **Google Gemini API (`gemini-2.5-flash`)** | Fast, free-tier friendly, supports structured JSON output for daily schedules. |
| **Charts (LatTwel Impact)** | **Recharts** | Simple React charts for impact metrics & vendor reports. |
| **Hosting** | **Vercel** | Auto-deploy on `git push` so all 4 members test live. |

> **Alternative:** If your team is stronger in Python for AI, keep **Next.js** for the frontend and use **FastAPI** for the AI/matching endpoints. Otherwise, stick to Next.js API routes for speed.

---

## 2. 4-Member Division (Vertical Slices = Zero Merge Conflicts)

Each member owns distinct routes, UI pages, and API endpoints, sharing one Supabase schema agreed in Hour 1.

### Member 1 — Platform Lead, Auth & Vendor Portal (Demand Side)
- **Setup (Hours 0–2):** Initialize Next.js + Tailwind + shadcn/ui + Supabase client, create the DB tables, and seed demo data.
- **Features:**
  - Landing page explaining LatTwel + **one-click Demo Role Switcher** (*"Demo as Mother"* / *"Demo as Vendor"*).
  - Auth & Role routing (`woman` vs `vendor`).
  - **Vendor Dashboard:** Create production requests (e.g., *"30 Handmade Crochet Coasters — $8/unit"*), review applicants, approve submitted work, and trigger completion/payout status.
- **Owned Routes:** `/`, `/login`, `/vendor/*`, `/api/opportunities/*`

### Member 2 — LatTwel Intelligence (AI) & LatTwel Learn (Skill Path)
- **Features:**
  - **Woman Onboarding:** Form for household responsibilities, free time windows (e.g., *"1 hr morning, 30 min night"*), and skill level.
  - **LatTwel Intelligence:** Gemini API route that generates a personalized, structured daily schedule (time blocks + bite-sized tasks) with a "Regenerate" option.
  - **LatTwel Learn (Crochet Path):** 1 complete learning track (3–4 short modules with steps/video + checklist) + practical assignment photo upload. Completing it upgrades the user's profile to **"Work-Ready: Crochet"**.
- **Owned Routes:** `/onboarding`, `/learn/*`, `/api/ai/schedule`

### Member 3 — LatTwel Opportunities (Marketplace & Fulfillment)
- **Features:**
  - **Skill-Based Matching Feed:** Lists vendor requests with a match badge (*"Matched: Crochet — Ready to Apply"* vs *"Complete 1 more module to unlock"*).
  - **Application & Assignment Flow:** Apply to a request → view Active Assignments → upload finished work photo + notes.
  - **Status Tracking:** Visual pipeline (`Applied` → `Assigned` → `Submitted` → `Completed & Paid`) + personal earnings summary.
- **Owned Routes:** `/opportunities/*`, `/assignments/*`, `/api/applications/*`

### Member 4 — LatTwel Circle (Community), LatTwel Impact (Analytics) & Demo/Pitch
- **Features:**
  - **LatTwel Circle:** Safe community feed where women post questions, tips, or crochet progress photos, with category tags (`Tips`, `Wins`, `Support`) and likes/comments.
  - **LatTwel Impact Dashboard:** Live metrics combining seeded demo baseline + real hackathon DB updates (women trained, work-ready count, completed orders, total compensation distributed) + a **Vendor Social-Impact Report** view.
  - **Demo & Pitch Owner:** Craft the end-to-end demo script, label demo data clearly, polish UI copy/consistency, and build the pitch deck.
- **Owned Routes:** `/circle/*`, `/impact/*`, `/api/posts/*`

---

## 3. Minimal Shared Database Schema (6 Tables)

Lock these in Hour 1 so all 4 members can build in parallel:

1. `profiles` (`id`, `name`, `role` [`woman` | `vendor`], `skills[]`, `is_work_ready`, `availability_json`, `ai_schedule_json`)
2. `learning_modules` (`id`, `category`, `title`, `order_index`, `content`, `duration_mins`)
3. `user_progress` (`user_id`, `module_id`, `completed`, `submission_image_url`)
4. `opportunities` (`id`, `vendor_id`, `title`, `skill_required`, `pay_amount`, `quantity`, `deadline`, `status`)
5. `applications` (`id`, `opportunity_id`, `woman_id`, `status` [`applied` | `assigned` | `submitted` | `paid`], `submission_image_url`, `submission_notes`)
6. `community_posts` (`id`, `author_id`, `tag`, `content`, `image_url`, `likes_count`, `created_at`)

---

## 4. 24-Hour Execution Timeline

- **Hours 0–2:** Lock the 6 tables in Supabase, seed 1 sample Vendor + 1 Crochet learning path + 3 sample crochet requests, deploy skeleton to Vercel.
- **Hours 2–14:** All 4 members build their vertical slices in parallel.
- **Hours 14–18 (Integration):** Connect the **Golden Demo Path**:
  > *Vendor posts crochet order → Woman onboards → AI builds daily schedule → Finishes final crochet module → Unlocks & applies to order → Submits photo → Vendor approves → LatTwel Impact dashboard increments live.*
- **Hours 18–22:** UI polish, mobile responsiveness check, bug fixes, add demo quick-login buttons.
- **Hours 22–24:** Pitch deck + 2–3 full timed demo rehearsals.

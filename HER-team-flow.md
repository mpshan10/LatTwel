# LatTwel — Easy Workflow & Step-by-Step Guide for All 4 Members

This guide gives every team member a simple, zero-confusion flow from **Hour 0 to Demo Time**, showing what to build, what data to read/write, and how all 4 parts connect.

---

## 1. Big Picture: How the System Flows End-to-End

```mermaid
flowchart LR
    A["1. Vendor Posts Order<br/>(Member 1)"] --> B["2. Woman Onboards &<br/>Gets AI Schedule<br/>(Member 2)"]
    B --> C["3. Woman Completes<br/>Crochet Module<br/>(Member 2)"]
    C --> D["4. Skill Unlocked &<br/>Matches Order<br/>(Member 3)"]
    D --> E["5. Woman Applies &<br/>Submits Work Photo<br/>(Member 3)"]
    E --> F["6. Vendor Approves<br/>& Marks Paid<br/>(Member 1)"]
    F --> G["7. Community Share &<br/>Impact Dashboard Updates<br/>(Member 4)"]
```

---

## 2. Hour 0–2: Kickoff Together (All 4 Members)

Do this together before anyone starts coding:
1. **Member 1** creates the Next.js + Tailwind + shadcn/ui + Supabase repo and pushes `main`.
2. **Member 1** runs the 6-table Supabase schema (`profiles`, `learning_modules`, `user_progress`, `opportunities`, `applications`, `community_posts`) and inserts seed data.
3. **Everyone** clones the repo, creates their own branch, and copies `.env.local` (Supabase URL, Anon Key, Gemini API Key):
   - `member-1/vendor-auth`
   - `member-2/ai-learn`
   - `member-3/opportunities`
   - `member-4/circle-impact`

---

## 3. Easy Step-by-Step Flow for Each Member

### Member 1 — Foundation, Auth & Vendor Portal
**Goal:** Let a Vendor post crochet production requests and approve completed work.

1. **Build Landing Page (`/`)**
   - Hero section explaining **LatTwel** (*From Potential to Opportunity*).
   - Add two prominent demo buttons:
     - **"Try as Woman (Mother)"** → logs in as seeded Woman account → redirects to `/onboarding` or `/learn`.
     - **"Try as Vendor (Business)"** → logs in as seeded Vendor account → redirects to `/vendor`.
2. **Build Shared Navbar**
   - Woman links: `Learn` (`/learn`), `Opportunities` (`/opportunities`), `My Work` (`/assignments`), `Circle` (`/circle`), `Impact` (`/impact`).
   - Vendor links: `My Requests` (`/vendor`), `Impact Report` (`/impact`).
3. **Build Vendor Dashboard (`/vendor`)**
   - **Form:** Create Production Request (`title`, `skill_required = "crochet"`, `quantity`, `pay_amount`, `deadline`) → saves to `opportunities`.
   - **Applicants & Submissions List:** Reads from `applications` joined with `profiles`.
   - **Action Buttons:**
     - `Assign` → sets `applications.status = "assigned"`
     - `Approve & Pay` → sets `applications.status = "paid"`
4. **Done When:** A vendor can create a crochet order, see a woman's submitted photo, and click **Approve & Pay**.

---

### Member 2 — LatTwel Intelligence (AI) & LatTwel Learn
**Goal:** Generate an AI daily schedule and let a woman become "Work-Ready" in Crochet.

1. **Build Woman Onboarding (`/onboarding`)**
   - Simple 3-question form:
     - Daily household busy hours (e.g., *Morning school run, evening dinner*)
     - Free time available per day (e.g., *45 mins*)
     - Skill goal (default: *Crochet*)
   - Saves to `profiles.availability_json` and triggers the AI schedule API.
2. **Build AI Schedule API (`/api/ai/schedule`)**
   - Sends the woman's free time + skill goal to **Gemini (`gemini-2.5-flash`)**.
   - Returns clean JSON: `[{ time: "10:00 AM", task: "Watch Chain Stitch video", duration: "15m" }, ...]`.
   - Saves to `profiles.ai_schedule_json` and displays it as a neat daily checklist card on `/learn`.
3. **Build LatTwel Learn — Crochet Path (`/learn`)**
   - Show 3 short modules from `learning_modules` (e.g., *1. Basic Chain Stitch*, *2. Single Crochet*, *3. Coaster Practice*).
   - Each module has a **"Mark Complete"** button → updates `user_progress`.
   - Final module has a **Photo Upload** (Supabase Storage) for the practice assignment.
   - When the final module is submitted, update `profiles.is_work_ready = true` and add `"crochet"` to `profiles.skills`.
4. **Done When:** A woman gets a custom AI schedule, completes the final crochet module, and her profile flips to **"Work-Ready: Crochet"**.

---

### Member 3 — LatTwel Opportunities (Marketplace & Work Fulfillment)
**Goal:** Match work-ready women to vendor orders and track work from Apply → Paid.

1. **Build Opportunity Feed (`/opportunities`)**
   - Fetches open requests from `opportunities`.
   - Checks the logged-in woman's `profiles.is_work_ready` and `profiles.skills`:
     - **If Work-Ready:** Show green badge **"Matched: Crochet"** + active **"Apply Now"** button.
     - **If Not Ready Yet:** Show amber badge **"Complete Crochet Path to Unlock"** + link to `/learn`.
   - Clicking **Apply Now** inserts a row into `applications` with `status = "applied"`.
2. **Build My Assignments (`/assignments`)**
   - Lists the woman's rows from `applications`.
   - Show a clean 4-step status bar: `Applied` → `Assigned` → `Submitted` → `Paid`.
   - When `status === "assigned"`, show a **Submit Completed Work** box:
     - Upload photo of finished crochet item (Supabase Storage) + short note.
     - Updates `applications.submission_image_url`, `submission_notes`, and sets `status = "submitted"`.
3. **Show Earnings Card**
   - Sum of `opportunities.pay_amount` where `applications.status === "paid"`.
4. **Done When:** A woman sees a matched order, applies, submits her finished work photo, and sees her status update to **Paid** once Member 1 approves it.

---

### Member 4 — LatTwel Circle (Community), LatTwel Impact (Dashboard) & Demo Prep
**Goal:** Build community connection, live social-impact numbers, and run the final pitch/demo.

1. **Build LatTwel Circle (`/circle`)**
   - Simple community feed reading from `community_posts`.
   - **New Post Box:** Text + optional photo upload + tag selector (`Tips`, `Wins`, `Support`).
   - **Post Cards:** Author name, tag pill, content/photo, and a working **Like** button (`likes_count + 1`).
2. **Build LatTwel Impact Dashboard (`/impact`)**
   - Add a clear badge at the top: **"Demo Baseline + Live Platform Activity"**.
   - Query live counts from Supabase and add them to a realistic seeded baseline:
     - **Women Work-Ready** (`count(profiles where is_work_ready = true)`)
     - **Completed Assignments** (`count(applications where status = 'paid')`)
     - **Total Compensation Paid** (`sum(pay_amount of paid applications)`)
   - Render 1–2 clean **Recharts** graphs (e.g., *Monthly Compensation Distributed* & *Skills Completed*).
   - Add a **"Vendor Impact Summary"** card showing how many women a vendor supported.
3. **Own the Demo & Pitch**
   - Prepare 5–6 concise pitch slides (Problem → Demand-Driven Solution → Live Demo → Business Model → Impact).
   - Coordinate the 3-minute live demo script with the team.
4. **Done When:** A user can post in LatTwel Circle, and approving a job in `/vendor` immediately increments the numbers on `/impact`.

---

## 4. Simple Rules to Avoid Bugs & Merge Conflicts

1. **Never edit another member's route folder** without messaging them first.
2. **Keep shared components minimal:** Only `Navbar`, `Button/Card` (shadcn/ui), and `lib/supabase.ts` are shared.
3. **Merge to `main` every 4 hours** (Hour 6, Hour 10, Hour 14, Hour 18) so integration surprises never pile up.
4. **If an API or feature gets stuck > 30 mins**, mock it cleanly with realistic fallback JSON so the demo flow never breaks.

---

## 5. The 3-Minute Live Demo Script (All 4 Parts Together)

1. **[0:00–0:30] Member 1 (Vendor):** Click **"Demo as Vendor"** → Create a new order: *"20 Handmade Crochet Coasters ($160)"*.
2. **[0:30–1:15] Member 2 (Woman + AI + Learn):** Switch to **"Demo as Woman"** → Show personalized **LatTwel Intelligence** daily schedule → Upload final crochet practice photo → Profile becomes **Work-Ready**.
3. **[1:15–2:00] Member 3 (Opportunities):** Go to `/opportunities` → New coaster order shows **"Matched: Crochet"** → Click **Apply** → Submit finished crochet photo.
4. **[2:00–2:30] Member 1 (Approval):** Switch to Vendor → View submitted photo → Click **Approve & Pay**.
5. **[2:30–3:00] Member 4 (Circle & Impact):** Show the woman sharing her first win on **LatTwel Circle** → Open **LatTwel Impact** to show **Completed Assignments** and **Total Earnings** updated live.

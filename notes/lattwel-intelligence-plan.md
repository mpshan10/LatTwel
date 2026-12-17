# LatTwel Intelligence — Orchestrator Review & Architecture Notes

Compiled from the three-specialist Subagent Orchestrator review (UX/Microcopy, Architecture/Technical Judge, Security/Exploratory QA) and settled in [ADR-0003](../docs/adr/0003-unified-lattwel-intelligence-architecture.md).

## 1. UX & Microcopy (Don Norman / Torrey Podmajersky)
- **Worker-only floating FAB & 3-zone drawer:** Render only when `currentUser?.role === 'worker'`. Keep header (Private Safety Mode + immediate 1-tap Clear Chat), body (max 3 starter chips, pinned safety cards, collapsed Action Receipt with 8s Undo toast), and voice-first composer (56px Burmese Mic CTA `#5b34b4`, slim Auto-Speak + Live Call utility strip above input) cleanly separated.
- **Four inline proactive touchpoints:** Standardized on `rounded-[32px]` cards with `font-black` headings and max 1 insight + 1 CTA handing off to the drawer:
  1. Daily Briefing (`/learn`)
  2. Readiness Bridge & Pre-Apply Safety Check (`/opportunities`, `/opportunities/[id]`)
  3. Pacing & Safety Nudge (`/assignments`)
  4. In-Chat Cross-Module Chaining with collapsed Action Receipt & atomic Undo.

## 2. Frontend Architecture & Anti-Bloat (Addy Osmani / Dan Abramov / Linus Torvalds / John Carmack)
- **Zero new npm dependencies:** Native `fetch`, `zod`, `WebSocket`, `MediaRecorder`, `AudioWorkletProcessor`, and `AudioContext`.
- **Clean boundaries:** Keep chat, audio, and RAG out of `her-store.tsx`; memoize `her-store.tsx` `value` and add only `householdItems` + `commitPersonalSnapshot()`.
- **Full-snapshot Undo:** Store `prev: PersonalSnapshot` before auto-applying personal mutations; Undo restores `prev` symmetrically in both `local-preview` and `supabase-live`.
- **Burmese-aware RAG:** Combine substring keyword matching, Burmese character 2/3-grams, and English token scoring (never `.split(' ')` alone on Burmese).

## 3. Security & Exploratory QA (Troy Hunt / James Bach)
- **Migration `0005`:** Maintain `0002` column-level `profiles` security (grant only `location, work_mode` on `insert`/`update`, never table-wide grants). Enforce Worker-only RLS on `household_items`.
- **API & Prompt-Injection Containment:** Streaming 5 MB cap + magic-byte validation on audio uploads; allowlist personal mutations only; keep `evaluateOpportunityMatch` (`Work-Ready` gate) and `applications` RLS untouched; run Crisis and Scam detectors deterministically outside the LLM.
- **Shared-device privacy:** Private Safety Mode keeps zero turns or audio in `sessionStorage`/`localStorage`/`IndexedDB`/Supabase and revokes object URLs immediately after playback.
- **QA Matrix (`scripts/test-intelligence.mjs`):** Bilingual RAG citations, Crisis trigger, OTP/deposit scam trigger, out-of-corpus refusal, Household → Daily Plan free-slot scheduling, Opportunity fit & Readiness Bridge, and deterministic fallback parity.

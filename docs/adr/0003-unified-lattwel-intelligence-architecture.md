---
status: accepted
---

# Unified LatTwel Intelligence Architecture with Hybrid Voice and Grounded RAG

We are evolving `LatTwel Intelligence` from a standalone `Daily Plan` generator (ADR-0002) into a single, Worker-only personal assistant orchestrating four tightly coupled capabilities—**Household Routine** coordination, **Adaptive Learning Scheduling**, **Verified Guidance** (rights, safety, anti-scam, and financial RAG), and **AI Opportunity Matching / Readiness Bridges**—through one persistent global drawer plus inline proactive cards across `/learn`, `/opportunities`, and `/assignments`.

## Considered Options

- **Four separate AI pages/chatbots vs. one unified stateful orchestrator (chosen):** Separate chatbots break cross-feature continuity (e.g., rescheduling a `Daily Plan` when a household emergency occurs). A single `/api/ai/assistant` orchestrator reads live Worker context and chains mutations across household, learning, rights, and opportunity state in one turn.
- **Supabase `pgvector` embeddings vs. curated repo-bundled hybrid RAG pack (chosen):** `pgvector` would fail in zero-credential `local-preview` mode and require external ingestion pipelines. A vetted, bilingual (Burmese + English) knowledge pack in `src/lib/data/` with deterministic keyword/BM25 + metadata retrieval works identically in both `local-preview` and `supabase-live`, guarantees verifiable inline citations, and pairs with deterministic priority Crisis/Helpline and Digital Scam Alert cards.
- **Browser Web Speech API only vs. Gemini Live API only vs. Turn-based Gemini Speech-to-Speech core + Live Voice Call mode (chosen):** Turn-based Speech-to-Speech (audio-in to `/api/ai/assistant` → structured JSON with RAG citations and state mutations → Gemini TTS Burmese audio-out via `/api/ai/speech`, falling back to Web Speech API in `local-preview`) guarantees full state-mutation and citation fidelity on every spoken turn, while an optional Live Voice Call mode backed by backend-minted ephemeral tokens (`/api/ai/live-token`) enables real-time bidirectional voice calls when `GEMINI_API_KEY` is configured.
- **Advice-only vs. silent auto-apply vs. tiered autonomy with Undo (chosen):** Low-risk personal mutations (`Household Routine`, `Daily Plan` reschedules, `location`/`work_mode` preferences) auto-apply immediately with a one-tap **Undo**, while high-risk marketplace actions (`Application` submissions) always render explicit confirmation cards.

## Consequences

- `Household Routine` items and optional `location` / `work_mode` preferences persist in both Supabase (migration `0005` with strict Worker-only RLS) and `local-preview` session storage, while assistant conversation history remains session-scoped with one-tap **Clear Chat** and **Private Safety Mode** to protect Workers on shared household devices.
- The strict `Work-Ready` gate in `matching.ts` remains enforced for applying to Opportunities; AI matching layers workload compatibility, location/work-mode fit, and `Readiness Bridge` scheduling on top rather than bypassing Vendor trust requirements.
- Out-of-corpus legal questions explicitly decline to invent citations and display the closest verified guidance plus a non-legal-advice notice.

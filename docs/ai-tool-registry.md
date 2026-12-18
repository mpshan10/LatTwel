# Intelligence read tools

## Boundary

The cookie-backed server client checks the user and worker role. createAdvisorData checks again and closes over the authenticated ID. Local Preview is a separate adapter chosen solely by server configuration. It cannot query Supabase. Client history, page IDs and Gemini arguments are hints, never authorization. There is no table name, identity, SQL, arbitrary filter, storage, join, contact or write parameter available to the model.

| Operation | Validated input and result | Purpose | Limit |
| --- | --- | --- | --- |
| createAdvisorData (required server step) | No model args. Worker goal, interests, known skills, experience, work readiness, daily minutes, consent and own completed IDs | Personalization and prerequisite evidence | 1 profile and 100 progress rows, partial flag |
| learning | Optional skill. Active slug and labels, products and ordered unarchived modules with titles, summaries, durations | Distinguish handmade product options from real lessons, identify gaps | 24 skills, 60 products, 24 lessons |
| opportunities | Optional skill. Only server may bind the selected ID. Open unexpired job terms, dates, minutes, material and delivery requirements, pay | Work discovery and eligibility comparison | 16 listings or 1 exact job |
| communities | No model parameters required. Accessible slug, names, description, type, topic and own joined flag | Support, shared experience and craft discovery | 24 groups and matching memberships |
| peers | Optional skill. Directory RPC, matching enabled on both sides, self and prior requests excluded. Projected ID, name, interests, skills and shared group signals for local ranking only | Find a relevant partner on explicit request | 32 candidates before filtering, 32 prior requests per direction |
| hasApplied (server guard) | One selected job ID. Returns only a boolean | Suppress duplicate confirmation proposals | 1 own application |

The adapter supports zero-based pages 0–49 for list reads. Interactive advice uses the first bounded window. It cannot certify a database-wide absence. Profile and progress are internal context, not callable identity lookups. The existing matcher handles compatibility. A profile has no validated language preference or numerical proficiency score. Neither is inferred.

## Execution and failure policy

Gemini generateContent receives function declarations for permitted domains only. The server validates each returned functionCall with Zod, rejects unknown names, foreign IDs, mismatched skills and extra arguments, and deduplicates by domain. Mandatory evidence is added deterministically. A selected job is fetched first, then the skill on that row drives module lookup. Independent reads run together. The model cannot omit eligibility checks. At most three distinct declared reads run per turn. Request-scoped internal guards are separate. Known single-domain intents and exact jobs skip the planning call.

The server synthesizes cards and compares their identifiers and destinations to the results. No model-generated ID, URL or record is rendered. The optional tutor receives a short user question history and scalar learning signals, never raw rows. No generated text can grant mastery or send a message. Voice transcription, attached-photo review, rights guidance and household actions have their own existing flows.

The advisor limits concurrency to eight and admits 30 turns per session key per minute in process. The advisor deadline is 14 seconds. Reads have an additional four-second orchestration budget, and Gemini planning and tutoring have 3.5 and 5.5 second limits with no retry. These bounds do not cover the legacy upload or transcription phase. Failures log only a fixed code or tool name. A failed authorization check cannot fall back to preview. An unavailable model uses the same evidence with local rules. Failed reads produce a localized warning, never seeded replacements.

See ai-database-coverage.md for the table matrix and ai-testing-report.md for validation.

---
status: accepted
---

# Persisted Gemini Daily Plan with Deterministic Fallback

LatTwel Intelligence generates each Worker's structured `Daily Plan` via Google Gemini (`gemini-2.5-flash`) around household busy hours and available daily minutes, persists the latest plan in Supabase, and falls back to a deterministic rule-based scheduler if the AI call fails or times out.

## Considered Options

- Pure rule-based scheduler (zero external API dependency, weaker AI narrative).
- Live Gemini generation on every page load without persistence (higher latency, quota risk).
- Persisted Gemini generation on onboarding/regeneration with deterministic fallback (chosen).

## Consequences

- The live demo cannot break if Gemini rate-limits or loses connectivity; the route seamlessly returns an identically shaped JSON schedule.
- Regenerating a `Daily Plan` evaluates only remaining incomplete `Learning Modules` and overwrites the saved plan on the Worker's profile.

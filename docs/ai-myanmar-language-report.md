# LatTwel AI Myanmar Language Report

## Identified root cause

The application already sent a selected language from the assistant UI, but language handling was split across modules. The fallback orchestrator detected the latest message language, the advisor had separate override regular expressions, and the legacy Gemini route accepted the model's returned `language` field. This allowed English to reappear after tool or database content was added, and it could make English input change the response mode outside the selected application language.

## Previous architecture

- The frontend stored `lattwel_language` and sent `language` with text, audio, photo, and live-context requests.
- `planTurn` applied local regex overrides.
- `runDeterministicAssistant` used latest-text script detection when no language was supplied.
- Gemini assistant prompts described a selected language but did not consistently enforce or normalize the returned language.
- Tool results and deterministic advisor responses were localized separately.

## Improved architecture

Centralized precedence is implemented in `src/lib/ai/language.ts`:

1. Explicit request in the current text.
2. Selected application language.
3. Saved browser language.
4. Existing Myanmar default.

The assistant route, advisor planner, deterministic fallback, and tutor prompt now reuse the centralized resolver or prompt instruction. The legacy Gemini response normalizes its language field to the resolved selected language and rejects clearly incompatible Burmese-mode prose before rendering it.

## Files modified

- `src/lib/ai/language.ts`
- `src/lib/ai/advisor.ts`
- `src/lib/ai/advisor-model.ts`
- `src/lib/ai/fallback-orchestrator.ts`
- `src/app/api/ai/assistant/route.ts`
- `scripts/test-myanmar-language.mjs`
- `package.json`
- `docs/ai-implementation-plan.md`

## Language behavior

Myanmar mode stays Myanmar-first for English, mixed, and Burmese input unless the user explicitly requests English. English mode remains English-first unless the user explicitly requests Burmese. Database identifiers, titles, URLs, and user-generated content are not rewritten.

## Before-and-after examples

Before: a Burmese selected session could receive English reply text after English tool records or model output.

After: Myanmar mode adds explicit prompt instructions and normalizes the response mode, while preserving terms such as HTML, CSS, JavaScript, AI, Digital Marketing, and UI/UX.

## Validation status

Automated:
- Central Myanmar language suite: 5/5 passing.
- Advisor routing suite: 16/16 passing.
- Central language precedence tests.
- Advisor Myanmar/English routing tests.
- Deterministic fallback switching tests.
- Mixed-language and ground-response checks.
- Existing advisor, intelligence, Circle, craft, UI, typecheck, and build suites.
- `npm run lint`: passing.
- `npm run test`: passing.
- `npm run build`: passing.
- Gemini credential check: not configured in the current environment.

Not performed:
- Live Gemini Burmese response verification if credentials/API availability are not valid in the environment.
- Browser-based manual visual and voice testing.

Mocked/unit tests do not prove live Burmese fluency. Remaining verification requires an authenticated browser session and real Gemini requests.

## Final Git status

Changes remain uncommitted on `debug/original-main`. Existing staged and unstaged implementation work was preserved. No commit or push was performed.

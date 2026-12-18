# Advisor implementation plan

1. Establish a baseline with the existing Circle, Intelligence and craft suites. Reproduce gaps with new tests for routing, consent, data projection and the five answer families. Use isolated fixtures, never production user writes.
2. Data engineer owns the authenticated read adapter and coverage matrix. Use narrow worker-scoped projections, server-side validation and bounded reads. Never return a directory to Gemini.
3. Advice engineer owns localized scoring, gap calculations, interactive lessons and evidence-derived cards. Verify both languages, missing resources and next actions.
4. Orchestrator owns Gemini function declarations, server guards, deterministic dependencies, history limits and failure isolation. The matching branch must not execute household mutations. Keep existing rights, safety, alarms, photo and submission flows.
5. UI engineer owns the existing assistant surfaces, selected opportunity context and consent recheck before user-initiated chat. Integrate only after the contracts agree.
6. Retest route, UI and security boundaries independently. Record pass, fail and blocked evidence for each scenario in ai-testing-report.md. Release criteria include no fabricated cards or unsupported eligibility claims, opt-in peers only, bounded failure behavior, TypeScript and production build.

## Phase 0 recovery status
- [x] Inspected status, branch, staged/unstaged diffs, recent commits, and merge state.
- [x] No merge operation remains in progress.
- [x] Checked repository and source paths for conflict markers; resolved the opportunity-detail marker while preserving localized and feature-branch versions.

## Validation status
- [x] Intelligence suite: 13/13 passing.
- [x] Advisor data suite: 8/8 passing.
- [x] Advisor model suite: 3/3 passing.
- [x] Advisor routing suite: 16/16 passing.
- [x] Advisor response suite: 5/5 passing.
- [x] Advisor UI suite: 5/5 passing.
- [x] Circle suite: 8/8 passing.
- [x] Craft assessment suite: 19/19 passing.
- [x] TypeScript: passing.
- [x] Production build: passing; build reports only Turbopack dynamic-filesystem tracing warnings in the knowledge retriever.
- [x] Central Myanmar language suite: 5/5 passing.
- [ ] Live Gemini Burmese response verification: blocked because GEMINI_API_KEY is not configured.
- [ ] Browser visual/voice verification: blocked by unavailable real AI credentials; fallback UI can still be browser-tested.

## Merge resolution status
- [x] Resolved `src/app/assistant/page.tsx`.
- [x] Resolved `src/app/circle/[slug]/page.tsx`.
- [x] Resolved `src/app/circle/page.tsx`.
- [x] Resolved `src/components/circle/CircleShell.tsx`.
- [x] Resolved `src/components/circle/DirectChatWorkspace.tsx`.
- [x] Resolved `src/components/circle/PeerMatchingPanel.tsx`.
- [x] Resolved `src/components/circle/PostCard.tsx`.
- [x] Preserved the centralized AI Myanmar language resolver and localized advisor/assistant behavior.
- [x] Preserved the incoming floating peer matcher, compact peer rail, and main-branch Circle UI structure.
- [x] Preserved localized community labels, direct-message text, post labels, and language-aware date/skill rendering.
- [x] No unresolved conflict markers or unmerged index stages remain.
- [x] `git diff --check`, typecheck, lint, test suite, production build, and HTTP route smoke checks passed.

## Completed in this takeover
- [x] Resolved the remaining opportunity-detail merge marker.
- [x] Removed duplicate `categoryFor` and `productLabel` imports.
- [x] Fixed selected-opportunity roadmap routing.
- [x] Fixed social/community routing for balancing family and household responsibilities.
- [x] Fixed qualification intent so it requires explicit opportunity context instead of borrowing arbitrary job data.
- [x] Added the caregiving-balance community fallback for family-support questions.

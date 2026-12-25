# Production release candidate — 2026-12-25 Availability UI fixes

## Candidate identity

- **Release branch:** `release/2026-12-25-availability-ui`
- **Production base:** `main` at `aafbced8c4e614407514bb78d6002f13ef5ccc49`
- **Source integration:** `develop` at `267cb2e1acc337996683be4067528fbe9833b748`
- **Feature source:** PR [#351 — Restore bulk preview and paginate recurring restrictions](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/351), squash-merged into `develop`.
- **Feature PR head:** `53ccc0e726fc7953ee1f177571d484e3edc80a2f`
- **Preview deployment:** `dpl_FA1ENypT5ytXU5VgULVFdXuAgBvX`, READY at https://gms-sound-scheduling-system-ez2mfllhy-mike-s6.vercel.app, branch `develop`, exact merge commit above.
- **Owner QA:** the owner confirmed the Preview changes are all good on 2026-12-25.
- **Scope:** selectively port only the reviewed PR #351 UI behavior and focused regression coverage to the Production `main` baseline. This is not a wholesale merge of `develop`.

## Selective application manifest

The candidate preserves the current `main` tree except for the following five existing paths and this new manifest:

| Path | Reason |
|---|---|
| `src/features/availability/components/AvailabilityWorkspace.tsx` | Render all generated bulk availability records as visible rows; add independent 10-item recurring restrictions pagination and filter resets. |
| `src/features/availability/components/AvailabilityWorkspace.css` | Restore visible preview row styling, add bounded scrolling for large previews, and remove obsolete collapsed-group styles. |
| `src/features/availability/services/availabilityOverviewGroups.ts` | Remove the preview-only grouping helper no longer used by visible preview rows; retain date-specific overview grouping. |
| `tests/availability/availabilityArchitecture_test.ts` | Add regression assertions for visible preview rows and recurring pagination; update the existing overview assertion. |
| `tests/availability/availabilityOverviewGroups_test.ts` | Remove tests for the obsolete collapsed preview grouping helper while preserving overview-group tests. |
| `docs/release/PRODUCTION_RELEASE_CANDIDATE_2026-12-25_AVAILABILITY_UI.md` | Release evidence and explicit scope boundary. |

All other `main` paths remain byte-for-byte unchanged, including Production-only migration files, prior release manifests, Production-specific tests and runbooks. No develop-only governance folder or unrelated source/test changes are included.

## Feature behavior carried by this candidate

- Bulk availability preview lists each generated servant/date/status row immediately; it no longer hides rows inside collapsed per-servant disclosure groups.
- The preview is vertically scrollable and bounded in height for larger batches.
- Existing preview count, conflict warning, disabled-save-on-conflict behavior and explicit confirm/save action are preserved.
- Recurring restrictions use the existing shared pagination component and date-specific-record pagination styling, with 10 restrictions per page.
- Recurring pagination is independent from date-specific record pagination, resets when overview filters change, and clamps when the filtered result count shrinks.
- Existing recurring restriction content, filtering semantics and delete actions are preserved.

## Preview branch policy — owner-approved 2026-12-25

- `develop` is the single standing Preview branch and points to the Staging-only environment. Manual Preview deployments remain intentional; do not enable automatic Git deployments or create duplicate Preview deployments.
- Temporary `release/*` branches are release snapshots for review/CI, not standing Preview branches. Do not add branch-scoped Preview secrets or copy the four Staging variables to temporary release branches.
- For this candidate, the already-verified `develop` Preview is the functional QA environment. It is built from the exact merged feature-integration commit and has been checked by the owner. The candidate is a selective port onto the Production `main` baseline, so Preview QA is evidence for the feature behavior, while the exact candidate PR CI verifies the main-based snapshot.
- Verified shared Preview: `https://gms-sound-scheduling-system-ez2mfllhy-mike-s6.vercel.app` — deployment `dpl_FA1ENypT5ytXU5VgULVFdXuAgBvX`, READY, branch `develop`, commit `267cb2e1acc337996683be4067528fbe9833b748`.
- The four Staging-only Preview variables are present and branch-scoped to `develop`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, and `VITE_GMS_AI_WORKER_URL`. No settings or secrets were copied or changed for this release.

## Database and environment impact

- **Migrations:** none.
- **Database objects, RPCs, RLS, grants, triggers, cron jobs, Edge Functions and schedule data:** unchanged.
- **Environment variables / secrets / Vercel project settings:** unchanged.
- This is an application-only UI and test release. No Production database migration is proposed or required.
- The candidate is based on the existing Production `main` tree, so all main-only Production migration history and release artifacts are retained.

## Validation gates

1. PR #351 exact head `53ccc0e726fc7953ee1f177571d484e3edc80a2f` passed all five required feature workflows: Production branch validation, Monthly Smart Scheduler validation, Modularity visual guardrails, Staging QA validation, and Phase 1 validation with the full test set. The visual smoke matrix completed 96 layout checks across 8 viewport sizes and light/dark themes with no failures.
2. The owner visually checked the merged `develop` Preview and confirmed the requested changes are good.
3. Candidate CI must pass on this exact main-based PR head; source-branch results do not substitute for candidate CI.
4. The approved standing Preview environment is the `develop` branch only. The existing Preview deployment `dpl_FA1ENypT5ytXU5VgULVFdXuAgBvX` is READY for exact feature-integration commit `267cb2e1acc337996683be4067528fbe9833b748`; it uses four branch-scoped Staging-only Preview settings. On 2026-12-25, the owner confirmed the Preview behavior is all good.
5. The owner approved reusing `develop` as the single Preview/QA branch for this release. Do not create a second Preview deployment for the temporary `release/*` branch, and do not duplicate the four Staging environment variables there. Candidate-specific Preview deployment is intentionally not required for this UI-only selective port. The main-based candidate's exact-head CI validates the adapted main snapshot; the develop Preview provides the authenticated functional QA evidence for the PR #351 feature behavior.
6. Obtain explicit owner approval to merge this exact candidate into `main`.
7. Production deployment requires a further separate explicit approval for exactly one intentional deployment tied to the approved resulting `main` commit.

## Recovery

- No database rollback is required because this release changes no database objects or data.
- If the UI change causes a regression after a future approved Production deployment, stop further releases and use the previous verified Production application commit/deployment as the recovery reference. Any redeploy or rollback remains separately approval-gated.
- The currently recorded Production baseline is `main` commit `aafbced8c4e614407514bb78d6002f13ef5ccc49`, deployment `dpl_HURytgSPkhba5ZKCfr8rHU2Dp83D` (READY).

## Safety boundary

This manifest documents a candidate only. It does not authorize Preview deployment of this release branch, merge to `main`, Production configuration or database changes, or Production deployment. Each remains a separate approval gate.

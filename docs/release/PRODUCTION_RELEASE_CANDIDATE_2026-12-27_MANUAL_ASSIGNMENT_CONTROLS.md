# Production Release Candidate — Manual Assignment Controls

**Status:** Draft candidate. Prepared from the current Production `main` baseline; not approved for merge or Production deployment.

## Release identity

- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`
- Production baseline (`main`): `ff33787ac5b02b74f18eb9399563f13cfcbab538`
- Tested integration source (`develop`): `64fb90a9e31e2ae1eac006e2ef048991947c3650`
- Feature PR: [#357 — Improve manual assignment save and servant search](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/357)
- Feature merge commit: `64fb90a9e31e2ae1eac006e2ef048991947c3650`
- Preview deployment: `dpl_ES2qVZQNwSJXsU3rLNMaD7ubVqFs` (READY)
- Preview URL: https://gms-sound-scheduling-system-1w5rycw9v-mike-s6.vercel.app
- Release branch: `release/2026-12-27-manual-assignment-controls`

## Selective release manifest

Only the approved manual-assignment feature changes are included. Each path has been compared against the current `main` baseline.

| Path | Disposition | Reason |
|---|---|---|
| `src/features/schedule/components/ScheduleManagementPanels.tsx` | Port tested source file | Exact baseline blob on `main` and tested `develop` parent matched; file change is limited to the approved manual row-save and servant-search behavior. |
| `src/features/schedule/services/manualAssignmentFilters.ts` | Add | New pure helper for case-insensitive servant search across current FOH, Monitor and Assistant assignments and for classifying the assignment-only override warning. |
| `src/features/schedule/components/ScheduleWorkspace.css` | Selective patch | `main` retains its monolithic stylesheet. Only search field/toolbar styles, responsive layout and dark-theme input treatment are added; the Production stylesheet is not replaced with the split `develop` version. |
| `tests/schedule/scheduleArchitecture_test.ts` | Selective patch | Preserve the Production-specific test file and additional assertions. Update only the affected pagination architecture assertion and add targeted search/direct-save regression tests. |
| `docs/release/PRODUCTION_RELEASE_CANDIDATE_2026-12-27_MANUAL_ASSIGNMENT_CONTROLS.md` | Add | This release manifest and audit record. |

No other `develop`-only paths are imported. The main-only Production migration history, Production-specific workflow/tests, environment settings, and existing release documentation remain untouched.

## Behavior included

1. A service-eligibility override warning by itself no longer diverts the row-level Save action into the bulk-review acknowledgement flow.
2. Any additional warning (including workload or Prefer Not) still requires the existing acknowledgement.
3. Existing hard blockers remain blocking: qualification, unavailable date, duplicate role in a service, cross-church same-day assignment, overlapping same-church service, and saved serving-preference restrictions.
4. Add partial, case-insensitive search across saved/staged FOH, Monitor, and Assistant assignment values. The entire upcoming list is filtered before the existing 60-row pagination. Search does not clear selected services or mutate assignments.
5. Row Save remains assignment-only and does not publish the schedule or change saved servant eligibility.

## Database and environment impact

- Application/UI/tests only.
- No SQL migrations, schema, table, index, function/RPC signature, grant, RLS policy, trigger, cron, Edge Function, data, or migration-ledger change.
- No environment variable, secret, Vercel project setting, Cloudflare, or auto-deployment setting change.
- Existing `admin_bulk_assignments_grouped` save path and server-side checks remain unchanged.

## Verification and QA

- PR #357 exact develop head `64fb90a9e31e2ae1eac006e2ef048991947c3650` passed all five required PR workflows: Phase 1 full validation, Staging QA, Production branch validation, Monthly Smart Scheduler validation, and Modularity visual guardrails.
- Post-merge checks passed on the exact `develop` merge commit: Phase 1 full validation (Deno/frontend/rollback-only Staging SQL), Staging QA, Production branch validation, and protected Preview OIDC smoke test.
- Preview build is READY; homepage, manifest, main assets, Schedule workspace assets, and the lazy-loaded `ScheduleManagementPanels` bundle returned HTTP 200. The deployed JavaScript contains the servant search label and assignment-only override warning; the CSS bundle contains search and mobile styles.
- Authenticated interactive QA: **owner-confirmed pass on 2026-12-27 (Asia/Jakarta)** for all six Preview checks: direct row Save when service eligibility is the only warning; acknowledgement for additional warnings; hard blockers remain enforced; David Lifen search across all three roles; results beyond the first 60 services; and usable mobile layout. This is owner-reported human QA, not independently reproduced by the agent.
- Candidate-specific GitHub checks must pass on the exact candidate head before merge review.

## Recovery and rollout

- This candidate includes no database changes; no migration rollback is required.
- Previous Production deployment to preserve as the rollback reference: `dpl_7KAgd7i7qqj2CckJPjcoQw8998D2` (READY at preparation time).
- Preview only: no Production deployment has been created for this candidate.
- Git deployments remain disabled in `vercel.json`; do not change that setting. A Production deploy must be a separate intentional action after approval.
- Any fix to the candidate must be committed on this release branch, manifest updated, and required checks rerun on the new exact head.

## Approval boundary

This Draft PR is a review candidate only. It does not authorize:
- merging into `main`;
- applying any Production database change;
- creating/promoting a Production deployment;
- modifying Vercel/Cloudflare configuration or secrets.

Those actions require separate explicit approval for the exact release.

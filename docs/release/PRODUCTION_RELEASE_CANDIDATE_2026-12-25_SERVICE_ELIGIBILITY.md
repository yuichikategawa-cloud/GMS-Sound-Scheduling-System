# Production release candidate — 2026-12-25 service-specific servant role eligibility

## Candidate identity

- **Release branch:** `release/2026-12-25`
- **Production base:** `main` at `6c03f60d7d6116b46e69568fde0db9bc08623270`
- **Source integration SHA:** `develop` at `0d83a7b89360b91cf385c1897661ba173bca7a18`
- **Feature source:** PR [#347 — Add service-specific servant role eligibility](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/347), merged from `8113bf67fb54f77bac1badc3d1f19a850c601696`
- **Scope:** Import the reviewed #347 application, database and regression-test changes into the current Production `main` baseline. This is a selective release snapshot, not a merge of `develop`.
- **Candidate status:** Preparation only. No merge to `main`, Production migration, Production deployment, or Preview deployment of this release branch is authorized by this document.

## Selective application manifest

The candidate preserves the exact current `main` tree except for the following 29 scoped paths:

| Path | Reason |
|---|---|
| `.github/workflows/monthly-smart-scheduler-validation.yml` | #347 application, migration, regression test, or targeted CI coverage |
| `.github/workflows/phase-1-push-security-validation.yml` | #347 application, migration, regression test, or targeted CI coverage |
| `src/App.tsx` | #347 application, migration, regression test, or targeted CI coverage |
| `src/app/services/dashboardData.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/app/services/dashboardRefresh.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/app/state/dashboardState.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/components/MonthlySchedulerPresentation.tsx` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/components/MonthlySmartScheduler.tsx` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/components/ScheduleDialogs.tsx` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/components/ScheduleManagementPanels.tsx` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/services/monthlyAssignmentOptimizer.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/services/monthlyScheduleGeneration.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/services/monthlyServingTeams.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/schedule/services/schedulePersistence.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/servants/components/ServantInformationPanel.css` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/servants/components/ServantInformationPanel.tsx` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/servants/hooks/useServantActions.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/features/servants/services/servantManagement.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `src/types.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `supabase/migrations/20261224134234_gms_servant_location_role_service_eligibility.sql` | #347 application, migration, regression test, or targeted CI coverage |
| `supabase/migrations/20261225020117_gms_recurring_only_service_eligibility.sql` | #347 application, migration, regression test, or targeted CI coverage |
| `supabase/tests/monthly_schedule_plan_apply.sql` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/app/dashboardData_test.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/app/dashboardState_test.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/schedule/monthlyAssignmentOptimizer_test.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/schedule/monthlyScheduleGeneration_test.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/schedule/monthlyServingTeams_test.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/servants/servantManagement_test.ts` | #347 application, migration, regression test, or targeted CI coverage |
| `tests/servants/serviceEligibilityMigration_test.ts` | #347 application, migration, regression test, or targeted CI coverage |

### Intentional adaptations and exclusions

- `.github/workflows/phase-1-push-security-validation.yml` is based on the existing `main` version. Only the service-eligibility migration source test step is added. Do not replace the workflow with the divergent `develop` version.
- `tests/browser/modularityVisualSmoke.cjs` is not imported: it is coupled to the develop-only Modularity Visual Guardrails workflow, which is not part of the Production release scope. The authenticated develop Preview was manually checked by the owner after the merge.
- `brain/decisions.md`, `brain/facts.md`, and `brain/inbox.md` are develop-only agent governance records and are not Production application artifacts.
- The 48 paths present only on the current `main` tree are preserved. This includes Production migration history, Production-only tests and release evidence.
- The 115 develop-only paths and all unrelated changes are excluded. In particular, the paused monthly serving-days carousel PR #344 and clean-replay maintenance PR #346 are not part of this release.

## Feature behavior carried by this candidate

- Saved service allow-lists are configured per servant, church location, and sound role.
- Only active recurring service templates are offered by the admin editor and accepted by the database setter.
- A missing role rule remains unrestricted; an explicit empty allow-list disallows recurring services for that role/location.
- The monthly Smart Scheduler and automatic serving-team grouping enforce saved recurring-service eligibility.
- Special and one-off services do not inherit recurring allow-lists; church-specific qualifications, role validity, availability, overlap/conflict and daily constraints continue to apply.
- An administrator override applies to one explicitly selected assignment only and does not modify saved eligibility.
- The monthly serving-day limit remains a soft preference/warning and is not converted into a hard cap.

## Database migration crosswalk

The candidate contains exactly these two new migrations, in this order:

| Order | Migration file | Staging | Production |
|---:|---|---|---|
| 1 | `20261224134234_gms_servant_location_role_service_eligibility.sql` | Applied and verified | Absent |
| 2 | `20261225020117_gms_recurring_only_service_eligibility.sql` | Applied and verified | Absent |

Read-only checks on 2026-12-25 confirm:

- Staging project `uurgomjrsvzfmcpsnitu` records both versions `20261224134234` and `20261225020117`.
- Production project `zqpmzvhudxprzdfijrtu` is `ACTIVE_HEALTHY`; its latest recorded migration is `20261224055757`. Neither #347 migration is recorded there.
- The Production eligibility table and both setter RPC signatures are absent.
- The Production monthly-plan function contains the tested migration's three primary dynamic-patch anchors exactly once: the plan temp-table definition, final-assignment temp-table definition, and serving-preference validation block. The existing servant row share-lock anchor, recurring service-template table/active column, and special-service schedule column are also present.
- The portability/function-ACL migration already present in Production is recorded as version `20261224055714` (`gms_availability_removal_portability_and_function_acl_defaults`). Do not replay it because its canonical source filename is timestamped `20261217020000`; the Production ledger crosswalk is authoritative.
- The Staging migration application and rollback-only monthly-plan SQL regression passed before the feature was merged. The regression includes exact service rejection, one-assignment override, saved-rule immutability, recurring-only setter validation, and special-service auto-assignment checks.

**Required final preflight:** Immediately before any Production migration, re-read both project states and full migration ledgers; confirm the two feature versions are still absent from Production and applied in Staging; re-check the exact Production function anchors, object absence, Data API exposed-schema boundary (`gms_internal` and `net` remain excluded), grants, policies, triggers and relevant row counts. Stop on any mismatch. The checks above are preparation evidence, not an execution-time substitute.

## Known follow-up

The Staging advisor scan reports an RLS initplan performance warning for the new authenticated-read policy on the eligibility table because `auth.uid()` is evaluated per row. This policy was not changed in the feature PR and no remediation is included here. Track a separate minimal policy-performance remediation; do not silently expand this release.

## Validation and deployment gates

1. Run all required workflows on the exact candidate PR head. Reuse #347's green exact-head and post-merge CI only as source evidence; candidate CI must pass on its own SHA.
2. Build a Preview from the exact release candidate SHA using branch-scoped Staging environment variables. The owner confirmed the merged `develop` Preview at `0d83a7b89360b91cf385c1897661ba173bca7a18`; that QA does not substitute for authenticated QA against this `main)-based release candidate because `main` and `develop` contain other deliberate application differences.
3. Obtain explicit owner approval to merge this exact candidate to `main`.
4. Obtain separate explicit approval for the two listed Production migrations, then apply one at a time with per-migration catalog/ACL/RLS/behavior checkpoints and stop-on-mismatch controls.
5. Obtain separate explicit Production deployment approval for the exact approved commit. Deploy only one intentional Production deployment tied to that commit, then perform post-release smoke verification.

Backup establishment and recovery readiness remain owner-managed; the owner has previously confirmed backup readiness. Do not repeatedly request backup evidence unless the owner raises the topic.

## Safety boundary

This manifest is a selective code and migration package, not a Production authorization. PR merge to `main`, Production SQL application, Preview deployment of this release branch, and Production deployment are separately gated actions.

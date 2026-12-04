# Release candidate inventory — 2026-12-04

## Candidate baseline

- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`
- Candidate branch: `release/2026-12-04`
- Base branch: `main`
- Exact base SHA: `15edd1d9fb5c799247616a0521258e34c9d67101`
- Selected develop integration SHA: `3802e24ddce1bdecf11b5bea69997ab6cef0c356`
- Included develop integration: PR #339, merged as `3802e24ddce1bdecf11b5bea69997ab6cef0c356`
- Status: inventory only; no application files or SQL migrations promoted by this commit.

## Branch policy

This candidate starts from Production `main`. Do not merge or replace the complete tree with `develop`. Preserve all main-only Production migrations, historical release records, and Production-specific tests. Every imported path must be listed and reviewed. Keep application code, tests, workflows, and database changes as separately reviewable groups.

## PR #339 scope inventory

### Application source and styles — selective import/review required

- `src/features/audit/components/AuditPanel.tsx`
- `src/features/availability/components/AvailabilityWorkspace.css`
- `src/features/availability/components/AvailabilityWorkspace.tsx`
- `src/features/availability/hooks/useAvailabilityActions.ts`
- `src/features/availability/services/availabilityOverviewGroups.ts`
- `src/features/availability/services/availabilityPersistence.ts`
- `src/features/coverage/components/CoverageWorkspace.css`
- `src/features/coverage/components/CoverageWorkspace.tsx`
- `src/features/coverage/services/coverCandidates.ts`
- `src/features/requests/components/RequestsInbox.css`
- `src/features/requests/components/RequestsPanel.tsx`
- `src/features/requests/components/ServantInbox.tsx`
- `src/features/requests/hooks/useRequestActions.ts`
- `src/features/requests/services/requestPersistence.ts`
- `src/features/schedule/components/ScheduleDialogs.tsx`
- `src/features/schedule/components/ScheduleDisplayComponents.tsx`
- `src/features/schedule/components/ScheduleManagementPanels.tsx`
- `src/features/schedule/components/ScheduleWorkspace.tsx`
- `src/features/schedule/hooks/useScheduleActions.ts`
- `src/features/schedule/hooks/useScheduleWorkspace.ts`
- `src/features/schedule/services/assignmentValidation.ts`
- `src/features/schedule/services/sameDaySwapGroup.ts`
- `src/features/schedule/services/servingDayWorkload.ts`
- `src/shared/components/ActionDialog.css`
- `src/shared/components/ActionDialog.tsx`
- `src/shared/components/PaginationControls.css`
- `src/shared/components/PaginationControls.tsx`
- `src/shared/contracts/scheduling.ts`
- `src/shared/scheduling/availabilityStatus.ts`
- `src/shared/scheduling/servingDayWorkload.ts`
- `src/types.ts`

### Tests — selectively port and adapt to Production migration names/environment

- `tests/availability/availabilityArchitecture_test.ts`
- `tests/availability/availabilityOverviewGroups_test.ts`
- `tests/availability/availabilityPersistence_test.ts`
- `tests/availability/removalApprovalAndInboxFilters_test.ts`
- `tests/coverage/coverCandidates_test.ts`
- `tests/notifications/adminAvailabilityNotification_test.ts`
- `tests/requests/groupedSwapOfferMigration_test.ts`
- `tests/requests/replacementRequestExactSchedule_test.ts`
- `tests/requests/requestArchitecture_test.ts`
- `tests/requests/requestPersistence_test.ts`
- `tests/schedule/currentMonthServingDays_test.ts`
- `tests/schedule/sameDaySwapGroup_test.ts`
- `tests/schedule/sameDaySwapSameChurchMigration_test.ts`

### Workflow files — do not wholesale replace Production workflows

- `.github/workflows/phase-1-push-security-validation.yml`
- `.github/workflows/staging-qa-validation.yml`

Review each diff and retain Production-specific assertions and protections. Add only validated develop checks.

### Database migration package — blocked pending Production ledger/catalog crosswalk

The following nine migration files are in PR #339. Do not apply or include them in a Production SQL package until the live Production ledger, catalog, grants, and function definitions are compared and a separate migration plan is reviewed.

- `supabase/migrations/20261203170000_gms_grouped_replacement_same_day_swap.sql`
- `supabase/migrations/20261203171000_gms_bulk_availability_submission_groups.sql`
- `supabase/migrations/20261203172000_gms_same_day_grouped_servant_swap.sql`
- `supabase/migrations/20261204100000_gms_replacement_request_exact_schedule_guard.sql`
- `supabase/migrations/20261204110000_gms_replacement_rpc_invoker_wrappers.sql`
- `supabase/migrations/20261204110500_gms_admin_replacement_invoker_wrapper_fix.sql`
- `supabase/migrations/20261204120000_gms_replacement_bundle_invoker_wrapper.sql`
- `supabase/migrations/20261204130000_gms_replacement_approval_full_bundle.sql`
- `supabase/migrations/20261204140000_gms_same_day_swap_invoker_wrapper.sql`

Staging cross-check: the existing single Staging project ledger has entries corresponding to eight of these nine files. The separate `20261204110500` wrapper-fix filename is not independently represented in the ledger. The live internal replacement-approval function has the expected full-bundle definition, but the migration provenance for that separate file remains unresolved. This is not evidence of Production application status.

## Explicit exclusions / safeguards

- Do not delete or rewrite any Production-only migration or historical release evidence from `main`.
- Do not replay a migration solely because its source file exists on a branch.
- Do not modify Production database state, secrets, Vercel configuration, or Production deployment from this candidate.
- Use only the existing Staging Supabase project for approved Staging checks; do not create another database.
- Authenticated interactive Preview QA remains a separate gate; HTTP 200 and build success are not visual/workflow acceptance.
- A Production migration package, merge to `main`, and Production deployment each require separate explicit approval.

## Required next gates

1. Refresh recursive main/develop tree inventory at the recorded SHAs and assign a disposition to every main-only path.
2. Review each PR #339 application path against current `main`; port only the coherent application changes and their required dependencies.
3. Adapt tests to the Production branch's actual migration names and assertions without deleting Production-only regression coverage.
4. Preserve Production workflow protections while integrating relevant checks.
5. Obtain a read-only Production migration ledger/catalog crosswalk before proposing any SQL.
6. Build and run the full release gate on the exact candidate SHA.
7. Perform authenticated Preview workflow and mobile QA where access permits.
8. Present the exact candidate SHA, diff, checks, Preview evidence, migration plan, backup status, and recovery plan for approval before any Production promotion.

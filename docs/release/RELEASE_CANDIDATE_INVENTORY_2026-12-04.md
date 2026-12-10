# Release candidate inventory — 2026-12-04

## Candidate baseline

- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`
- Candidate branch: `release/2026-12-04`
- Base branch: `main`
- Exact base SHA: `15edd1d9fb5c799247616a0521258e34c9d67101`
- Selected develop integration SHA: `3802e24ddce1bdecf11b5bea69997ab6cef0c356`
- Included develop integration: PR #339, merged as `3802e24ddce1bdecf11b5bea69997ab6cef0c356`
- Status: 31 application/source paths, all 13 PR #339 test paths, and both workflow updates have been selectively ported. The eight selected PR #339 migrations and three final corrections (`20261210025545`, `20261210025600`, `20261210135219`) have been applied to the existing Staging project only. Those eleven filenames match exact Staging ledger versions. A twelfth migration candidate (`20261210153100`) is now on the release branch but has not been applied to Staging; its live database verification remains a release gate. Production remains untouched. Fresh CI must pass on the exact final candidate SHA; authenticated Preview QA remains a separate release gate.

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

### Database migration package — Staging-verified final migrations; Production unapplied

The live Production crosswalk is complete at the catalog and migration-ledger level. The eight selected PR #339 migrations are already represented in the Staging ledger under versions `20261203173728`, `20261203174101`, `20261203174346`, `20261204003831`, `20261204010319`, `20261204010408`, `20261204012419`, and `20261204012935`. The final replacement guardrail, same-church swap correction, and serialized replacement revalidation were subsequently applied to Staging under versions `20261210025545`, `20261210025600`, and `20261210135219`. The new eligibility-edit serialization migration `20261210153100` is not recorded in the Staging ledger and has not been applied there. The read-only Production crosswalk found none of these candidate migration names recorded there; no candidate migration has been applied to Production.

Included PR #339 migrations:

- `supabase/migrations/20261203173728_gms_grouped_replacement_same_day_swap.sql`
- `supabase/migrations/20261203174101_gms_bulk_availability_submission_groups.sql`
- `supabase/migrations/20261203174346_gms_same_day_grouped_servant_swap.sql`
- `supabase/migrations/20261204003831_gms_replacement_request_exact_schedule_guard.sql`
- `supabase/migrations/20261204010319_gms_replacement_rpc_invoker_wrappers.sql`
- `supabase/migrations/20261204010408_gms_replacement_bundle_invoker_wrapper.sql`
- `supabase/migrations/20261204012419_gms_replacement_approval_full_bundle.sql`
- `supabase/migrations/20261204012935_gms_same_day_swap_invoker_wrapper.sql`

The original PR #339 file `20261204110500_gms_admin_replacement_invoker_wrapper_fix.sql` is intentionally excluded from this candidate. Its exact filename has no separate entry in either the Staging or Production ledger. More importantly, the later `04130000` migration replaces the resolver with a different, narrower implementation. Running the untracked `04110500` and then `04130000` would not retain the stronger checks from `04110500`.

To make the final state explicit, the candidate adds:

- `supabase/migrations/20261210025545_gms_replacement_approval_guardrails.sql`
- `supabase/migrations/20261210025600_gms_same_day_swap_private_same_church_fix.sql`
- `supabase/migrations/20261210135219_gms_replacement_approval_serialized_revalidation.sql`
- `supabase/migrations/20261210153100_gms_replacement_eligibility_edit_serialization.sql`

The replacement guardrail migration reapplies the comprehensive bundle-aware resolver after `04130000`, including complete-bundle ownership and state validation, preference and availability checks, role qualification, no-consecutive-day and four-service limits, one atomic assignment update, and notifications to both servants. A dedicated test is added at `tests/requests/replacementApprovalGuardrailsMigration_test.ts` and wired into the Phase 1 workflow.

### Read-only Production / Staging schema and ledger crosswalk

**Production** (existing project `zqpmzvhudxprzdfijrtu`):

- The migration ledger contains 56 entries; its current relevant release entry is `gms_serving_request_d3_calendar_cutoff` (version `20261203152737`). None of the PR #339 migration names is recorded.
- `public.serving_requests.assignment_ids` is absent.
- `public.servant_availability.submission_group_id` and its grouped-submission index are absent. The statement-level bulk-availability notification function/triggers are also absent; the existing row-level notification trigger remains.
- Existing `grouped_swap_offers` and `grouped_swap_offer_items` tables, their indexes, RLS policies, private implementations, and public invoker wrappers are already present. This is why replay must be based on catalog differences, not just filename absence.
- The current private `gms_internal.create_grouped_swap_offer` rejects same-day swaps. The current private `gms_internal.admin_execute_grouped_swap_offer` lacks the serialized assignment/availability conflict locks and same-day overlap checks found in Staging.
- The existing `gms_internal.admin_swap_same_day_assignments` implementation and public invoker wrapper are already present and match the Staging implementation’s measured definition size and security markers; retain this Production history rather than replace it unnecessarily.
- The public `admin_resolve_replacement` endpoint is already an invoker wrapper, but its private `gms_internal.admin_resolve_replacement` implementation is the old single-assignment resolver. It does not read `assignment_ids`.

**Staging** (existing project `uurgomjrsvzfmcpsnitu`):

- Eight selected PR #339 migration artifacts are recorded in the Staging ledger under the exact versions listed below; `20261204110500` has no separate entry. The release-branch filenames for the eight selected migrations are normalized to those recorded ledger versions, so Supabase CLI status/push operations will not mistake them for pending replays.
- The replacement guardrail, same-church swap correction, and serialized replacement revalidation are recorded as Staging ledger versions `20261210025545`, `20261210025600`, and `20261210135219`, respectively. The eligibility-edit serialization migration `20261210153100` remains pending on Staging. Their repository filenames have been renamed to match these exact versions so future Supabase CLI migration status/push operations do not treat them as pending replays.
- The two missing Production columns and the grouped availability index are present. The bulk availability statement triggers and function are also present.
- Same-day grouped-swap creation/execution is present; the executor uses serialized conflict locks and checks overlapping service windows.
- The live private replacement resolver reads `assignment_ids`, but its current definition does not contain the stronger preference, recurring availability, no-consecutive-day, bundle-workload, or dual-notification checks. The later `04130000` definition is not equivalent to the unrecorded `04110500` source.

**Migration decision:** the eight included PR migrations provide the missing Production columns, bulk availability workflow, exact-schedule guard, same-day grouped-swap behavior, and invoker wrappers. The final replacement-approval migration (`20261210025545`) ensures that the function retains the complete set of guardrails after the narrower `04130000` definition. The same-church swap correction (`20261210025600`) follows it in migration order. The three Staging migrations (`20261210025545`, `20261210025600`, then `20261210135219`) were applied in order to the existing Staging project and verified with live catalog checks and passing CI source regressions. The new `20261210153100` migration is a separate branch candidate; it has passed source-level CI but has not been applied or live-tested in Staging. The eight selected PR #339 migrations are already represented in the Staging migration ledger and must not be replayed there. Their release-branch filenames now use the exact existing Staging ledger versions. They remain part of the proposed Production migration package, subject to the separate Production catalog crosswalk and explicit promotion approval. Production backup status and recovery planning remain release gates.

## Explicit exclusions / safeguards

- Do not delete or rewrite any Production-only migration or historical release evidence from `main`.
- Do not replay a migration solely because its source file exists on a branch.
- Do not modify Production database state, secrets, Vercel configuration, or Production deployment from this candidate.
- Use only the existing Staging Supabase project for approved Staging checks; do not create another database.
- Authenticated interactive Preview QA remains a separate gate; HTTP 200 and build success are not visual/workflow acceptance.
- A Production migration package, merge to `main`, and Production deployment each require separate explicit approval.

## Current candidate state and remaining gates

- All 31 application/source paths from PR #339 are selectively ported from the Production `main` baseline using their PR patches, not by replacing full files from `develop`.
- All 13 PR #339 test paths are ported. Existing Production-specific tests and migration files remain in the candidate tree.
- Both PR #339 workflow files retain the Production workflow content; only relevant test commands have been inserted.
- The eight selected PR #339 migration files remain in the candidate tree and are already represented in the Staging ledger; do not replay them on Staging. The final replacement guardrail, same-church swap correction, and serialized replacement revalidation were also applied to Staging only, with filenames matching ledger versions (`20261210025545`, `20261210025600`, and `20261210135219`). The eligibility-edit serialization candidate `20261210153100` has not been applied to Staging or Production.
- Main-only migrations and historical release documents have not been deleted or rewritten.

Current validation evidence:

- Earlier code candidate SHA after serialized replacement revalidation: `46bcd80687be881db2054b6b6d8f0dae108b7c58`.
- Current code candidate SHA after eligibility-edit lock ordering and regression coverage: `d5724110b90112e2ff80cfd6e5ab20f172523bf1`.
- All four required workflows passed on the current exact SHA: Phase 1 full validation (run `48586821666`), Staging QA validation (run `48586821758`), Production branch validation (run `48586822973`), and Monthly Smart Scheduler validation (run `48586821619`). Phase 1 passed the new preference/qualification lock-order, servant-management row/advisory lock-order, monthly global lock-order, and inactive-servant assignment guard assertions.
- Replacement-candidate eligibility now mirrors the live database semantics for exact-date church/service allow-lists. The source also rejects incomplete or duplicate replacement bundles instead of silently reducing them to a partial list. Regression tests cover unrelated exact-date scopes, disallowed dates, missing assignment rows, and duplicate IDs.
- The client replacement-request RPC signature was cross-checked against the ordered SQL migrations; the `p_schedule_id, p_assignment_ids, p_details` overload and its invoker wrapper are present.
- The earlier pre-lock finding (workload and adjacent-day validation before assignment conflict/availability locks) was partially fixed on Staging by `20261210135219`: the resolver acquires globally sorted conflict keys, availability locks, and stable schedule/assignment row locks before re-reading the seed and complete requester bundle. Dated and recurring availability writes use the same availability lock helper. A subsequent Staging catalog review found that preference/qualification writes did not yet share this lock. The new branch-only candidate `20261210153100` adds those triggers and corresponding admin-RPC/assignment-guard locks, but it has not been applied to Staging; therefore the live Staging database has not yet verified this portion of the fix.
- The eleven previously applied migration filenames match exact existing Staging ledger versions and remain in ascending order. The twelfth candidate, `20261210153100`, is intentionally not present in the Staging ledger because it has not been applied. No Production database changes or Preview deployment were made.
- Current PR #340 head remains a Draft and unmerged. No Production database changes or Preview deployment were made.

Remaining gates:

1. Resolve or formally accept the replacement-approval concurrency finding. Do not promote the resolver until its locking/revalidation guarantees have been reviewed.
2. Authenticated Preview QA remains a separate release gate and is outside the current scope; do not create a Preview deployment without separate approval.
3. Confirm Production backup availability and document an operator-reviewed recovery/rollback plan before requesting promotion approval.
4. Complete human review of the full release diff and ordered migration package. No merge to `main`, Production migration, or Production deployment without separate explicit approval.


## Latest replacement-approval concurrency continuation — 2026-12-10

The earlier pre-lock validation finding has been partially addressed on the release branch and verified in the existing Staging project:

- Added `supabase/migrations/20261210135219_gms_replacement_approval_serialized_revalidation.sql`.
- Staging ledger version `20261210135219` is present, and the live private resolver definition matches the new migration's lock/revalidation sequence.
- The resolver now reads only the seed assignment/schedule to determine lock scope, acquires all requester/candidate source-date and candidate adjacent-date conflict keys in one globally sorted pass, acquires the established availability locks, locks related schedules/assignments in stable ID order, and re-reads the seed and complete requester bundle before running the workload and adjacent-day validations.
- Existing dated-availability and recurring-availability write triggers call the same availability lock helper. Those writes therefore serialize with replacement approval.
- Added regression coverage to `tests/requests/replacementApprovalGuardrailsMigration_test.ts` to enforce the conflict-lock → availability-lock → schedule/assignment-row-lock → post-lock reread → bundle/workload/adjacent-day validation order, and to ensure the existing eligibility guards remain in the resolver.
- No Production database changes or Preview deployment were made.

**Residual concurrency gate — not closed:** the live Staging catalog has no DML triggers on `servant_serving_preferences` or `servant_location_roles` that acquire the same availability lock namespace. Their writes are therefore not demonstrated to serialize with the resolver's preference and role-qualification reads. The assignment update guards still re-check some eligibility constraints during assignment writes, but that is not proof that concurrent preference/qualification edits cannot race with approval. These two edit paths require a separate design review and regression strategy before the replacement-approval concurrency gate can be marked closed.

All four required workflows passed on the source-and-test commit `46bcd80687be881db2054b6b6d8f0dae108b7c58`. This inventory-only documentation update creates a new PR head and triggers a fresh run; the final run IDs and exact head should be confirmed in PR #340. Keep the PR Draft and unmerged pending the remaining concurrency review, authenticated Preview QA, Production backup/recovery confirmation, and full human review.


## Eligibility-edit concurrency hardening candidate — 2026-12-10 (branch only; Staging not applied)

A new migration and source regression test extend the lock protocol to preference and church-qualification edits:

- Added `supabase/migrations/20261210153100_gms_replacement_eligibility_edit_serialization.sql` and expanded `tests/requests/replacementApprovalGuardrailsMigration_test.ts`.
- BEFORE INSERT/UPDATE/DELETE triggers on `servant_serving_preferences` and `servant_location_roles` call the established per-servant availability-lock helper, using both OLD and NEW servant IDs for moves.
- The assignment church-role guard takes the same availability lock, share-locks the servant row, and rejects assignments to inactive servants before reading the church-specific qualification matrix.
- The servant role-matrix setter, account-link, merge, and inactive-servant delete paths now take the shared eligibility lock before their servant row locks. Account-link rechecks that the source servant row did not change while it was preparing the operation.
- Servant merge captures all affected assignment dates, takes both servants’ conflict keys in one globally sorted pass, then availability locks, rechecks the date scope, and only then takes servant row locks. This avoids conflict/availability/servant-row lock inversion with schedule writers.
- The monthly schedule-plan RPC now acquires the complete conflict-key set in hash order followed by the complete availability-key set in hash order, matching the shared helpers. The previous table-wide SHARE lock on preferences is removed to avoid a table-lock/advisory-lock cycle after row triggers are introduced.
- The migration uses guarded `pg_get_functiondef` anchor patches rather than copying Staging-only code into Production; the account-link function is different between Production and Staging, so its body is preserved and only the required lock/revalidation fragments are inserted.
- **Not applied to Staging:** migration `20261210153100` is not in the Staging migration ledger. The user has not authorized another Staging write in this continuation. Do not claim live database verification from CI source checks.
- Static source preflight confirmed each patch anchor is unique in the inspected Production/Staging definitions. The Phase 1 Deno suite includes assertions for lock order, post-lock revalidation, the monthly global lock order, and inactive-servant assignment rejection.

**Source/test CI evidence on candidate SHA `d5724110b90112e2ff80cfd6e5ab20f172523bf1`:** all four required workflows passed — Phase 1 `48586821666`, Staging QA `48586821758`, Production branch validation `48586822973`, and Monthly Smart Scheduler `48586821619`.

**Latest full CI evidence on current PR head `0632d8dbe25c99207bb60a0213206fb9d46e9877`:** all four required workflows passed — Phase 1 `48589689990`, Staging QA `48589690019`, Production branch validation `48589690003`, and Monthly Smart Scheduler `48589690013`. This head includes the global-lock-order audit documentation; the unresolved deadlock review is not cleared by CI.

**Remaining gate:** apply this migration to the existing Staging project only after explicit authorization, then inspect the installed triggers and updated function definitions and run rollback-only behavior/concurrency checks. Keep PR #340 Draft and unmerged until that live Staging verification, authenticated Preview QA, Production backup/recovery confirmation, and full human review are complete.


## Additional global lock-order audit — migration 2026-12-10 (unresolved)

A read-only Staging function-definition audit after the branch candidate was drafted found that the existing multi-servant writer paths do not all use one transaction-wide advisory lock order:

- `gms_internal.admin_publish_schedules_grouped` locks affected schedule rows, then calls conflict and availability helpers in loops ordered by servant UUID and service date.
- `gms_internal.admin_replace_generated_weekend_schedules` and the Staging-only `gms_internal.admin_replace_weekend_schedules_atomic` lock schedule rows, then acquire conflict and availability helper locks in UUID order.
- `gms_internal.admin_save_schedule_with_assignments` locks the schedule and existing assignment rows first, then acquires conflict/availability locks through loops ordered by servant UUID; its new-schedule branch does the same for the staged rows.
- `gms_internal.admin_bulk_assignments_grouped` locks the affected schedules, then performs multi-row deletes/inserts and relies on per-row assignment triggers; it does not pre-acquire the complete assignment conflict/availability lock set.
- The pair helpers sort their own one- or two-servant keys internally, but repeated helper calls in UUID order do not guarantee one global hash-key order for a multi-servant transaction.
- The current branch candidate replaces the monthly planner's loops with global hash ordering and adds global lock acquisition to servant merge. It does not yet normalize every existing writer listed above.
- There is also a lock-order inversion to resolve in the candidate itself: some servant-management paths acquire advisory locks before their servant/configuration row locks, while existing write triggers and schedule RPCs can hold row locks before requesting advisory locks. The new assignment role guard also takes a servant row share lock after acquiring the availability lock; this needs to be reconciled with servant merge/deactivation row locks.

**Assessment:** passing CI here demonstrates source and build regressions only; it does not prove the database transaction lock graph is deadlock-free. Migration `20261210153100` must remain unapplied. A single documented lock hierarchy is needed across all writer RPCs and triggers, with an explicit concurrency test plan for overlapping bulk assignment, schedule edit/publish, replacement approval, servant merge/link/delete, role edits, and preference edits. The candidate should be revised and revalidated before any Staging application. No database write was made for this audit.

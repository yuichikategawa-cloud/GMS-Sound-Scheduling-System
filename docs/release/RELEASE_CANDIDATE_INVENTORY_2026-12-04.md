> **Backup ownership:** Production backup establishment and verification are owner-managed. The owner has confirmed backups are established; do not request repeated evidence or re-open this topic unless the owner raises it. The owner remains responsible for backup/recovery readiness before an approved Production window.

# Release candidate inventory — 2026-12-04

> **Current release state is recorded in the 2026-12-23 snapshot below.** The dated entries that follow are an audit history; older commit SHAs, deployment URLs, migration counts and gate states are historical and are superseded by this snapshot. Do not use an older snapshot as an execution instruction.

## Current release snapshot — 2026-12-23

- **PR:** #340 remains open, Draft, mergeable and unmerged. Current PR head `c88a17a93e0dfe30b15a0095d8c3a4778b84e205` is documentation-only after application/test head `32d7a33c08fc888a7f0a0377398c6e3009bb9dad`; base `main` at `15edd1d9fb5c799247616a0521258e34c9d67101`; 87 changed paths.
- **Exact-head CI:** all four required workflows passed on application/test SHA `32d7a33c08fc888a7f0a0377398c6e3009bb9dad`: Phase 1 `51235158752`; Staging QA `51235158747`; Production branch validation `51235158792`; Monthly Smart Scheduler `51235158811`. The later documentation-only PR head `c88a17a93e0dfe30b15a0095d8c3a4778b84e205` also passed Phase 1 `51235504341`, Staging QA `51235504351`, Production branch validation `51235504248`, and Monthly Smart Scheduler `51235504181`.
- **Preview:** the previous protected deployment `dpl_8nv7gswEZjyaPi5k5PUWoepUx5NK` remains READY at https://gms-sound-scheduling-system-9xcjlktvc-mike-s6.vercel.app, built from `bb32097...`. It predates the new grouped-swap declined-assignment correction. Prior owner QA remains valid for that earlier revision; the current head needs a fresh Preview QA pass. No new Preview was created.
- **Latest application correction:** declined assignments are excluded from serving-preference conflicts and from grouped same-day swap source/recipient bundles, cross-church/overlap/consecutive-day/workload checks, and final recipient/admin revalidation. Pending and confirmed assignments remain included. The forward migration is `20261223090000_gms_grouped_swap_declined_assignment_exclusion.sql`; rollback-only Staging SQL applied it twice and passed the 2-to-3 approval fixture with declined assignments on both sides.
- **Live ledgers (last recorded read-only cross-check):** Staging 117 through `20261218191232`; Production 56 through `20261203152737`. Of 19 candidate versions, Staging records 1–14 and 17–18; 15, 16 and 19 (`20261223090000`) are not recorded. Production has none of the 19 candidate versions. Staging separately records PR #345 versions `20261217010822` and `20261217013303`; never replay them. Candidate #340 migration 16 is a distinct consolidated file, not interchangeable with PR #345's versions.
- **Security cross-check (fresh Production advisor scan 2026-12-22 18:07 UTC):** two authenticated-executable SECURITY DEFINER public availability-removal RPC findings, `pg_net` in public, and disabled leaked-password protection; two INFO RLS-enabled/no-policy findings are also present. Staging wrappers remain SECURITY INVOKER in the last recorded catalog review. These are known outstanding findings; no remediation or Production setting change was made.
- **Backup:** owner-managed. The owner confirms backups are established and retains responsibility for backup/recovery readiness. Do not request repeated evidence or make this an assistant follow-up.
- **Owner review:** full owner sign-off of all 87 changed paths and the ordered 19-migration package remains incomplete.
- **Release gates:** complete owner review of the 87-path diff and ordered 19-migration package; recheck Dashboard-level Data API exposed schemas and live Production catalogs/ledgers; complete representative concurrent-writer tests and agree measurable mutex latency/error thresholds; create a fresh protected Preview and complete owner QA for the latest correction; obtain separate explicit approvals for Production migrations, merge to `main`, and Production deployment.
- **Safety:** no Production migration, data/configuration/secret/Auth/PostgREST/cron change, merge to `main`, Production deployment or alias promotion has been performed. PR #340 remains Draft and unmerged.

## Candidate baseline

- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`
- Candidate branch: `release/2026-12-04`
- Base branch: `main`
- Exact base SHA: `15edd1d9fb5c799247616a0521258e34c9d67101`
- Selected develop integration SHA: `3802e24ddce1bdecf11b5bea69997ab6cef0c356`
- Included develop integration: PR #339, merged as `3802e24ddce1bdecf11b5bea69997ab6cef0c356`
- Status: 31 application/source paths, all 13 PR #339 test paths, and both workflow updates have been selectively ported. The eight selected PR #339 migrations and four final corrections (`20261210025545`, `20261210025600`, `20261210135219`, `20261210175558`) have been applied to the existing Staging project only. All twelve applied migration filenames match exact Staging ledger versions. The latest migration's schema/ACL checks, rollback-safe advisory-lock/trigger smoke tests, and two-session mutex contention check passed. Production remains untouched. Fresh CI must pass on the exact updated branch head; authenticated Preview QA remains a separate release gate.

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

The live Production crosswalk is complete at the catalog and migration-ledger level. The eight selected PR #339 migrations are already represented in the Staging ledger under versions `20261203173728`, `20261203174101`, `20261203174346`, `20261204003831`, `20261204010319`, `20261204010408`, `20261204012419`, and `20261204012935`. The final replacement guardrail, same-church swap correction, serialized replacement revalidation, and eligibility-edit serialization were subsequently applied to Staging under versions `20261210025545`, `20261210025600`, `20261210135219`, and `20261210175558`, respectively. The repository filename for the latest migration now matches the ledger version generated by the Staging apply operation. The read-only Production crosswalk found none of these candidate migration names recorded there; no candidate migration has been applied to Production.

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
- `supabase/migrations/20261210175558_gms_replacement_eligibility_edit_serialization.sql`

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
- The replacement guardrail, same-church swap correction, serialized replacement revalidation, and eligibility-edit serialization are recorded as Staging ledger versions `20261210025545`, `20261210025600`, `20261210135219`, and `20261210175558`, respectively. The release-branch filenames match these exact versions so future Supabase CLI migration status/push operations do not treat them as pending replays.
- The two missing Production columns and the grouped availability index are present. The bulk availability statement triggers and function are also present.
- Same-day grouped-swap creation/execution is present; the executor uses serialized conflict locks and checks overlapping service windows.
- The live private replacement resolver reads `assignment_ids`, but its current definition does not contain the stronger preference, recurring availability, no-consecutive-day, bundle-workload, or dual-notification checks. The later `04130000` definition is not equivalent to the unrecorded `04110500` source.

**Migration decision:** the eight included PR migrations provide the missing Production columns, bulk availability workflow, exact-schedule guard, same-day grouped-swap behavior, and invoker wrappers. The final replacement-approval migration (`20261210025545`) ensures that the function retains the complete set of guardrails after the narrower `04130000` definition. The same-church swap correction (`20261210025600`) follows it in migration order. The four Staging follow-on migrations (`20261210025545`, `20261210025600`, `20261210135219`, then `20261210175558`) have been applied in order to the existing Staging project. Live catalog checks confirm the mutex helper, 15 enabled statement triggers, two eligibility row triggers, all 24 RPC entry patches, expected function security modes, and intended helper ACL; rollback-safe row-trigger tests and a two-session mutex contention check also passed. The eight selected PR #339 migrations are already represented in the Staging migration ledger and must not be replayed there. Their release-branch filenames use the exact existing Staging ledger versions. They remain part of the proposed Production migration package, subject to the separate Production catalog crosswalk and explicit promotion approval. Production backup status and recovery planning remain release gates.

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
- The eight selected PR #339 migration files remain in the candidate tree and are already represented in the Staging ledger; do not replay them on Staging. The four follow-on migrations (`20261210025545`, `20261210025600`, `20261210135219`, and `20261210175558`) are applied to Staging only with filenames matching the exact ledger versions. All four remain unapplied in Production.
- Main-only migrations and historical release documents have not been deleted or rewritten.

Current validation evidence:

- Earlier code candidate SHA after serialized replacement revalidation: `46bcd80687be881db2054b6b6d8f0dae108b7c58`.
- Current code candidate SHA after eligibility-edit lock ordering and regression coverage: `d5724110b90112e2ff80cfd6e5ab20f172523bf1`.
- All four required workflows passed on the current exact SHA: Phase 1 full validation (run `48586821666`), Staging QA validation (run `48586821758`), Production branch validation (run `48586822973`), and Monthly Smart Scheduler validation (run `48586821619`). Phase 1 passed the new preference/qualification lock-order, servant-management row/advisory lock-order, monthly global lock-order, and inactive-servant assignment guard assertions.
- Replacement-candidate eligibility now mirrors the live database semantics for exact-date church/service allow-lists. The source also rejects incomplete or duplicate replacement bundles instead of silently reducing them to a partial list. Regression tests cover unrelated exact-date scopes, disallowed dates, missing assignment rows, and duplicate IDs.
- The client replacement-request RPC signature was cross-checked against the ordered SQL migrations; the `p_schedule_id, p_assignment_ids, p_details` overload and its invoker wrapper are present.
- The earlier pre-lock finding (workload and adjacent-day validation before assignment conflict/availability locks) was partially fixed on Staging by `20261210135219`: the resolver acquires globally sorted conflict keys, availability locks, and stable schedule/assignment row locks before re-reading the seed and complete requester bundle. Dated and recurring availability writes use the same availability lock helper. The follow-on mutex migration `20261210175558` now adds the global scheduling write lock, statement-level table triggers, preference/qualification row locks, and entry locks for the identified RPC writers. Live Staging catalog and rollback-safe concurrency checks verified installation and advisory-lock contention; broader overlapping-writer tests remain outstanding.
- The twelve applied migration filenames match exact existing Staging ledger versions and remain in ascending order, including `20261210175558`. No Production database changes or Preview deployment were made.
- Current PR #340 head remains a Draft and unmerged. No Production database changes or Preview deployment were made.

Remaining gates:

1. Resolve or formally accept the replacement-approval concurrency finding. Do not promote the resolver until its locking/revalidation guarantees have been reviewed.
2. Authenticated Preview QA remains a separate release gate and is outside the current scope; do not create a Preview deployment without separate approval.
3. Confirm Production backup availability and document an operator-reviewed recovery/rollback plan before requesting promotion approval.
4. Complete human review of the full release diff and ordered migration package. No merge to `main`, Production migration, or Production deployment without separate explicit approval.


## Transaction-wide scheduling writer serialization — 2026-12-10 (applied to existing Staging only; Production unapplied)

The read-only Staging lock-graph review found incompatible row/advisory lock order among schedule publication, schedule save, generated weekend replacement, bulk assignment, replacement approval, swap approval, and servant/account lifecycle writers. The earlier per-servant lock proposal was not sufficient to prove a consistent hierarchy.

The branch candidate now replaces that incomplete approach with a deliberately coarse transaction-wide mutex:

- Migration: `supabase/migrations/20261210175558_gms_replacement_eligibility_edit_serialization.sql`.
- Regression test: `tests/requests/replacementApprovalGuardrailsMigration_test.ts`.
- New helper: `gms_internal.acquire_scheduling_write_mutex()`, taking transaction advisory lock `(6172028, 1)`.
- BEFORE STATEMENT triggers acquire the mutex before row locks for direct writes to assignments, schedules, servants, dated and recurring availability, serving preferences, church-role qualifications, serving requests, grouped swap offers and items, availability-removal requests, service templates, locations, member profiles, and profiles.
- Dynamic function-entry patches acquire the same mutex before preflight reads or explicit row locks in the known scheduling, replacement, swap, servant-management, availability-removal, D-1 confirmation, signup, profile-sync, and expired-availability-cleanup functions.
- Environment-specific RPCs are marked optional only where read-only catalog checks confirmed they are absent from Production. All mandatory signatures exist in both Staging and Production.
- The patch normalizes CRLF line endings before modifying `pg_get_functiondef` output. A read-only PostgreSQL expression simulation against the actual Staging and Production function definitions confirmed the entry call is inserted after the outer PL/pgSQL `BEGIN`, with no literal backreference. The guarded role-guard, account-link, and monthly-plan anchors each occurred exactly once in both projects.
- The candidate retains the per-servant availability-lock triggers on preference and role edits and the inactive-servant assignment guard. It removes the monthly plan's table-wide preference SHARE lock.
- All target tables exist in both environments, and the new trigger names were absent in both catalogs at the time of inspection.
- **Performance trade-off:** this is intentionally conservative and serializes writes across unrelated servants/dates within the covered scheduling/eligibility domain. Measure write latency and throughput in Staging before considering promotion.
- **Staging application:** migration `20261210175558` is applied to the existing Staging project and recorded in its migration ledger. Production remains unchanged. Catalog checks, rollback-safe helper/trigger/eligibility tests, and a two-session mutex contention check passed. These checks do not replace broad application-level overlapping-writer tests, workload latency measurement, authenticated Preview QA, or Production review.

**Latest source/test candidate SHA before the filename reconciliation:** `8d494b416034d133019af193ead69761cb599a5c`. All four required workflows passed on that exact SHA: Phase 1 `48604938193`, Staging QA `48604938132`, Production branch validation `48604938267`, and Monthly Smart Scheduler `48604938330`. The isolated Staging AI Worker job was skipped; no deployment occurred. Those CI runs predated the Staging application documented above.

**Remaining gates:** obtain separate authorization before applying the candidate to the existing Staging project; execute transaction-level overlapping-writer tests for bulk assignment vs schedule save/publish, replacement approval vs availability/preference/qualification edits, swaps vs servant merge/link/delete, and signup/profile synchronization; measure serialization latency; complete authenticated Preview QA only after separate deployment approval; confirm Production backup/recovery readiness; and complete human review. Keep PR #340 Draft and unmerged.

No Staging migration was applied for this audit. No Production database change, Preview deployment, merge to main, or new hosted resource was made.


## 2026-12-15 — Approved PR #343 and availability-removal security hardening added

- Selected develop integration SHA updated to `a135640ad7a59b5f4ca3c8346540b6fe4897f888` after PR #343 was merged.
- PR #343 UI changes were ported selectively onto this main-based candidate: structured date/church/service summary, Lucide CalendarDays/MapPin icons, reason-field spacing, and focused UI regression assertions. The original Production source baseline and unrelated files were preserved.
- Added the Staging-verified availability-removal hardening migration `20261214043447_availability_removal_security_definer_hardening.sql` after the candidate's `20261210175558_gms_replacement_eligibility_edit_serialization.sql`. This order is required because the hardening RPC implementations acquire `gms_internal.acquire_scheduling_write_mutex()`.
- Added `supabase/tests/availability_removal_security_definer_hardening.sql`, wired the rollback-only SQL regression into the Phase 1 Staging SQL job, added source guards to Staging QA, and added a Deno migration-contract assertion.
- Production's current public availability-removal endpoints remain SECURITY DEFINER; no Production migration has been applied. The new migration is candidate-only until separate Production approval.
- Candidate remains Draft and unmerged. Fresh exact-head CI, full live Production Data API exposed-schema verification for `gms_internal`, backup/PITR confirmation, recovery plan, and authenticated release-candidate Preview QA remain release gates.
- No Production database, Production deployment, `main` branch, Vercel Production alias, or Production environment variable was changed.


## 2026-12-16 — Monthly serving-days carousel selectively incorporated

- **Source:** PR #344 head `fbe06d2363043cdb2c4dec97b701e0c3e9d49efb`, exact-head five-workflow validation passed, and its protected Preview deployment `dpl_4vnQfTjq475H7YztPdjnwcSg8wdr` reached READY. The user reviewed the authenticated mobile presentation and approved the visual result as satisfactory.
- **Release handling:** selectively port the carousel implementation into this main-based release candidate. Do not wholesale-copy the develop component or stylesheet. Preserve the candidate's Production-specific serving-request cutoff/visibility-refresh behavior in `MyUpcomingAssignments`, existing My Next schedule presentation, and the Production branch stylesheet structure.
- **Integrated scope:** monthly summary selection/counting and touch handlers in `ScheduleDisplayComponents.tsx`; desktop navigation and mobile SWIPE affordance in the new `ScheduleWorkspace-MyDaysCarousel.css`; CSS import and updated component props in `ScheduleWorkspace.tsx`; Jakarta date and published-schedule selection in `useScheduleWorkspace.ts`; pure selector/month-range helpers in `src/shared/scheduling/servingDayWorkload.ts`; architecture and workload regression tests.
- **No database migration or data change is associated with the carousel.** Existing 13-migration release package is unchanged.
- **Release-base preservation:** `main` baseline remains `15edd1d9fb5c799247616a0521258e34c9d67101`; all Production-only migration history and release evidence remain preserved. The release candidate remains Draft and unmerged.
- **Live environment crosswalk read on 2026-12-16:** Staging is ACTIVE_HEALTHY with 112 migration entries through `20261214043447`; Production is ACTIVE_HEALTHY with 56 entries through `20261203152737`. All 13 candidate migration filenames are represented in Staging and absent from the Production ledger; this does not replace a final live catalog crosswalk immediately before any approved Production application.
- **Backup status:** the user confirmed on 2026-12-16 that their regular Production backup is ready and maintained personally. This is user-confirmed operational status, not a backup/PITR record independently exposed by the connected tools.
- **Outstanding release gates:** confirm Production PostgREST exposed schemas exclude `gms_internal`; complete representative Staging latency/throughput assessment for the transaction-wide scheduling mutex; deploy this exact refreshed candidate to the existing protected Preview and complete authenticated end-to-end QA; review ordered migration execution/recovery steps and the live Production catalog crosswalk; obtain separate explicit approval for Production migrations, merge to `main`, and Production deployment.
- **Current boundary:** no Production database/configuration/data/secret/cron/alias changes, no Production deployment, no merge to `main`, and no new hosted resource.


### 2026-12-16 — Refreshed candidate, release Preview, and Staging concurrency probe

- **Exact candidate:** PR #340 head `f74da6a0f177b193fd254b34a3e2d8fccbdd8d10`, base `main` at `15edd1d9fb5c799247616a0521258e34c9d67101`; PR remains Draft, open, mergeable, and unmerged.
- **Carousel integration:** selectively incorporated the user-reviewed PR #344 carousel from source head `fbe06d2363043cdb2c4dec97b701e0c3e9d49efb`. Seven related source/style/test paths were integrated. The release candidate's Production-specific My Upcoming Assignments cutoff and visibility-refresh behavior was preserved. The 13-migration package was not changed.
- **Exact-head CI:** all four required workflows passed on `f74da6a0f177b193fd254b34a3e2d8fccbdd8d10`: Phase 1 `49696580184`, Staging QA `49696580226`, Production branch validation `49696580190`, Monthly Smart Scheduler `49696580238`. The isolated Staging AI Worker deployment job was skipped by condition.
- **Exact release Preview:** deployment `dpl_7BtEMvAdpqphhVnq37F1BCXdVxrq`, READY, exact SHA above: https://gms-sound-scheduling-system-2k7974sst-mike-s6.vercel.app. SSO protection is enabled. Vercel Preview variables for Supabase URL/key, VAPID public key, and the Staging AI Worker URL are scoped only to Preview and branch `release/2026-12-04`.
- **Staging mutex probe:** eight concurrent one-shot workers exercised statement-level scheduling mutex paths across assignments, schedules, dated availability, and servant-location qualification. Each used a zero-row UPDATE (no business row changed) and a 150 ms simulated critical section. All eight succeeded; total durations ranged 188.8–1,288.0 ms. This is a bounded synthetic burst test, not an application-level or sustained throughput benchmark. All eight temporary cron jobs were unscheduled; only the original Staging jobs IDs 1, 2, and 6 remain. Row counts remained unchanged: schedules 44, assignments 89, servant_availability 291, servant_location_roles 152.
- **Backup:** user explicitly confirmed that regular Production backups are ready and maintained personally on 2026-12-16. The agent did not inspect or create a backup. Record a final restore/recovery procedure and preflight catalog snapshot before Production migration execution.
- **Live migration crosswalk:** Staging remains ACTIVE_HEALTHY with 112 entries through `20261214043447`; Production remains ACTIVE_HEALTHY with 56 entries through `20261203152737`. All 13 candidate migration versions are present in Staging and absent in the Production ledger. Do not replay on Staging; catalog provenance must be rechecked on Production before applying.
- **Still NOT PRODUCTION READY:** Production Data API exposed-schema configuration for `gms_internal` is unverified; exact-candidate authenticated Preview QA remains outstanding; the controlled mutex probe does not yet prove acceptable sustained throughput or end-to-end RPC latency; final Production catalog/recovery review and separate user approval for migration, merge to `main`, and Production deployment remain required.
- **No Production migration, application deployment, data change, secret/config change, main merge, or new hosted resource was made.**

 
## 2026-12-18 — Release-specific post-lock scheduling clock correction

- Corrected migration `20261210135219_gms_replacement_approval_serialized_revalidation.sql` to remove one exact duplicate replacement-deadline guard. The release resolver now has two post-lock temporal eligibility checks, and the follow-up migration's plan correctly expects two rather than the clean-`develop` count of one.
- Added `supabase/migrations/20261218014500_gms_post_lock_scheduling_eligibility_clock.sql`. It patches each environment's existing definitions using `pg_get_functiondef`, deduplicates one repeated guard in either transaction-time or already-patched wall-clock form, fails closed on mixed/unexpected definitions, and retains `reviewed_at = pg_catalog.now()`.
- Added Deno migration-contract checks plus Staging rollback-only SQL fixture/assertions. Phase 1 runs the exact migration twice inside one explicit transaction, checks the resolver, all ten scheduling/availability targets, and D-1 post-lock loop after each application, then rolls back.
- The exact migration file was executed twice in one rollback-only transaction against the existing Staging project after temporarily restoring the resolver to its pre-clock form. Both assertions passed; post-rollback catalog verification confirmed the original Staging function and migration ledger were restored. No hosted migration was applied.
- Source changes are committed to this PR in the release-specific follow-up commit. Exact-head CI and protected Preview checks are separate validations; the PR remains Draft and unmerged. No Production migration, merge, or Production deployment is included.

 
## 2026-12-18 — grouped same-day swap request trigger reconciliation

- QA for the same-day grouped swap form exposed a stale generic `serving_requests` INSERT guard. The grouped swap creator and atomic executor already supported same-day exchange, but `public.gms_validate_serving_request_insert()` still rejected every request whose source and target dates matched.
- Added `supabase/migrations/20261218184021_gms_grouped_same_day_swap_request_context.sql`. It creates a private, transaction-scoped context row only inside `gms_internal.create_grouped_swap_offer()`; the INSERT trigger permits same-day only when that exact context matches the requester, source schedule/assignment, target servant, target date and church. The grouped RPC deletes the context immediately after the request insert.
- Direct same-day `serving_requests` inserts remain rejected; same-schedule swaps remain rejected; cross-date behavior is unchanged. The context table is inaccessible to `PUBLIC`, `anon`, and `authenticated`.
- Added a Deno migration-contract test and a Staging rollback-only behavior regression using the exact two-service BSD / three-service Karawaci QA fixture. The SQL regression tests successful grouped-offer creation, complete target bundle capture, context cleanup, and rejection of a direct same-day insert without context.
- The D-3 cutoff trigger is disabled only inside this rollback-only fixture test to keep the seeded date usable after its calendar cutoff; the transaction re-enables it and is rolled back. The D-3 cutoff continues to have its separate regression coverage.
- Applied persistently to the existing Staging project only as ledger version `20261218184021`; Production remains untouched. The Deno migration-contract test and Staging rollback-only behavior regression passed before application, and the same rollback-only fixture passed against the installed Staging schema.


## 2026-12-18 — grouped same-day 2-to-3 workload approval correction

- Reproduced a valid two-service-to-three-service grouped swap that could be created and accepted but failed at administrator approval because the private executor’s workload guards excluded the incoming IDs instead of each servant’s outgoing IDs.
- Added `supabase/migrations/20261218191232_gms_grouped_swap_same_day_workload_exclusions.sql` and applied it to the existing Staging project only as ledger version `20261218191232`. The correction changes only the two retained-workload exclusions in `gms_internal.admin_execute_grouped_swap_offer(uuid)`; function owner, SECURITY DEFINER setting, search path and remaining checks were verified unchanged.
- Added a future-date-aware SQL regression that exercises both linked Staging accounts through offer creation, complete recipient acceptance, administrator approval, assignment exchange (2 ↔ 3), final daily workload (3 and 2), two completion notifications and private-context cleanup. The fixture verifies availability, recurring availability, preferences and qualifications and is wrapped in a transaction that rolls back.
- Applied the migration twice and ran the end-to-end approval regression in one explicit rollback-only transaction; all assertions passed. Postflight found no temporary test rows, and the D-3 trigger remains enabled.
- Staging now has 117 migration-ledger entries through `20261218191232`. Production remains untouched. PR #340 remains Draft and unmerged. The latest PR head `8e3e825392b19ddcef4e55b18da2d2134e9e23be` passed all four required workflows; the accepted protected Preview remains READY and owner-accepted. The later branch commits changed only release documentation.

- CI test-fixture isolation follow-up: the earlier request-guard test referenced seeded December 27 assignments that now have a pending member request. That request was preserved. The test now creates its own dynamically selected future-date schedules and assignments, keeps the D-3 cutoff enabled, validates availability/preferences/qualifications, and rolls all fixtures back. This removes the shared-row dependency and does not change the existing request.


## 2026-12-19 — exact-head CI and Production security cross-check

- Current PR #340 head at the time of this record: `8e3e825392b19ddcef4e55b18da2d2134e9e23be`, base `main` `15edd1d9fb5c799247616a0521258e34c9d67101`. PR remains open, Draft, mergeable and unmerged; no formal GitHub review submissions are recorded.
- Exact-head CI passed 4/4: Phase 1 run `50487502078`; Staging QA `50487502076`; Production branch validation `50487502068`; Monthly Smart Scheduler `50487502103`. The isolated Staging AI Worker deployment step was skipped by its existing condition.
- The accepted protected Preview is still READY at deployment `dpl_B89ejoLcnzYpon5RbaVteu84Jagv` on `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5`. The comparison from that build to the current PR head contains only the runbook and this inventory; application source/tests/workflows/migrations are unchanged after the accepted Preview.
- Production remains at 56 migration entries through `20261203152737`; no candidate version is present. Staging remains at 117 through `20261218191232`, with candidate migrations 1–14 and 17–18 represented; migrations 15 and 16 are rollback-tested only and not recorded.
- Live Production catalog checks confirm the two availability-removal public RPCs remain authenticated-executable SECURITY DEFINER wrappers, matching current Supabase advisor warnings. Staging's public wrappers are SECURITY INVOKER. The Production remediation migration remains candidate-only.
- The weekly GMS backup reminder is active for Saturdays at 09:00 Asia/Jakarta beginning 2026-12-26. This is a reminder, not a backup: a fresh Production database export and separate Storage-object backup with verifiable checksums and restore procedure remain required.
- Outstanding gates remain full owner sign-off of the 82-path release diff and ordered migration package, a verifiable Production database+Storage backup, last-moment Data API/catalog recheck, acceptable mutex latency/error thresholds, and separate explicit approvals for Production migration, merge to `main`, and Production deployment.
- No Production migration, database change, merge, Production deployment, environment variable change or alias promotion was performed.


## 2026-12-19 — owner-confirmed Production backup and fresh pre-sequence checks

- The owner confirmed in chat that the Production backup is complete. This is owner-confirmed status only; the backup artifact, exact timestamp, checksum, restore rehearsal, and Storage-object coverage were not independently inspected. Confirm the Storage backup is included or export Storage objects separately and record verification details before any Production migration.
- Fresh Production preflight confirms all 15 tables targeted by the candidate scheduling mutex exist. The two new candidate columns `serving_requests.assignment_ids` and `servant_availability.submission_group_id` are absent, as expected before migrations 1 and 2.
- The current Production catalog contains 21 of the 24 function signatures listed in migration `20261210175558`. The three absent signatures are exactly its declared optional signatures. The private/public replacement-bundle functions are introduced by earlier candidate migrations before migration 12; migration 16 depends on the private function, so maintain strict order and verify post-sequence state.
- Production `gms_internal` ACL baseline remains appropriate for private wrappers: anon USAGE denied; authenticated/service_role USAGE granted; anon/authenticated lack CREATE on public. The private grouped-swap request-context table is absent in Production before migration 17.
- Production D-1 auto-confirm cron remains active at `0 17 * * *` UTC; expired-availability cleanup remains active at `15 0 * * *` UTC. Production `pg_net` remains version `0.20.4` in `public`.
- The database `pgrst.db_schemas` GUC is NULL and cannot independently prove the Dashboard Data API schema selection. The earlier owner screenshot showed `gms_internal` unchecked and `net` absent, but a final Dashboard-level recheck is still required immediately before execution.
- The current ledgers remain Staging 117 through `20261218191232` and Production 56 through `20261203152737`. All 18 candidate migration versions remain absent from Production.
- All actions above were read-only; no Production migration, grant, setting, cron, data, merge, deployment or alias change was performed.


## Additional focused finding — 2026-12-23

The grouped same-day swap source and target bundle functions were inconsistent with the declined-assignment behavior already used by personal schedules and replacement requests. A forward-only migration `20261223090000_gms_grouped_swap_declined_assignment_exclusion.sql` and regression fixture now exclude declined rows from both exchange bundles and reject rows that become declined before administrator approval. The Requests client also filters declined source/recipient rows. This change has not yet passed CI or a fresh Preview QA cycle; the prior Preview acceptance applies to the earlier application commit only. Production remains untouched.


## Current release update — 2026-12-23

- **New finding and fix:** focused review found that grouped same-day swap source/recipient bundle creation and revalidation still treated declined assignments as active, unlike personal schedules and replacement requests. Commit `32d7a33c08fc888a7f0a0377398c6e3009bb9dad` adds migration `20261223090000_gms_grouped_swap_declined_assignment_exclusion.sql`, filters declined source/recipient rows in the Requests UI and cross-location validation, and excludes declined rows from active same-day conflict and workload checks. Pending and confirmed rows remain guarded.
- **Regression coverage:** added declined source and recipient assignments to the rollback-only two-to-three grouped swap approval fixture. The Phase 1 Staging SQL job applied the new migration twice, then successfully executed the full approval fixture and rolled the transaction back. Deno, frontend, SQL, Production branch validation and Monthly Smart Scheduler checks all passed on the exact current head.
- **CI runs:** Phase 1 `51235158752`; Staging QA `51235158747`; Production branch validation `51235158792`; Monthly Smart Scheduler `51235158811`.
- **Preview:** the previously accepted Preview is on the earlier application revision `bb32097...`. The new correction still needs one fresh protected Preview and owner QA. No new Preview has been created; separate user approval is required before creating it.
- **Backup:** owner-managed; the owner confirms backups are established. No further evidence request is outstanding.
- **Safety:** PR #340 remains Draft and unmerged. No hosted migration was recorded/applied by this step, no Production data/configuration/Auth/PostgREST/cron change was made, and no Production deployment or alias promotion occurred.

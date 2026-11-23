# Production–Staging migration reconciliation (2026-11-23)

## Scope and safety

This is a read-only Production comparison plus rollback-only Staging regression validation. No Production schema, data, secrets, cron jobs, deployments, or branch protections were changed. No migration was applied during this reconciliation pass.

Projects:
- Production: `zqpmzvhudxprzdfijrtu`
- Staging: `uurgomjrsvzfmcpsnitu`

## Current inventory

| Inventory | Production | Staging |
|---|---:|---:|
| Migration ledger entries | 32 | 48 |
| Public tables | 19 | 19 |
| Public RLS policies | 39 | 39 |
| Public triggers | 32 | 32 |
| Public functions | 42 | 45 |

The source migration directory on this branch contains 35 SQL files. Matching migration names often have different ledger version numbers between environments. The ledger is therefore not a safe replay list.

## Confirmed Staging feature state

The following features are already represented in the Staging migration ledger and their relevant runtime objects are present:
- D-1 automatic assignment confirmation and per-admin notification hardening (ledger versions `20261123081507` and `20261123083654`).
- Atomic same-day assignment group swap.
- Dated Available override of recurring Unavailable.
- Exact-date church/service allowance over recurring Unavailable.
- Special-service schedule flag.
- Schedule-save dated-availability override.

Do not reapply these migrations to Staging merely because their source filename prefixes differ from the Staging ledger versions.

## Production gaps confirmed by live schema inspection

Production is missing:
- `schedules.is_special`.
- `servant_serving_preferences.specific_service_date`.
- `gms_internal.assignment_operation_context`.
- `admin_swap_same_day_assignments(uuid,uuid)`.
- `gms_servant_has_specific_date_service_allowance(uuid,date,uuid,text)`.

The Production D-1 routine and assignment guard are older than Staging. Production currently has the D-1 cron active at `0 17 * * *`, but its function implementation does not yet contain the Staging hardening (including recipient-specific admin notification idempotency and the private D-1 capability context).

## Historical source/runtime discrepancy (resolved)

The original monthly-plan migrations `20261111113446_gms_monthly_schedule_plan_apply.sql` and `20261111114149_gms_monthly_schedule_plan_temp_table_hardening.sql` do not contain special-service behavior. The later `20261123100000_gms_schedule_special_service_flag.sql` is the authoritative source migration for the live Staging function; its function body was compared with the deployed definition and reconciled below.

## Monthly planner source/runtime reconciliation (completed 2026-11-23)

The deployed Staging function `public.admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)` was captured with `pg_get_functiondef` and compared against the later source migration:
- Source: `supabase/migrations/20261123100000_gms_schedule_special_service_flag.sql`
- Staging ledger: version `20261123041156`, name `gms_schedule_special_service_flag`

The function body matches the deployed Staging definition. The only textual differences are declaration formatting and explicit `VOLATILE` in source (PostgreSQL's default volatility, omitted by `pg_get_functiondef`). The earlier base and temp-table-hardening migrations do not contain this complete feature.

The authoritative function supports:
- `new_special` plan slots without a weekend template and on any weekday.
- Explicit `schedules.is_special = true` persistence for special slots.
- Normal weekend-template validation for ordinary `new` slots.
- Proposed-role qualification against `servants.qualified_roles`.
- Additive draft creation only; existing schedules/assignments and confirmation states are preserved.
- `SECURITY DEFINER`, empty `search_path`, owner `postgres`; execute is denied to `anon` and granted to `authenticated` and `service_role`, with the function's internal admin check enforcing authorization.

The existing monthly-plan rollback test already exercised a Friday one-off special service and role qualification, but did not assert that the persisted schedule row had `is_special = true`. The test now explicitly asserts `s.is_special IS TRUE`; the Staging QA workflow also checks for this assertion. No duplicate function migration is needed or has been applied.

## Production promotion blockers — refreshed read-only audit (2026-11-23)

Production and Staging were rechecked after the monthly-planner reconciliation. These queries were read-only.

### Confirmed live differences

| Area | Production | Staging | Release implication |
|---|---|---|---|
| D-1 private context | No `gms_internal.assignment_operation_context` | Exists, RLS enabled, postgres-only | D-1 guard and transaction capability must be promoted as a coordinated unit |
| Assignment update guard | Does not use the private context / D-1 capability | Uses `allow_d1_confirmation` | Production's current guard does not enforce the Staging D-1 manual-confirmation rule |
| D-1 function | `search_path=public`; callable by `service_role` | `search_path=pg_catalog, public`; postgres-only | Production still has the legacy execution ACL and function hardening gap |
| D-1 cron | Active at `0 17 * * *` UTC | Active at `0 17 * * *` UTC | Timing is aligned; preserve the existing cron and do not replay/reschedule blindly |
| Monthly planner | Contains `new_special` handling but no `is_special` persistence | Contains both `new_special` and `is_special` | Production schema/function pair is incomplete for special-service flag persistence |
| Schedule-save RPC | No `is_special` or `specific_service_date` support | Both are supported | Promoting only one of the two later save-function migrations would regress/omit current behavior |
| Same-day swap | RPC absent | RPC exists and uses private transaction context | Requires dependency-aware promotion of function + private context + guards |
| Exact-date allowance helper | Absent | Exists, postgres-only | Exact-date exception behavior cannot be promoted as a standalone function |

### Schema gaps still present in Production

- `public.schedules.is_special` is missing.
- `public.servant_serving_preferences.specific_service_date` is missing.
- `gms_internal.assignment_operation_context` and its two capability fields are missing.

### Security posture

- Production D-1 cron is active, but the underlying function still uses `search_path=public` and allows `service_role` execution. Staging has the tightened postgres-only ACL and restricted search path.
- Production assignment guard does not use `gms_internal.assignment_operation_context`; therefore it does not enforce the same transaction-scoped D-1 capability check as Staging.
- Production security advisor currently reports 12 authenticated-callable SECURITY DEFINER functions, one `pg_net`-in-public warning, leaked-password protection disabled, and an informational RLS-without-policy finding for `public.serving_push_queue`.
- Staging reports 14 authenticated-callable SECURITY DEFINER functions, the expected private-context RLS-without-policy information finding, the same push-queue informational finding, and leaked-password protection disabled. These counts are not themselves a reason to revoke admin RPCs; each function requires intent-aware review.

### Promotion recommendation

**Production is not ready for a blanket migration replay or release.** Migration ledger drift remains material (Production 32 entries, Staging 48; many migration names have different versions). Do not infer unapplied state from filenames alone.

Before any Production change:
1. Build a per-object migration crosswalk using live definitions, columns, triggers, constraints, indexes, cron state, grants, and migration ledger entries.
2. Prepare a reviewed, ordered Production migration bundle for private context bootstrap, D-1 guard/function hardening, special-service schema + monthly planner, dated availability columns/helper, and same-day swap dependencies.
3. Ensure the private context supports both `allow_same_day_swap` and `allow_d1_confirmation`; neither feature may overwrite the other's capability.
4. Reconcile `admin_save_schedule_with_assignments` from the final Staging definition, including the dated-availability override layers, rather than replaying an earlier replacement function.
5. Add rollback-only Production-targeted verification scripts and a pre/post snapshot plan. Test the exact bundle in Staging first.
6. Obtain explicit Production approval before applying any migration or changing cron/function ACLs.

No Production database changes, migration applications, cron changes, deployments, or releases were performed during this audit.

## H-7 migration hazard

`20261121190000_gms_scheduling_experience_overhaul.sql` contains an intermediate H-7 confirmation policy. The later D-1 migrations supersede it. Any Production migration plan must apply the D-1 base and hardening in the correct order and verify the final guard, function ACL, and cron state. Do not promote the H-7 migration in isolation.

## Rollback-only Staging regression results

Executed against Staging from the approved reconciliation branch:
- `assignment_confirmation_d1_policy.sql` — passed.
- `dated_availability_exception.sql` — passed.
- `specific_service_date_availability_override.sql` — passed.
- `same_day_assignment_group_swap.sql` — passed.
- `monthly_schedule_plan_apply.sql` — passed.

Each test is wrapped in `BEGIN` / `ROLLBACK`; the tests create temporary fixtures within the transaction and leave no persistent test records. The SQL runner returned no result rows and no errors for each test.

## Recommended next sequence (not yet authorized for Production)

1. Capture the exact deployed Staging monthly-plan function and compare it with source and tests.
2. Build a dependency-ordered Production migration batch using idempotent schema guards and reviewed function definitions.
3. Preserve the existing D-1 cron schedule; validate the function, trigger guard, private context privileges, and per-admin event keys together.
4. Test the complete proposed batch in Staging, including monthly-plan special services, exact-date overrides, same-day group swaps, and security regression tests.
5. Re-run schema/function/ACL/advisor comparisons.
6. Present the Production SQL batch for a separate explicit approval.

No Production migration or deployment is authorized by this document.


## Full source migration crosswalk and runtime function audit (completed 2026-11-23)

A fresh inventory was taken from the PR head `9db62e601a2e335f3d9b14d4154e6a819dd5c77a`:
- Source migration files: 35.
- Production migration ledger: 32 entries.
- Staging migration ledger: 48 entries.
- Migration name/version drift is extensive; 23 matching migration names have different ledger versions. Several source migrations have already landed under alternate Staging versions, while other Staging runtime objects have no exact source-ledger provenance. Neither ledger can be treated as a replay list.

### Key crosswalk entries

| Capability | Source migration(s) | Staging ledger / runtime | Production status |
|---|---|---|---|
| D-1 confirmation base + hardening | `20261123081507...`, `20261123083654...` | `20261123081507`, `20261123083654`; live definitions match the canonical source function bodies | Legacy D-1 function/guard/ACL; no private context |
| Special-service planner | `20261123100000...` | ledger `20261123041156`; live planner matches source | Missing `schedules.is_special`; planner does not persist the flag |
| Dated Available exception | `20261122164000...` | ledger `20261122163046`; live matcher includes the date-specific Available override | Missing behavior in the helper/guard chain |
| Exact-date church/service allowance | `20261122171000...` | ledger `20261122175958`; helper and patched RPCs exist | Missing `specific_service_date` column and helper |
| Same-day group swap | `20261122160000...` followed by `20261122171000...` | ledger `20261122162615`; final live RPC includes later dated-availability checks | RPC absent |
| Final schedule-save behavior | `20261123120000...` followed by `20261123121000...` | runtime definition matches the final `20261123121000` source body | Production has an older implementation |
| Legacy H-7 transition | `20261121190000...` | superseded by D-1 migrations | Must not be replayed alone |

The `specific_service_date` column exists in Staging but is not created by the currently identified exact-date helper migration. Its schema provenance therefore remains unresolved in source history. A production bundle must include an explicit, reviewed, idempotent column addition and verify any required validation constraints before creating the helper.

### Runtime definition and ACL comparisons

- Staging `guard_servant_assignment_update()` and `auto_confirm_d1_assignments()` match the canonical D-1 migration function bodies after PostgreSQL formatting normalization. Production definitions are older.
- Staging `admin_save_schedule_with_assignments(uuid,jsonb,jsonb)` matches the final dated-availability override source migration after formatting normalization. Production does not.
- The final Staging same-day swap RPC is the result of the base group-swap migration plus the subsequent exact-date override patch; the base migration alone is not the final function definition.
- Staging `admin_publish_schedules_grouped` and `admin_replace_generated_weekend_schedules` each contain an additional exact-date allowance predicate absent in Production. The current source chain patches these functions; do not copy only their earlier base definitions.
- `admin_bulk_assignments_grouped(jsonb,text)` has identical function hash in Production and Staging.
- Staging also has `admin_replace_weekend_schedules_atomic(jsonb)`, but the current frontend persistence path calls `admin_replace_generated_weekend_schedules(jsonb)`. The extra atomic RPC has no confirmed frontend call site and is excluded from the proposed Production scope until its product purpose is verified.
- D-1 function in Staging is postgres-owned, has restricted `search_path`, and is executable only by postgres. Production's legacy D-1 function still has `search_path=public` and an additional `service_role` execute grant. The existing Production cron is already correct at `0 17 * * *`; preserve it rather than rescheduling it.
- The existing 30-second push polling cadence is intentionally outside this reconciliation and must not be changed.

### Release bundle decision

**A Production SQL bundle is not yet safe to publish or apply.** The current migration files contain the right ordered ingredients for several features, but some live Staging definitions are composite results of later patch migrations, and the exact-date column's schema provenance is missing. Replaying the individual files in isolation could install an earlier implementation or fail on missing prerequisites.

The next safe source-preparation step is to create a single, reviewed, idempotent promotion migration from the final Staging function definitions and explicit schema prerequisites, with:
1. `schedules.is_special boolean NOT NULL DEFAULT false`;
2. `servant_serving_preferences.specific_service_date date` (plus any verified constraint/index requirement);
3. the private `gms_internal.assignment_operation_context` table with only the required `allow_same_day_swap` and `allow_d1_confirmation` capabilities, RLS enabled, postgres ownership and no API-role grants;
4. final D-1 guard/function definitions and least-privilege ACLs, preserving the existing cron schedule;
5. the final matcher, exact-date helper, assignment preference guard, schedule-save, monthly planner, group-swap, grouped-publish and generated-weekend-replace definitions, including the final exact-date predicates;
6. explicit owner, search-path and EXECUTE ACL statements for every SECURITY DEFINER function;
7. rollback-only tests for D-1, special services, date overrides, same-day group swap and schedule replacement.

That promotion migration must be run in Staging first and its generated migration version added to source history. It is not safe to infer a source filename/version from the current ledger. No Production approval is implied.

## Final CI and branch state (2026-11-23)

All four relevant GitHub Actions runs completed successfully on head `9db62e601a2e335f3d9b14d4154e6a819dd5c77a`:
- Staging QA validation: Deno, frontend and SQL regression source checks passed.
- Monthly Smart Scheduler validation: Deno and frontend build passed; isolated Staging AI Worker deployment was skipped.
- Production branch validation: build passed.
- Phase 1 full validation: frontend, Staging SQL and full Deno suite passed.

PR #59 remains open and draft, mergeable, and unmerged. No merge, Production mutation, deployment, cron change or new branch was performed during this continuation.


## Consolidated promotion bundle applied and verified in Staging (2026-11-23)

Created source migration:
`supabase/migrations/20261123092506_gms_production_parity_promotion_bundle_20261123.sql`

Applied to Staging only; ledger version: `20261123092506`.

The bundle is built from the ten verified final Staging function definitions:
- exact-date allowance helper and dated availability matcher;
- assignment preference trigger guard and servant assignment update guard;
- same-day assignment group swap;
- schedule-save RPC;
- monthly schedule plan RPC;
- grouped publish RPC and generated weekend schedule replacement RPC;
- D-1 automatic confirmation function.

Schema and security prerequisites included:
- `schedules.is_special boolean NOT NULL DEFAULT false`;
- `servant_serving_preferences.specific_service_date date`, plus the specific-date rule-type and validation constraints;
- postgres-owned private `gms_internal.assignment_operation_context` with both `allow_same_day_swap` and `allow_d1_confirmation`, RLS enabled and no API-role grants;
- explicit postgres ownership and function ACLs matching verified Staging behavior.

The migration has fail-closed preflight checks for required scheduling helpers, the active D-1 cron at `0 17 * * *`, and absence of an active H-7 cron. It does not reschedule cron, alter the 30-second push polling cadence, change Edge Functions, or modify Production.

### Staging verification

- The complete promotion SQL was executed in a transaction and rolled back as an idempotency/syntax dry run.
- The migration was then applied successfully through the migration mechanism; Staging ledger records `20261123092506`.
- Post-apply function hashes, owners, SECURITY DEFINER status, search paths and ACLs match the captured final Staging definitions.
- The D-1 cron remains active at `0 17 * * *`; the D-1 function is not executable by anon, authenticated or service_role.
- The private context table is postgres-owned, RLS-enabled, and readable only by postgres.
- No routine references the retired `allow_h7_confirmation` capability; the private context table now contains only the two active capabilities.
- All five rollback-only integration suites executed successfully after the promotion: D-1 confirmation, dated Available exception, exact-date church/service allowance, same-day group swap, and monthly schedule plan (including special-service persistence).
- Security advisor results show no new finding category. Existing informational RLS-without-policy findings on the private context and push queue, existing authenticated SECURITY DEFINER RPC warnings, and leaked-password protection warning remain documented; these were not indiscriminately changed.

### Source and workflow follow-up

- The exact applied migration was added to this PR branch and its SQL function-definition terminators were verified with a successful rollback-only execution.
- Staging QA workflow now checks the bundle's D-1 guard, both transaction capabilities, both schema columns, and all ten function definition terminators.
- This migration has only been applied to Staging. Production remains unchanged and requires a separate explicit release approval after the final PR review.


## Final Production-readiness review — additional matcher and provenance findings (2026-11-23)

### Exact-date preference matcher gap corrected

The deeper function-by-function comparison found that Production's `gms_servant_matches_preferences(...)` was still the legacy implementation. The first parity bundle replaced its calling trigger guard but did not replace this helper, so exact-date allowance evaluation would still be wrong in Production.

Corrective action:
- Added `supabase/migrations/20261123093553_gms_harden_exact_date_preference_matcher.sql` as a separate follow-up migration; the already-applied `20261123092506` migration was kept immutable.
- Applied the follow-up to Staging; ledger version `20261123093553` matches the source filename.
- Verified helper owner postgres, SECURITY DEFINER, restricted `search_path=pg_catalog, public`, ACL postgres only; anon/authenticated/service_role EXECUTE checks are all false.
- Re-ran all five rollback-only integration suites after the helper update; all executed successfully.
- Staging QA workflow now checks the matcher migration and the rollback artifact.

### Production rollback artifact and runbook

- Added `docs/release/PRODUCTION_PARITY_ROLLBACK_2026-11-23.sql`, generated from nine pre-promotion Production function definitions and their actual ACLs. It restores those definitions and drops the two routines absent before promotion. It intentionally retains additive columns/context to avoid data loss.
- The rollback script passed a rollback-only execution against Staging; it did not leave changes.
- Added `docs/release/PRODUCTION_PARITY_RELEASE_RUNBOOK_2026-11-23.md` with exact migration order, read-only preflight/postflight, execution gates, backup/PITR requirements and rollback steps.

### New blocking issue: untracked Staging migration ledger entry

Staging's migration ledger contains version `20261123091740`, name `gms_production_parity_release_bundle_20261123`. No matching SQL file exists in the PR branch; GitHub code and commit search did not locate it. Supabase's migration listing exposes only version/name, not the original SQL body.

This is an unresolved source-history gap. Do not guess or fabricate the migration file, and do not promote to Production until the original source is recovered or the migration's effects are independently reconstructed and reviewed.

### Backup/PITR verification limitation

The available Supabase project connector does not expose Production backup/PITR status. The runbook therefore makes dashboard confirmation of the latest successful backup, PITR recovery window and restore operator a mandatory pre-release gate. Backup status has not been claimed as verified.

### Current release boundary

- Production remains unchanged; read-only audit still confirms the two schema columns and private context table are absent there.
- Existing Production D-1 cron remains active at `0 17 * * *`.
- No merge, Production migration, cron change, Edge Function deploy or Vercel deployment.
- PR #59 remains draft pending review and resolution of the missing Staging migration provenance.


## Recovery of the previously missing Staging migration source

The ledger row for `20261123091740 / gms_production_parity_release_bundle_20261123` was queried directly from `supabase_migrations.schema_migrations`. Unlike the summary migration listing, the ledger row contains a `statements` array. Its original SQL was recovered from that array and committed verbatim at:

`supabase/migrations/20261123091740_gms_production_parity_release_bundle_20261123.sql`

The recovered SQL contains ten `CREATE OR REPLACE FUNCTION` definitions and the private context bootstrap, including D-1 confirmation, exact-date helper, assignment guards, schedule-save, monthly planner, group swap, grouped publish and generated-weekend replacement. The source file now matches the ledger version/name. It is not a guessed reconstruction.

The Production release runbook now specifies the three Staging-applied migrations in ledger order: `20261123091740`, `20261123092506`, then `20261123093553`. The later migrations remain necessary because they add the subsequent parity hardening and final exact-date preference matcher. This resolves the missing-source hold; backup/PITR verification and separate release approval remain outstanding.


## Chronological addendum — post-promotion live audit (2026-11-23)

This addendum supersedes earlier point-in-time statements in this document that Production was still missing the parity objects or had not yet received the four approved parity migrations. Those earlier sections record the pre-promotion snapshot and remain as historical audit evidence; they are not the current state. The earlier statement that PR #59 remained a draft is also historical: PR #59 was subsequently approved and squash-merged into `develop` (merge commit `0e9e565031157fc787706df7566b3b365ea7e117`).

### Current verified database state

A subsequent read-only audit of the live Production and Staging projects confirmed:

- Production migration ledger: 36 entries; Staging: 52 entries.
- The four parity / private-wrapper migrations are present in Production under runtime ledger versions `20261123095415`, `20261123095454`, `20261123095613`, and `20261123100748`. Staging records the private-wrapper migration at `20261123100704`.
- Both environments contain `schedules.is_special`, `servant_serving_preferences.specific_service_date`, and the postgres-owned, RLS-enabled `gms_internal.assignment_operation_context` table with both capability columns.
- The existing D-1 cron remains active at `0 17 * * *` in both environments; no active H-7 cron was found.
- Both environments have zero authenticated-callable SECURITY DEFINER functions in `public`. Public RPC entry points are SECURITY INVOKER wrappers; anonymous execution is denied. The private context table has no authenticated or service-role table privileges.
- No additional Production migration, cron change, secret change, Edge Function deployment, Vercel deployment, or Cloudflare deployment was performed during this later audit.

### Remaining Production / Staging functional drift

The function `gms_internal.admin_link_servant_account` still differs:

- Staging transfers the temporary duplicate servant's self-service data, deletes that duplicate row, and writes a `MERGE_SERVANT_ROW` audit entry.
- Production currently deactivates the duplicate row but does not delete it or write the merge audit entry.
- Staging contains migration `gms_remove_merged_servant_row` (ledger version `20261119154523`); Production does not contain that ledger entry.

This is a separate database reconciliation item. Do not apply or replay that migration as part of the source-code promotion. Review its exact SQL, effects, rollback/data-retention implications, and obtain separate explicit Production approval before any application.

### Security-advisor notes and release boundary

The latest advisor review reports informational RLS-without-policy notices for the private transaction-context table and service-role push queue, the existing non-relocatable `pg_net`-in-`public` warning, and leaked-password protection disabled as a documented plan limitation. No authenticated-callable public SECURITY DEFINER finding remains.

The database parity migration sequence is therefore no longer the earlier pre-promotion state described in the historical sections above. The remaining servant-account function/migration drift is not resolved by PR #60 and must remain a separately approved database task. PR #60 is still a draft source-promotion PR; this addendum does not authorize merging it or deploying the application.


## Additional servant-merge data-retention review — 2026-11-23

A follow-up read-only review recovered the exact Staging migration statement for ledger entry `20261119154523 / gms_remove_merged_servant_row` and compared the live private function definitions and foreign keys in both environments.

### Confirmed implementation difference

- Production `gms_internal.admin_link_servant_account(uuid,uuid,text)` transfers `servant_availability`, `servant_availability_rules`, and `servant_serving_preferences`, then deactivates the duplicate servant row and clears its `auth_user_id`.
- Staging transfers those same three data sets, deletes the duplicate servant row, and records a `MERGE_SERVANT_ROW` audit event containing the old row snapshot and canonical target ID.
- Both public RPCs are `SECURITY INVOKER` wrappers; the differing implementation is in the private `gms_internal` function. The reconciliation must update the private implementation after wrapper hardening and must not recreate a public `SECURITY DEFINER` function.

### Newly identified data-retention hazard

The duplicate-row delete is not yet safe to promote unchanged:

- `public.servant_location_roles.servant_id` references `public.servants(id)` with `ON DELETE CASCADE`.
- The recovered Staging function does not transfer or explicitly reject `servant_location_roles` rows for the source servant.
- It also does not merge or explicitly reject the source servant's `qualified_roles` array.
- Consequently, deleting a duplicate row can silently discard location-specific role qualifications. The role-qualification table is present in both environments and has a uniqueness key on `(servant_id, location_id, role)`.

The function already checks for assignment history, serving-request references, duplicate dated availability and conflicting recurring rules before transferring the three self-service data sets. Those guards are useful but do not cover the qualification data described above.

### Required remediation before any migration application

1. Preserve source qualifications by merging them into the target with explicit conflict-safe semantics, or fail closed if any source qualification conflicts or cannot be transferred.
2. Reconcile the legacy `qualified_roles` array with the location-specific qualification rows; do not silently drop either representation.
3. Verify every foreign-key reference to the source row and distinguish data that must be migrated from historical references that must block deletion.
4. Add rollback-only SQL tests covering source-only qualifications, target-only qualifications, identical duplicates, conflicting qualifications, and the existing assignment/request/availability guards.
5. Confirm audit rows preserve the deleted source snapshot and target linkage.
6. Test the corrected private implementation in Staging, compare its owner/search path/ACLs, and verify the public wrapper remains `SECURITY INVOKER`.

This finding is based on read-only schema/function inspection. No rows, functions, migrations, or permissions were changed in either database. Do not apply the historical Staging migration to Production as-is. A corrected follow-up requires its own reviewed source migration and separate explicit Production approval.


## Qualification-preserving account-merge remediation — 2026-11-23

The follow-up implementation and rollback-only regression coverage are now included in PR #61:

- Migration: `20261123130000_gms_merge_servant_qualifications_safely.sql`.
- Regression test: `supabase/tests/servant_account_qualification_merge.sql`.

The migration replaces only `gms_internal.admin_link_servant_account(uuid,uuid,text)`. It does not recreate or alter the public RPC wrapper. `CREATE OR REPLACE FUNCTION` preserves the existing private function owner and ACL; the migration explicitly retains the pinned `pg_catalog, public, pg_temp` search path.

Qualification merge semantics are intentionally additive and non-widening:

- Source-only `servant_location_roles` tuples are copied to the canonical target.
- Identical source/target tuples are deduplicated with the target row retained.
- Different positive role qualifications at the same church are both preserved; neither is treated as a destructive conflict.
- The legacy `qualified_roles` arrays are unioned with each other and with the resulting location-specific role set. Legacy-only values remain in the compatibility array; they are not expanded to every church, which would incorrectly widen church-specific permissions.
- Existing assignment and serving-request history guards remain blocking. Availability, recurring rules, serving preferences and church-specific qualifications are transferred before deletion. Any future unhandled FK still causes the delete to fail closed.

The rollback-only test covers source-only, target-only, identical and differing/additive qualification cases; verifies the audit snapshot and target link; inventories all eight current foreign keys; and asserts the private owner/search path/ACL plus the public SECURITY INVOKER boundary.

No Staging or Production database has been changed by adding these files to PR #61. The test is not yet reported as executed. Staging application and rollback-only execution remain the next validation step; Production remains separately gated and untouched.


### Staging validation result — 2026-11-23

The corrected migration was applied to Staging as ledger entry `20261123105903 / gms_merge_servant_qualifications_safely`. The rollback-only qualification regression script then completed successfully.

The first test attempt correctly stopped before any merge because Staging has no linked servant account without assignment/request history. The test was revised to use an existing unlinked servant auth profile, create a synthetic member profile inside the transaction, reuse its profile-triggered temporary servant row, and roll the entire scenario back. The revised script passed all five qualification cases and the wrapper/ACL/FK assertions. A follow-up query confirmed zero test-named source servant rows remained.

Post-application metadata verification confirmed:
- Private implementation owner remains `postgres`.
- Private implementation remains `SECURITY DEFINER` with `search_path=pg_catalog, public, pg_temp`.
- Private ACL remains `postgres, authenticated, service_role`; anonymous execute is false.
- Public wrapper remains `SECURITY INVOKER`; anonymous execute is false and authenticated execute is true.

This validates the migration on Staging only. Production remains unchanged and separately gated. GitHub Actions for the current PR head are still running; their final results are recorded separately when complete.

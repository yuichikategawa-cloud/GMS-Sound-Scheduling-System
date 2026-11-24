# GMS Production parity release runbook — 2026-11-23

## Release status

**COMPLETED — Production database parity and privileged-RPC hardening have been applied and verified.**

This runbook prepares the limited scheduling/D-1 parity promotion. It does not declare full Production/Staging schema or function parity.

Projects:
- Production: `zqpmzvhudxprzdfijrtu`
- Staging: `uurgomjrsvzfmcpsnitu`

## Source migrations, exact order

1. `supabase/migrations/20261123091740_gms_production_parity_release_bundle_20261123.sql`
   - Original applied Staging migration source recovered verbatim from `supabase_migrations.schema_migrations.statements` (record created by `yuichikategawa@gmail.com`); its ledger version/name are `20261123091740 / gms_production_parity_release_bundle_20261123`.
   - Defines the D-1 guard/function, availability matcher, assignment preference guard, same-day swap, schedule-save, monthly planner, grouped publish and generated-weekend replacement functions, and bootstraps the private transaction context.

2. `supabase/migrations/20261123092506_gms_production_parity_promotion_bundle_20261123.sql`
   - Adds `schedules.is_special`, `servant_serving_preferences.specific_service_date`, the exact-date rule constraints, and private transaction context.
   - Promotes the final D-1 guard/function, availability-rule matcher, assignment preference trigger guard, same-day group swap, schedule save, monthly planner, grouped publish, and generated-weekend replacement functions.
   - Preflight requires the existing active D-1 cron at `0 17 * * *` and refuses an active H-7 cron. It does not reschedule cron or touch push polling/Edge Functions.

3. `supabase/migrations/20261123093553_gms_harden_exact_date_preference_matcher.sql`
   - Promotes `gms_servant_matches_preferences(...)` to the final exact-date-aware implementation.
   - Removes the Production-only `service_role` EXECUTE grant; only postgres may execute this SECURITY DEFINER helper directly.

4. `supabase/migrations/20261123103000_gms_private_definer_rpc_wrappers.sql`
   - Moves 13 authenticated-callable privileged RPC implementations into the private `gms_internal` schema in Production; Staging additionally has the Staging-only legacy atomic weekend replacement RPC.
   - Recreates the existing public RPC signatures as `SECURITY INVOKER` SQL wrappers, preserving default arguments and the reviewed authenticated/service-role ACLs.
   - Pins the private implementation search paths, preserves function ownership/ACLs, denies anonymous execution, and reloads the PostgREST schema cache.

The three parity migrations and the private RPC wrapper migration have been applied to both environments. The new wrapper migration passed rollback-only structural SQL regression in Staging and Production; an authenticated non-admin smoke test returned `is_admin() = false` and was rejected by the monthly-plan admin guard in both environments.

## Migration provenance resolved

The missing Staging ledger source for version `20261123091740` has been recovered from the database's `statements` array and committed at the exact matching filename. Its ten function definitions and private-context schema bootstrap were inspected. The later `20261123092506` and `20261123093553` migrations remain in the sequence because they contain the subsequent parity-bundle hardening and final exact-date matcher correction. The three migration ledger entries are present in Staging in this order.

## Pre-release backup and recovery gate

The Supabase project connector does not expose backup/PITR status. The user confirmed a manual Production backup was completed before promotion. Its timestamp and PITR recoverable window were not independently readable through the connector. The release record should include the dashboard backup timestamp and PITR status. Before future destructive changes, the release operator must open the Production Supabase dashboard and:
1. Confirm the latest successful database backup and record its timestamp.
2. Confirm whether Point-in-Time Recovery (PITR) is enabled and record the recoverable time window.
3. Confirm an approved restore operator and maintenance window.
4. Export/save the current Production migration ledger and the pre-release function definitions/ACLs.

If no recent usable backup exists, or PITR is unavailable and the restore point is unacceptable, stop the release.

## Read-only Production preflight

Run immediately before the release and compare with the saved pre-release snapshot:

```sql
select jobname, schedule, command, active, username
from cron.job
where jobname in ('gms-auto-confirm-d1', 'gms-auto-confirm-h7');

select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and ((table_name = 'schedules' and column_name = 'is_special')
    or (table_name = 'servant_serving_preferences' and column_name = 'specific_service_date'));

select to_regprocedure('public.is_admin()') as is_admin,
       to_regprocedure('public.gms_lock_assignment_conflict_keys(uuid,date,uuid,date)') as conflict_lock,
       to_regprocedure('public.gms_lock_availability_servants(uuid,uuid)') as availability_lock;

select n.nspname, p.oid::regprocedure, pg_get_userbyid(p.proowner) as owner,
       p.prosecdef, p.proconfig, p.proacl
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('auto_confirm_d1_assignments',
    'guard_servant_assignment_update', 'gms_guard_assignment_preferences',
    'gms_servant_matches_preferences', 'admin_save_schedule_with_assignments',
    'admin_apply_monthly_schedule_plan', 'admin_publish_schedules_grouped',
    'admin_replace_generated_weekend_schedules');
```

Expected current Production facts at audit time:
- Active D-1 cron: `gms-auto-confirm-d1`, `0 17 * * *`, postgres.
- No active H-7 cron.
- `schedules.is_special` and `servant_serving_preferences.specific_service_date` are absent.
- `gms_internal.assignment_operation_context` is absent.
- Existing Production D-1 routine is legacy and has a `service_role` EXECUTE grant; the migration hardens it without changing the cron schedule.

If any preflight differs, stop and reconcile before executing.

## Execution sequence — completed 2026-11-23

1. User confirmed a manual Production backup.
2. Re-ran the read-only Production preflight; the two feature columns and private context were absent, the existing D-1 cron was correct, and no promotion migrations were present.
3. Applied the three parity migrations in order, then the private privileged-RPC wrapper migration.
4. Verified the Production migration ledger records all four migrations. Supabase assigned runtime versions `20261123095415`, `20261123095454`, `20261123095613`, and `20261123100748`; Staging recorded the wrapper migration as `20261123100704`. These differ from the source filename prefixes because the migration tool generated execution timestamps. Match by migration name and verify the ledger before any future replay.
5. Ran the wrapper structural regression in both environments and a non-admin authorization smoke test in both environments; both passed.
6. Rechecked security advisors and database ACLs. The 13 Production authenticated-callable SECURITY DEFINER warnings were eliminated by moving the privileged implementations into `gms_internal`; public RPCs are now invoker wrappers. Staging has 14 private implementations because it also contains the Staging-only legacy atomic weekend replacement RPC.
7. Application deployment, Vercel, Cloudflare Worker, and PR merge remain separate and were not performed.

## Read-only postflight

- Both new migration versions appear once in the Production ledger.
- Both columns exist with expected types/default/nullability.
- The private context table is postgres-owned, RLS-enabled, and grants no table privileges to PUBLIC, anon, authenticated or service_role. `authenticated` and `service_role` have schema USAGE on `gms_internal` so the SECURITY INVOKER public wrappers can resolve the private implementations; schema USAGE does not grant table access.
- D-1 cron remains active at `0 17 * * *`; no H-7 cron is active.
- D-1 function is postgres-owned, has a restricted search path, and is not executable by anon/authenticated/service_role.
- Preference matcher is postgres-owned SECURITY DEFINER with restricted search path and no API-role EXECUTE grants.
- 13 public RPCs are SECURITY INVOKER wrappers; their private `gms_internal` implementations retain the reviewed authorization checks and required authenticated/service-role execute rights. No anon execution is granted.
- Both environments have zero authenticated-callable SECURITY DEFINER functions in `public` after the wrapper migration.
- No push cron cadence or Edge Function changed.

## Rollback

The companion file `docs/release/PRODUCTION_PARITY_ROLLBACK_2026-11-23.sql` restores the nine pre-release Production function definitions and ACLs and drops the two newly introduced functions that did not previously exist.

The rollback intentionally retains additive columns, constraints and the private context table so data created after release is not discarded. It leaves the existing D-1 cron unchanged. If the schema itself must be reverted, do not drop columns after application writes have begun; use the approved Supabase backup/PITR recovery procedure and assess data-loss implications first.

## Remaining security-advisor items and out of scope

- `gms_internal.assignment_operation_context` and `public.serving_push_queue` are intentionally RLS-enabled with no policies; anon/authenticated have no table privileges. `authenticated` and `service_role` have schema USAGE on `gms_internal` only so invoker wrappers can resolve private RPCs; the context table itself remains postgres-only. `serving_push_queue` is service-role only.
- Production reports `pg_net` installed in `public`, while Staging reports its extension namespace as `extensions`. The installed `pg_net` 0.20.4 is non-relocatable; moving it would require extension replacement/reinstallation and is not a safe in-place change. Leave it unchanged pending a planned extension maintenance operation.
- Both environments report Supabase Auth leaked-password protection disabled. This is an Auth project setting, not a SQL ACL. The user confirmed this is a Supabase Pro-only feature and is unavailable on the current plan; treat it as a documented plan limitation, not a release action. Reassess only if the subscription changes. Do not block this release on enabling it.
- No Vercel deployment, Cloudflare Worker deployment, PR merge or branch protection change has been performed.
- `admin_replace_weekend_schedules_atomic(jsonb)` remains Staging-only and excluded because the active frontend path uses `admin_replace_generated_weekend_schedules(jsonb)`; do not promote it without confirming a product call site.
- This is not a blanket reconciliation of all 27 differing public function hashes or all migration-ledger drift.


## Current release audit addendum — 2026-11-23 (post-promotion verification)

This addendum supersedes the earlier pre-promotion "Expected current Production facts at audit time" list for present-day readiness checks. The earlier list records the state before the four parity migrations were applied; it must not be interpreted as the current Production state.

### Live Production/Staging object crosswalk

Read-only queries were run against both project IDs listed above. The following scoped objects currently match between Production and Staging by `md5(pg_get_functiondef(...))`, security mode, search path, and ACL:

- `schedules.is_special`: boolean, NOT NULL, default false.
- `servant_serving_preferences.specific_service_date`: nullable date.
- `gms_internal.assignment_operation_context`: present in both.
- D-1 confirmation routine and assignment-update guard.
- Availability rule matcher and exact-date allowance helper.
- Assignment preference guard and serving-preference matcher.
- Public invoker wrappers and private implementations for schedule save, monthly plan, grouped publish, generated weekend replacement, and same-day assignment swap.

Both environments report the active `gms-auto-confirm-d1` cron at `0 17 * * *`; no active `gms-auto-confirm-h7` job was returned. The inspected public wrappers are `SECURITY INVOKER`; the corresponding private implementations are in `gms_internal`. This is a scoped object crosswalk, not a claim that every schema object or function in the two projects is identical.

### Current migration-ledger inventory

The current connector inventory returned 55 Staging ledger entries and 37 Production entries. Do not replay by filename or raw count. Match by migration name and inspect the live objects before any action.

The following migration names are present in Production with runtime ledger versions:
- `gms_production_parity_release_bundle_20261123`: `20261123095415`
- `gms_production_parity_promotion_bundle_20261123`: `20261123095454`
- `gms_harden_exact_date_preference_matcher`: `20261123095613`
- `gms_private_definer_rpc_wrappers`: `20261123100748`
- `gms_merge_servant_qualifications_safely`: `20261123112154`

Staging records the same migration names with different runtime versions for some entries. The two newer servant-management migrations remain Staging-only:
- `gms_admin_merge_servant_records`: Staging version `20261123165915`; not present in Production.
- `admin_delete_inactive_servant`: Staging version `20261123171005`; not present in Production.

The corresponding public invoker RPCs and private implementations for merge and inactive-servant deletion exist in Staging but were not found in Production. The related frontend work is present in the current develop tree. Therefore, do not deploy the current develop frontend to Production until the two RPC migrations have been separately reviewed, tested against Production-compatible schema, and approved, or the UI is explicitly gated so it cannot call missing RPCs.

### Branch history reconciliation

At the start of this audit:
- `main`: `e1432933b4d30af1f2b9fc9761fb63c4f3a2c250`
- `develop`: `0ce2be099209d02dfb1aabbbea0f3e47b384e2cb`
- GitHub reported nine main-only commits and 517 develop-only commits relative to the old common ancestor.

A recursive Git tree comparison was performed for both tips (neither tree response was truncated):
- No file exists only in main.
- Four files exist only in develop: the two servant-management migrations and their two SQL regression files.
- Five files differ in content: `src/App.tsx`, the servant information panel, servant actions hook, servant management service, and its test. These are the newer develop-side servant-management changes.
- The historical main-only commits' file content is therefore represented in the current develop tree; main has no unique file content that needs to overwrite develop.

A two-parent merge commit was created with the unchanged develop tree and main as its second parent. Directly updating protected `develop` was rejected because branch changes must go through a pull request. The merge commit is held on `chore/reconcile-main-history-production-audit`; the accompanying pull request is intended to bring the ancestry reconciliation and this audit addendum into develop without changing the application source tree. Do not bypass branch protection.

### Remaining release gates

- Run and inspect all required checks on the reconciliation pull request and confirm its resulting tree is unchanged except for this documentation addendum.
- Complete full integration coverage for servant merge and inactive-servant deletion, including realistic rollback-only fixtures and preserved assignment IDs/confirmation state, qualifications, audit records, linked accounts, and blocker cases.
- Prepare and review a Production-compatible ordered migration plan for those two RPCs; do not apply either migration as part of this documentation/history reconciliation.
- Build a Preview for the exact final release commit and complete browser/functional QA.
- Re-run the read-only Production preflight immediately before any separately approved migration or deployment.
- Backup/PITR timestamp and recovery window still require dashboard confirmation; the connector cannot independently verify them.
- No Production database, secrets, cron, Vercel deployment, or Cloudflare Worker was changed during this audit.

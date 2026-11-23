# GMS Production parity release runbook — 2026-11-23

## Release status

**HOLD — not approved for Production execution.**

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

Both migrations have been applied successfully in Staging. The bundle and follow-up each passed a transaction rollback dry run; all five existing rollback-only integration suites passed again after the follow-up.

## Migration provenance resolved

The missing Staging ledger source for version `20261123091740` has been recovered from the database's `statements` array and committed at the exact matching filename. Its ten function definitions and private-context schema bootstrap were inspected. The later `20261123092506` and `20261123093553` migrations remain in the sequence because they contain the subsequent parity-bundle hardening and final exact-date matcher correction. The three migration ledger entries are present in Staging in this order.

## Pre-release backup and recovery gate

The Supabase project connector does not expose backup/PITR status. Before execution, the release operator must open the Production Supabase dashboard and:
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

## Execution sequence — only after explicit release approval

1. Confirm PR #59 is reviewed and its head matches the approved SHA.
2. Confirm backup/PITR gate and freeze schedule/availability editing during the maintenance window.
3. Re-run the read-only Production preflight.
4. Apply migrations 1, 2 and 3 in the exact order above using the Supabase migration mechanism. Do not run them through an ad-hoc SQL Editor if that would leave the migration ledger untracked.
5. Verify each migration ledger entry after its individual apply; stop immediately on any error or unexpected object definition.
6. Run the read-only postflight checks below. Rollback-only integration suites may be run only if explicitly included in the approved Production change window.
7. Keep application deployment separate. No Vercel deployment is part of this database promotion.

## Read-only postflight

- Both new migration versions appear once in the Production ledger.
- Both columns exist with expected types/default/nullability.
- The private context table is postgres-owned, RLS-enabled, and grants no schema/table access to PUBLIC, anon, authenticated or service_role.
- D-1 cron remains active at `0 17 * * *`; no H-7 cron is active.
- D-1 function is postgres-owned, has a restricted search path, and is not executable by anon/authenticated/service_role.
- Preference matcher is postgres-owned SECURITY DEFINER with restricted search path and no API-role EXECUTE grants.
- Admin RPC ACLs match the reviewed Staging ACLs; do not blanket-revoke intentional authenticated admin RPC access.
- No push cron cadence or Edge Function changed.

## Rollback

The companion file `docs/release/PRODUCTION_PARITY_ROLLBACK_2026-11-23.sql` restores the nine pre-release Production function definitions and ACLs and drops the two newly introduced functions that did not previously exist.

The rollback intentionally retains additive columns, constraints and the private context table so data created after release is not discarded. It leaves the existing D-1 cron unchanged. If the schema itself must be reverted, do not drop columns after application writes have begun; use the approved Supabase backup/PITR recovery procedure and assess data-loss implications first.

## Out of scope

- No Production migration, database mutation, cron change, Edge Function deploy, Vercel deploy, PR merge or branch protection change has been performed.
- `admin_replace_weekend_schedules_atomic(jsonb)` remains Staging-only and excluded because the active frontend path uses `admin_replace_generated_weekend_schedules(jsonb)`; do not promote it without confirming a product call site.
- This is not a blanket reconciliation of all 27 differing public function hashes or all migration-ledger drift.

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

The source migration directory on this branch contains 34 SQL files. Matching migration names often have different ledger version numbers between environments. The ledger is therefore not a safe replay list.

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

## Important source/runtime discrepancy

The deployed Staging `admin_apply_monthly_schedule_plan(date,jsonb,jsonb,boolean)` contains special-service behavior (`is_special` / `new_special`) that is not present in either current source migration:
- `20261111113446_gms_monthly_schedule_plan_apply.sql`
- `20261111114149_gms_monthly_schedule_plan_temp_table_hardening.sql`

Capture and reconcile the deployed Staging function definition into a reviewed source migration before any Production promotion. Do not assume the existing source migration reproduces the live function.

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

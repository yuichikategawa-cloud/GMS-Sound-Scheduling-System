# Production drift-only release review — 2026-11-25

## Decision and scope

This is a **draft Production release candidate**, not a Production deployment authorization.

- Base branch: `main`
- Base commit: `cc96dbeb009db015f02523fa502c41ea6b6859a4` (PR #152 merge)
- Review branch: `release/production-drift-only-20261125`
- Candidate migration: `supabase/migrations/20261125220000_gms_production_drift_only_promotion_20261125.sql`
- Candidate commit: `7bdfadc5ee09a28ea5ebe591f6266102d000972f`
- Candidate migration blob: `310449e47303ae8791415c8c1b3d4edf8e593e65`

Production remains read-only. No Production SQL, migration, data, secret, Edge Function, cron, or deployment change was made while preparing this candidate.

## Projects checked

| Environment | Project | Current migration entries after Staging rehearsal |
|---|---|---:|
| Production | `zqpmzvhudxprzdfijrtu` | 53 |
| Staging | `uurgomjrsvzfmcpsnitu` | 97 |

Production's latest recorded migration remains `20261125012310 harden_recurring_service_scope_names`.

Staging's latest two ledger entries are:

| Staging ledger version | Name | Canonical repository file |
|---|---|---|
| `20261125162715` | `gms_enforce_availability_creator_identity` | `20261125180000_gms_enforce_availability_creator_identity.sql` |
| `20261125162907` | `gms_production_drift_only_promotion_20261125` | `20261125220000_gms_production_drift_only_promotion_20261125.sql` |

The Supabase migration tool assigned the Staging ledger versions shown above. They differ from the canonical source filename prefixes. Preserve this crosswalk; do not rename historical records or write directly to `supabase_migrations.schema_migrations`.

See also [Production migration history mapping](../database/PRODUCTION_MIGRATION_HISTORY_MAPPING.md).

## Included Production gaps

The candidate promotes only the live Staging behavior that was confirmed missing from Production and required by the current frontend:

1. Availability creator provenance column, FK and index. Existing Production availability rows are deliberately **not backfilled**; their historical creator cannot be inferred safely and will remain `NULL`.
2. Availability removal requests table, constraints, indexes, read policy, request/approval RPCs, and notification triggers.
3. Multi-service grouped cross-date swap tables, participant read policies, snapshot/acceptance/notification helpers, and the multi-service RPCs used by `src/features/requests/services/groupedSwapOffers.ts` and `requestPersistence.ts`.
4. Recurring pattern support for `first_week`, `third_week`, `last_week`, and `weekend_occurrence`, with the two live Staging matcher definitions.
5. The creator-scoped availability DELETE policy and recipient read policy for grouped swap requests.

The availability DELETE correction is essential: PostgreSQL permissive policies combine with OR. The candidate explicitly drops both older broad policy names before creating `admins and creators delete availability`.

Authenticated users receive SELECT on grouped-swap tables; guarded RPCs perform writes. Anonymous execution is revoked from all new public RPCs. Trigger-only functions are not client-callable.

## Excluded scope

These were already present in Production at the time of the live comparison, or are unrelated to the current release, and must not be replayed as part of this bundle:

- `gms_internal.assignment_operation_context`, including `allow_same_day_swap` and `allow_d1_confirmation`.
- `schedules.is_special`.
- `servant_serving_preferences.specific_service_date`.
- `servants.monthly_serving_day_soft_limit` and its 1–10 constraint.
- Existing Production FK-index and RLS hardening.
- Legacy single-service grouped-swap RPC overloads.
- The unused `admin_replace_weekend_schedules_atomic` RPC.
- D-1, push dispatch, account-link, reminder, cron, Vercel, Edge Function, and secret changes.

Migration-history drift alone is not evidence that a migration is missing. Do not replay historical source files by timestamp or rename ledger entries.

## Staging rehearsal evidence

### Migration order applied

1. PR #152 creator-identity migration.
2. Drift-only promotion candidate.

Both migrations applied successfully to Staging only.

### SQL rehearsal

Before applying the candidate to Staging, the exact candidate SQL was run in a transaction with its terminal `COMMIT` replaced by `ROLLBACK`. The complete SQL and postflight assertions executed without error; the test transaction rolled back.

### Post-apply checks

Verified against Staging after the migration:

- `created_by` exists on `servant_availability` with its `auth.users` FK.
- `availability_removal_requests`, `grouped_swap_offers`, and `grouped_swap_offer_items` exist with the expected columns.
- Only the creator-scoped availability DELETE policy remains; the two legacy broad policy names are absent.
- Grouped-swap recipient visibility exists on `serving_requests`.
- Availability and grouped-swap triggers are present.
- Authenticated table access is SELECT-only on the grouped-swap tables; `service_role` retains full table access.
- New public RPCs are not executable by `anon`; guarded operations are available to authenticated users as intended.
- Existing Staging row counts remained unchanged: 260 availability rows, 4 removal requests, 5 grouped swap offers, and 13 grouped swap offer items.

### Transaction-only workflow regression

A Staging test transaction created two administrator-owned future availability rows, verified that a servant could not edit the administrator-created row, submitted two removal requests, approved one and declined the other, and verified:

- approved request status persisted inside the transaction and the availability row was removed;
- declined request status persisted inside the transaction and its availability row remained.

The transaction was rolled back. No fixture rows or test notifications were retained.

A separate rollback-only creator-identity regression previously verified authenticated spoof protection, creator immutability for owner and administrator updates, rejection of a different non-admin user's update, and no-JWT system insert behavior.

## Production application order

The only approved candidate order for a future Production release is:

| Order | Canonical migration | Purpose |
|---:|---|---|
| 1 | `20261125180000_gms_enforce_availability_creator_identity.sql` | PR #152 creator identity hardening |
| 2 | `20261125220000_gms_production_drift_only_promotion_20261125.sql` | Remaining verified drift-only schema/function/policy promotion |

Do not apply the grouped-swap/availability bundle before PR #152. Do not include later-dated or unrelated migrations. Re-run Production preflight and compare the live snapshot immediately before release; if Production has moved since this review, stop and reconcile again.

## Rollback and recovery

The candidate is transactional and has fail-closed preflight and postflight assertions. A SQL failure before commit rolls back the candidate migration's schema changes. The migration history should only record a successfully committed migration through the Supabase migration mechanism.

Before a future Production apply:

1. Confirm a recent restorable Production backup.
2. Capture the Production migration ledger, columns, constraints, indexes, policies, triggers, function definitions, owners, search paths, and ACLs.
3. Preserve the current `servant_availability` rows and record counts. Do not invent historical `created_by` values.
4. Apply only after a separate explicit Production approval.

If the migration fails, stop and inspect the error; do not continue with later SQL. If the migration succeeds but the application needs recovery before user data is created, a reviewed forward-fix may be safer than reverse DDL. Once removal requests, grouped swap offers, or immutable snapshots contain real activity, do not drop these tables or erase history as a default rollback. Disable the affected application path if necessary, then repair forward or restore from a verified backup under a separately approved recovery plan.

Do not revert PR #152 to the older creator-spoofable behavior. Do not manually edit Supabase's internal migration-history table.

## GitHub CI results

All four PR-triggered workflows completed successfully on head `9735891c6edef332b0445b9152c5fa00c40f1b21`:

| Workflow | Result |
|---|---|
| Production branch validation | Passed |
| Staging QA validation | Passed (frontend, SQL regression source checks, Deno tests) |
| Monthly Smart Scheduler validation | Passed (frontend build, Deno tests); isolated AI Worker deployment skipped |
| Phase 1 validation with full test set | Passed (frontend, Deno suite, rollback-only Staging SQL tests) |

The Phase 1 SQL job verified that its database URL resolves to the approved Staging project before running. Its SQL regression scripts are rollback-only; no Production database action was part of these workflows.

## Release gates still outstanding

- Draft PR review and approval of the candidate SQL.
- A fresh same-day Production preflight immediately before any Production action.
- Separate explicit approval to apply the two migrations to Production.
- Separate explicit approval for any Vercel deployment.

Until those gates are met, Production remains untouched.

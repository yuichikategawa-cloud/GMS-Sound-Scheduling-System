# GMS Production Migration Runbook — 2026-12-16

> **Status: preparation only. NOT AUTHORIZED FOR EXECUTION.** This document records the proposed order and the required preflight, verification, stop, and recovery controls. It does not authorize applying SQL, merging PR #340, or deploying Production.

## 1. Release identity and environment boundary

| Item | Current recorded value |
|---|---|
| GitHub repository | `yuichikategawa-cloud/GMS-Sound-Scheduling-System` |
| Release PR | #340 — open, Draft, unmerged |
| Release branch | `release/2026-12-04` |
| Current candidate head | `caea76b892419b469bef5591780494a84f03ead6` |
| Production main baseline | `15edd1d9fb5c799247616a0521258e34c9d67101` |
| Production Supabase project | `zqpmzvhudxprzdfijrtu` |
| Staging Supabase project | `uurgomjrsvzfmcpsnitu` |
| Exact release Preview | https://gms-sound-scheduling-system-mowrst2oh-mike-s6.vercel.app |
| Preview deployment | `dpl_9tbC9quCjbifWhDTCaSBcXtv3vY7` — READY, SSO protected, Staging-backed |

The current candidate's four exact-head GitHub Actions workflows passed. That establishes repository/CI validation, not Production migration authorization.

**Strict boundary:** Until separately approved, do not apply SQL or change data, secrets, Auth, PostgREST, Vercel Production settings, aliases, scheduled jobs, or Production deployment. Do not merge PR #340 to `main`.

## 2. Current migration crosswalk

Read-only project and migration-ledger checks on 2026-12-16 reported:

- Production: `ACTIVE_HEALTHY`, 56 recorded migrations through `20261203152737`.
- Staging: `ACTIVE_HEALTHY`, 112 recorded migrations through `20261214043447`.
- The 13 candidate migrations below are already represented in Staging and are ahead of the Production ledger. Do not replay them on Staging. Re-read both live ledgers immediately before any eventual Production execution; never rely on this snapshot as a substitute for the final preflight.

## 3. Ordered candidate migration manifest

Run strictly in timestamp order. Each file contains its own top-level `BEGIN;` and `COMMIT;`; the 13-file package is **not** one atomic transaction. A later failure does not roll back earlier migrations that have committed.

| Order | Migration file | Purpose / watchpoint |
|---:|---|---|
| 1 | `20261203173728_gms_grouped_replacement_same_day_swap.sql` | Adds the complete replacement assignment-bundle contract and private/admin same-day swap implementations. Review function ACLs and complete-block/eligibility checks. |
| 2 | `20261203174101_gms_bulk_availability_submission_groups.sql` | Adds `servant_availability.submission_group_id`, its partial index, and statement-level notification handling. Confirm row-level availability guards remain intact. |
| 3 | `20261203174346_gms_same_day_grouped_servant_swap.sql` | Adds private grouped-swap offer creation/execution implementations. Preserve full-group and revalidation invariants. |
| 4 | `20261204003831_gms_replacement_request_exact_schedule_guard.sql` | Adds the schedule-bound replacement RPC and an approval-time schedule/assignment consistency trigger. |
| 5 | `20261204010319_gms_replacement_rpc_invoker_wrappers.sql` | Converts public replacement/admin RPC entry points to SECURITY INVOKER wrappers and establishes selected authenticated grants to private implementations. |
| 6 | `20261204010408_gms_replacement_bundle_invoker_wrapper.sql` | Converts the schedule-bound replacement wrapper to SECURITY INVOKER and grants its selected internal implementation/schema access. Check this against the exposed-schema gate below. |
| 7 | `20261204012419_gms_replacement_approval_full_bundle.sql` | Replaces the private approval implementation with complete-bundle validation and atomic transfer behavior. |
| 8 | `20261204012935_gms_same_day_swap_invoker_wrapper.sql` | Exposes the same-day swap entry point through a SECURITY INVOKER wrapper with restricted grants. |
| 9 | `20261210025545_gms_replacement_approval_guardrails.sql` | Reapplies the comprehensive replacement-approval guardrails after narrower function changes. |
| 10 | `20261210025600_gms_same_day_swap_private_same_church_fix.sql` | Corrects same-church block exchange while retaining one-church-per-servant/date, qualification, availability, overlap and workload guards. |
| 11 | `20261210135219_gms_replacement_approval_serialized_revalidation.sql` | Serializes replacement approval and revalidates the full transfer bundle after locks. |
| 12 | `20261210175558_gms_replacement_eligibility_edit_serialization.sql` | Introduces a transaction-wide scheduling write mutex, statement triggers across 15 scheduling/eligibility tables, and mutex acquisition at relevant RPC entry points. **Highest operational watchpoint:** this intentionally serializes the covered write paths and trades concurrency for deterministic lock ordering. |
| 13 | `20261214043447_availability_removal_security_definer_hardening.sql` | Moves privileged availability-removal bodies to `gms_internal` and retains public SECURITY INVOKER wrappers. **Must not proceed until the Data API exposed-schema configuration is directly verified.** |

## 4. Mandatory preflight — before the first Production statement

The operator must capture and review a fresh, timestamped record of all the following:

1. **Identity and branch:** confirm PR #340 still points to the reviewed exact head, all required workflows pass, the Preview is READY, and its environment remains Staging-only.
2. **Project identity:** independently confirm the target Supabase project ref is `zqpmzvhudxprzdfijrtu` (Production), not `uurgomjrsvzfmcpsnitu` (Staging).
3. **Migration ledger:** fetch the live Production and Staging ledgers again. Confirm each of the 13 versions is absent from Production and represented in Staging. Investigate any partial, renamed, or unexpected version before proceeding.
4. **Data API exposed schemas:** directly inspect the hosted Production PostgREST/Data API exposed-schema configuration. Confirm `gms_internal` is not in the exposed schema list. A missing `pgrst.db_schemas` entry in `pg_roles`/database settings or a schema-cache relation count is not sufficient proof. Save the actual configuration evidence and compare the complete list with the approved API design.
5. **Internal schema ACLs:** capture `gms_internal` schema ACL, function ownership, SECURITY DEFINER/INVOKER flags, `search_path`, and function EXECUTE grants. Validate the public wrapper → private implementation paths used by the application. Do not revoke the existing authenticated `USAGE`/EXECUTE contract ad hoc; any ACL redesign requires a separate reviewed migration.
6. **Catalog snapshot:** capture before-state definitions and ACLs for affected tables, columns, indexes, policies, triggers and RPC signatures, plus current row counts for the affected business tables. Keep the snapshot with the release record.
7. **Backup and restore point:** the user confirmed on 2026-12-16 that regular Production backups are maintained and ready. Before execution, the operator must record the actual backup/PITR restore point identifier or timestamp, retention/availability, and the tested or documented restore path. The connected tools did not independently verify a backup artifact; do not describe this user confirmation as an inspected restore point.
8. **Application/operational window:** agree an execution window and acceptable lock-wait, latency and error thresholds. Migration 12 creates a global write serialization boundary across its listed tables. Use the existing Staging environment for any remaining representative concurrent read/write assessment; do not create a new paid project or hosted resource.
9. **Approval:** obtain separate explicit approval for (a) Production database migrations, (b) PR #340 merge to `main`, and (c) Production deployment. Approval of this runbook or a Preview review is not approval for those later actions.

### Data API gate — current evidence and unresolved requirement

The 2026-12-16 read-only checks show:

- `gms_internal` currently grants schema USAGE to `authenticated` and `service_role`, but not `anon`; authenticated and anon do not have CREATE.
- Production has 24 internal functions, 19 SECURITY DEFINER routines executable by `authenticated`; anon execution was false for the inspected routines.
- Production PostgREST logs on 2026-12-15 reported a schema cache of 22 Relations, 30 Relationships and 35 RPCs. Production has 22 public relations and one relation in `gms_internal`.
- No hosted exposed-schema configuration value was available through the connected project metadata action, and the database role/database settings did not reveal a `pgrst.db_schemas` setting.

These findings are consistent with, but do not conclusively prove, `gms_internal` is excluded from the hosted Data API. **Treat this gate as unresolved until the actual hosted setting or a conclusive authorized API probe is recorded.**

## 5. Execution and per-migration checkpoints — only after approval

For each migration, one at a time:

1. Reconfirm target project ref and expected current migration version.
2. Confirm the exact SQL file at the approved candidate SHA matches the reviewed manifest above.
3. Apply only that migration through the approved migration runner. Do not concatenate the 13 files into one unreviewed command.
4. Confirm the migration tool reports success and the expected version is recorded once in the Production migration ledger.
5. Run that migration's specific catalog assertions: expected columns/indexes/functions/triggers, wrapper security mode, ACLs and policy behavior. Capture the after-state definitions.
6. Run the approved safe smoke checks before advancing. Keep a timestamped record of duration, lock waits, errors and row-count differences.
7. Stop immediately on an unexpected object/version, failed assertion, unexpected privilege, non-zero unplanned data change, lock/statement timeout, deadlock, or application error. Do not skip ahead to later migrations.

### Additional checkpoint after migration 12

- Verify all 15 intended tables have exactly one expected statement-level mutex trigger and that no unrelated table was added.
- Verify every required RPC acquires the mutex before row locks or data writes; review the dynamic function patch results rather than relying solely on the migration's success response.
- Verify the original per-servant availability/eligibility locks and business triggers still exist.
- Run a bounded rollback-only regression and an approved representative concurrent Staging test first. Monitor authenticated writes and guest/member reads separately; do not introduce rate limiting as a substitute for fixing unacceptable lock contention.
- If representative write latency or throughput breaches the approved threshold, stop before migration 13 and use the agreed mitigation decision. Do not casually remove the mutex or disable its triggers.

### Additional checkpoint after migration 13

- Verify internal implementations exist in `gms_internal`, are SECURITY DEFINER with safe `search_path`, and have the intended limited grants.
- Verify public functions are SECURITY INVOKER wrappers with only the approved caller grants.
- Reconfirm the hosted Data API exposed-schema configuration excludes `gms_internal` and run the authorized negative/positive API checks.
- Confirm availability-removal ownership, creator, deadline and admin-review behaviors with rollback-only tests before resuming normal release verification.

## 6. Stop and recovery rules

- Each migration's own transaction should roll back if that migration fails before commit. Confirm the ledger and catalog state before any retry.
- If a migration has committed and a later migration or smoke test fails, stop the sequence. Earlier committed migrations remain in place; they are not undone by a later transaction rollback.
- Do not delete rows from the migration ledger, manually drop objects to force a retry, replay a committed migration, or execute guessed reverse SQL.
- Decide between a reviewed forward-fix migration and a restore from the confirmed backup/PITR point with the database operator. Record expected data loss, restore scope, downtime and post-restore reconciliation before choosing restoration.
- After any recovery, re-read the complete migration ledger, catalog snapshots, ACLs, row counts and application health before restarting.
- Keep PR #340 Draft and Production deployment untouched until the migration outcome and all functional/operational checks are accepted.

## 7. Current gate status (2026-12-16)

| Gate | Current status |
|---|---|
| PR #340 exact-head CI | 4/4 passed |
| Exact-head protected Preview | READY |
| Staging migration package represented | Yes; do not replay |
| Production migration package | 13 versions still ahead |
| User-confirmed regular backup readiness | Confirmed; restore point not independently inspected |
| Direct hosted PostgREST exposed-schema proof | **Unverified — blocker** |
| Authenticated end-to-end Preview acceptance | Pending |
| Representative mutex write-throughput/latency assessment | Pending |
| Production migration approval | Not granted |
| Merge to `main` / Production deployment approval | Not granted |

No Production changes were made while preparing this runbook.

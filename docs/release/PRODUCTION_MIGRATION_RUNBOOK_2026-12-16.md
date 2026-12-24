> **Backup ownership:** Production backup establishment and verification are owner-managed. The owner has confirmed that backups are established and does not want repeated evidence requests; do not ask again unless the owner raises it. The owner remains responsible for backup/recovery readiness before an approved Production window.

# GMS Production Migration Runbook — 2026-12-22

> **Status: preparation only. NOT AUTHORIZED FOR EXECUTION.** This document records the proposed order and the required preflight, verification, stop, and recovery controls. It does not authorize applying SQL, merging PR #340, or deploying Production.

## 1. Release identity and environment boundary

| Item | Current recorded value |
|---|---|
| GitHub repository | `yuichikategawa-cloud/GMS-Sound-Scheduling-System` |
| Release PR | #340 — open, Draft, unmerged |
| Release branch | `release/2026-12-04` |
| Latest application/test head | `32d7a33c08fc888a7f0a0377398c6e3009bb9dad`; all four required workflows passed on this exact SHA: Phase 1 `51235158752`, Staging QA `51235158747`, Production branch validation `51235158792`, Monthly Smart Scheduler `51235158811`. This is the current application/test head; a fresh protected Preview for this change has not yet been created. |
| Release PR status | #340 remains open, Draft, mergeable and unmerged. Current PR head is `c88a17a93e0dfe30b15a0095d8c3a4778b84e205` (documentation-only after application/test head `32d7a33c08fc888a7f0a0377398c6e3009bb9dad`), with 87 changed paths. Owner QA acceptance applies to the previous application head `bb32097...`; the new declined-assignment grouped-swap correction still needs a fresh Preview QA pass. No Production action is authorized. |
| Production main baseline | `15edd1d9fb5c799247616a0521258e34c9d67101` |
| Production Supabase project | `zqpmzvhudxprzdfijrtu` |
| Staging Supabase project | `uurgomjrsvzfmcpsnitu` |
| Previous accepted protected Preview — READY (superseded application revision) | https://gms-sound-scheduling-system-9xcjlktvc-mike-s6.vercel.app |
| Previous Preview deployment | `dpl_8nv7gswEZjyaPi5k5PUWoepUx5NK` — **READY**, target Preview, built from `bb32097b2fc312a505da7f5503d2366320cdbb45`; this does not contain the new grouped-swap declined-assignment correction. URL: https://gms-sound-scheduling-system-9xcjlktvc-mike-s6.vercel.app. SSO protection is enabled. No newer Preview was created. |

All four required workflows passed on exact application/test SHA `32d7a33c08fc888a7f0a0377398c6e3009bb9dad`: Phase 1 full validation run `51235158752`; Staging QA run `51235158747`; Production branch validation run `51235158792`; and Monthly Smart Scheduler run `51235158811`. The rollback-only Staging SQL sequence applied the new grouped-swap declined-assignment migration twice, then passed the 2-to-3 approval fixture with declined assignments on both sides. The latest Deno suite and frontend builds passed. The documentation-only PR head `c88a17a93e0dfe30b15a0095d8c3a4778b84e205` also passed all four required workflows: Phase 1 `51235504341`, Staging QA `51235504351`, Production branch validation `51235504248`, and Monthly Smart Scheduler `51235504181`. The earlier owner QA acceptance applies to `bb32097...`; the new grouped-swap edge correction still needs fresh authenticated Preview QA. No Preview was created and no Production action was taken.

**Strict boundary:** Until separately approved, do not apply SQL or change data, secrets, Auth, PostgREST, Vercel Production settings, aliases, scheduled jobs, or Production deployment. Do not merge PR #340 to `main`.

## 2. Current migration crosswalk

Read-only project and migration-ledger checks on 2026-12-19 reported:

- Production: `ACTIVE_HEALTHY`, 56 recorded migrations through `20261203152737`.
- Staging: `ACTIVE_HEALTHY`, 117 recorded migrations through `20261218191232`.
- Candidate migrations 1–14, 17 and 18 are represented in the Staging ledger and must not be replayed there. Candidate migrations 15 and 16 are not recorded in either hosted ledger; both were exercised against Staging only inside explicit transactions that were rolled back.
- The Staging ledger also contains two environment-specific post-lock clock migrations, `20261217010822` and `20261217013303`. These are separate Staging migration versions, not release-candidate files, and must not be confused with candidate migration 16 (`20261218014500`).
- Candidate migration 17 (`20261218184021`) and migration 18 (`20261218191232`) are applied persistently to the existing Staging project only. Production remains unchanged.
- Re-read both live ledgers immediately before any eventual Production execution; never rely on this snapshot as a substitute for final preflight.

## 3. Ordered candidate migration manifest

Run strictly in timestamp order. Migrations 1–17 each contain their own top-level `BEGIN;` and `COMMIT;`. Migration 18 (`20261218191232_gms_grouped_swap_same_day_workload_exclusions.sql`) is a single `DO` statement and has no explicit `BEGIN;`/`COMMIT;` wrapper. The 18-file package is **not** one atomic transaction: a later migration failure does not roll back earlier migrations that have committed.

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
| 14 | `20261216092829_gms_grouped_swap_recipient_expiry_guard.sql` | Revalidates the grouped-swap parent request and every source/recipient service before accepting an offer. Requires a pending parent request and published, still-upcoming source/target services in Asia/Jakarta after ordered row locks; retains decline access and the private definer/public invoker boundary. This migration is applied and runtime-verified in Staging only; Production application remains pending. |
| 15 | `20261217020000_gms_availability_removal_portability_and_function_acl_defaults.sql` | Makes the availability-removal mutex optional only when the helper is absent, while failing closed if either private function or its single expected source anchor is missing. Preserves mutex serialization where it exists, and tightens default EXECUTE for future postgres-owned public functions without changing existing ACLs. Tested in a rollback-only Staging transaction; not recorded in either hosted ledger. |
| 16 | `20261218014500_gms_post_lock_scheduling_eligibility_clock.sql` | Reconciles post-lock wall-clock eligibility checks in the replacement resolver, grouped swaps, assignment/availability guards and D-1 worker. The exact candidate file was applied twice only inside a rollback-only Staging transaction; it is not recorded in either hosted ledger. Staging has separate earlier clock migrations `20261217010822` and `20261217013303`. |
| 17 | `20261218184021_gms_grouped_same_day_swap_request_context.sql` | Permits the trusted grouped-swap RPC to insert a same-day request through a transaction-scoped private context. The generic insert trigger still rejects direct same-day inserts without that exact context. Applied and rollback-fixture-verified in Staging only; Production remains unchanged. |
| 18 | `20261218191232_gms_grouped_swap_same_day_workload_exclusions.sql` | Corrects requester/recipient retained-workload calculations by excluding each side’s outgoing assignments before adding the incoming bundle. Applied to Staging only; rollback-only 2-service ↔ 3-service approval regression passed, with ownership, 3/2 final workloads, notifications, context cleanup and D-3 trigger state verified. Production remains unchanged. |

## 4. Mandatory preflight — before the first Production statement

The operator must capture and review a fresh, timestamped record of all the following:

1. **Identity and branch:** confirm PR #340 still points to the reviewed exact head, all required workflows pass, the Preview is READY, and its environment remains Staging-only.
2. **Project identity:** independently confirm the target Supabase project ref is `zqpmzvhudxprzdfijrtu` (Production), not `uurgomjrsvzfmcpsnitu` (Staging).
3. **Migration ledger:** fetch the live Production and Staging ledgers again. Confirm candidate migrations 1–14 and 17–18 are absent from Production and represented in Staging. Confirm candidate migrations 15 and 16 are absent from both ledgers (their Staging validations were rollback-only). Distinguish the existing Staging-only versions `20261217010822` and `20261217013303` from candidate migration 16. Investigate any partial, renamed, or unexpected version before proceeding.
4. **Data API exposed schemas — verified 2026-12-17:** owner-confirmed screenshots from Production project `zqpmzvhudxprzdfijrtu` show `public` and `graphql_public` selected, `gms_internal` unchecked, and `net` absent. Keep both internal schemas excluded. Reconfirm the setting read-only immediately before execution and stop if it differs.
5. **Internal schema ACLs:** capture `gms_internal` schema ACL, function ownership, SECURITY DEFINER/INVOKER flags, `search_path`, and function EXECUTE grants. Validate the public wrapper → private implementation paths used by the application. Do not revoke the existing authenticated `USAGE`/EXECUTE contract ad hoc; any ACL redesign requires a separate reviewed migration.
6. **Catalog snapshot:** capture before-state definitions and ACLs for affected tables, columns, indexes, policies, triggers and RPC signatures, plus current row counts for the affected business tables. Keep the snapshot with the release record.
7. **Manual and recurring database backup/recovery (owner-managed):** the owner confirms Production backups are established and retains responsibility for the backup process and recovery readiness. The assistant must not repeatedly request artifact evidence or re-open this topic unless the owner raises it. The owner remains responsible for ensuring the project backup policy and recovery procedure are satisfied before an approved Production migration window. The weekly reminder is only a reminder and does not execute backups.
8. **Application/operational window:** agree an execution window and acceptable lock-wait, latency and error thresholds. Migration 12 creates a global write serialization boundary across its listed tables. Use the existing Staging environment for any remaining representative concurrent read/write assessment; do not create a new paid project or hosted resource.
9. **Approval:** obtain separate explicit approval for (a) Production database migrations, (b) PR #340 merge to `main`, and (c) Production deployment. Approval of this runbook or a Preview review is not approval for those later actions.

### Data API gate — verified 2026-12-17

The owner confirmed both screenshots are from Production project `zqpmzvhudxprzdfijrtu`. The Exposed schemas control shows:

- `public`: selected.
- `graphql_public`: selected.
- `gms_internal`: unchecked.
- `net`: absent from the available/selected schema list.

This satisfies the required exclusion gate for both internal schemas. Keep `gms_internal` and `net` excluded. Do not change this setting as part of the migration package. Reconfirm it read-only immediately before the Production execution window.

Database schema USAGE/EXECUTE privileges are a separate PostgreSQL layer. Authenticated/service roles may still need `gms_internal` for SECURITY INVOKER wrappers, and Supabase's platform-managed `pg_net` event trigger grants access to `net`; neither fact overrides the verified Data API exclusion. Do not revoke those privileges ad hoc or relocate/reinstall `pg_net` as part of this release.

### Current Supabase security-advisor comparison (2026-12-19)

Fresh read-only `get_advisors(type='security')` checks on 2026-12-19 show:

- **Production:** three warning categories, four affected findings: leaked-password protection disabled (one); two authenticated-callable public SECURITY DEFINER availability-removal RPCs (two functions); and `pg_net` installed in `public` (one extension warning). No critical-level finding was returned by this advisor scan.
- **Staging:** the two availability-removal SECURITY DEFINER findings and the `pg_net`-in-public warning are absent. Its only warning is leaked-password protection disabled (one). Catalog state matches the intended migration-13 boundary: private `gms_internal` implementations are SECURITY DEFINER; public functions with the same signatures are SECURITY INVOKER; both expose authenticated EXECUTE and deny anon EXECUTE.
- **Migration 13 remains the candidate fix for the two Production availability-removal findings.** The corresponding Staging result is evidence that the candidate removes those specific warnings there; it does not authorize Production execution.
- **The remaining `pg_net` warning is a known, separately deferred parity difference.** Both projects have `pg_net` version `0.20.4`; `pg_extension.extnamespace` is `public` in Production and `extensions` in Staging, while the extension member functions reside in `net` in both. The existing `docs/release/PRODUCTION_PARITY_RELEASE_RUNBOOK_2026-11-23.md` records version 0.20.4 as non-relocatable and says moving it requires extension replacement/reinstallation. Do not relocate or reinstall it as part of this release; instead, ensure `net` is excluded from the Data API.
- **Leaked-password protection is an accepted plan limitation, not a release action.** The owner confirmed this feature requires a paid Supabase tier and is unavailable under the current plan. It is disabled in both environments; do not change Auth settings or block this release on it.
- Both projects report the same two informational RLS-enabled/no-policy findings: `gms_internal.assignment_operation_context` and `public.serving_push_queue`. The prior parity runbook records these as deliberate service-only/private tables without anon/authenticated table privileges. Do not add permissive policies.
- Re-run the advisors and catalog checks during the final Production preflight. This snapshot is a readiness record, not proof that the warnings cannot change before release.

## 5. Execution and per-migration checkpoints — only after approval

For each migration, one at a time:

1. Reconfirm target project ref and expected current migration version.
2. Confirm the exact SQL file at the approved candidate SHA matches the reviewed manifest above.
3. Apply only that migration through the approved migration runner. Do not concatenate the 15 files into one unreviewed command.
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

### Additional checkpoint after migration 14

- Verify `gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])` remains SECURITY DEFINER with `search_path=pg_catalog, public, pg_temp`, authenticated EXECUTE true and anon EXECUTE false.
- Verify `public.respond_grouped_swap_offer(uuid,boolean,uuid[])` remains a SECURITY INVOKER wrapper to the private function.
- Verify the global scheduling write mutex is acquired before row locks; the parent serving request is locked and must still be pending for acceptance.
- Verify every source and offered target assignment still exists, belongs to the expected servant, and maps to a published service with a future Asia/Jakarta start time. Check that `clock_timestamp()` is captured after lock waits.
- Verify recipient decline remains available after service start or parent-request resolution.
- Re-run the rollback-only Staging runtime probe: reject late source and resolved-parent acceptance, permit decline, and confirm all fixture/auth-link changes roll back.


### Additional checkpoint after migration 15

- Confirm both `gms_internal` private availability-removal implementations remain SECURITY DEFINER and retain `search_path=pg_catalog`.
- Confirm each function body contains exactly one conditional existence check for `gms_internal.acquire_scheduling_write_mutex()`; when the helper exists, invoking the function must still acquire the transaction mutex.
- Confirm the public availability-removal wrappers remain SECURITY INVOKER and their existing authenticated/service-role grants are unchanged; anon/PUBLIC remain denied.
- Inspect `pg_default_acl` for functions created by `postgres`: PUBLIC EXECUTE must be revoked globally, anon/authenticated EXECUTE revoked for future `public` functions, and service_role's established default retained.
- Confirm no existing function ACLs, Data API settings, schema grants, cron jobs, or application rows changed unexpectedly.

### Additional checkpoint after migration 16

- Confirm the replacement resolver and the other patched scheduling/availability functions capture a single `clock_timestamp()` value after their relevant row/advisory-lock waits, then use that same value for time-sensitive eligibility checks.
- Confirm `reviewed_at = pg_catalog.now()` retains its intended audit timestamp semantics while the post-lock eligibility comparisons use the captured wall-clock value.
- Confirm the D-1 worker locks pending assignments for its candidate due date, recalculates the Asia/Jakarta date after the row locks, and loops if midnight passed while it waited.
- Run `supabase/tests/post_lock_scheduling_eligibility_clock.sql` after each candidate migration application inside the explicit rollback-only test sequence. The exact candidate migration was run twice on Staging and rolled back; it is not present in either hosted ledger. Do not treat the separate Staging entries `20261217010822` and `20261217013303` as proof that candidate file `20261218014500` is recorded.

### Additional checkpoint after migration 17

- Verify the private `gms_internal.grouped_swap_request_context` table remains inaccessible to `PUBLIC`, `anon`, and `authenticated`.
- Verify the trusted grouped-swap offer RPC inserts the context only for a same-day request and deletes it immediately after the serving-request insert.
- Verify the generic INSERT guard accepts only the exact requester/source assignment/source schedule/target servant/date/location tuple from the current transaction; direct same-day inserts and same-schedule swaps remain rejected.
- Run the isolated rollback-only request-guard regression with the D-3 trigger enabled and confirm all context rows are cleared.

### Additional checkpoint after migration 18

- Verify requester retained workload excludes its outgoing source assignment IDs and recipient retained workload excludes its selected outgoing assignment IDs before the incoming bundle is added.
- Re-run the full 2-service ↔ 3-service Staging regression: requester offer creation, complete recipient acceptance, administrator approval, full ownership exchange, final daily workloads of 3 and 2, exactly two completion notifications, and zero remaining private context rows.
- Confirm the regression transaction rolls back, no temporary fixture/request/notification rows persist, and the D-3 cutoff trigger remains enabled.

### Mutex performance — Staging evidence (2026-12-16)

**Cumulative production-like API statement statistics (context only):**
- `pg_stat_statements_info.stats_reset` on Staging is `2026-11-04 14:34:58 UTC`; values below are cumulative since that reset, not a clean benchmark window or percentile sample.
- Authenticated PostgREST RPC statements found in the cumulative stats:
  - `admin_swap_same_day_assignments`: 5 calls, min 72.35 ms, mean 126.58 ms, max 213.62 ms.
  - `respond_grouped_swap_offer`: 5 calls, min 14.15 ms, mean 18.89 ms, max 28.88 ms.
  - `admin_execute_grouped_swap_offer`: 2 calls, min 101.37 ms, mean 133.81 ms, max 166.24 ms.
  - `create_replacement_request_bundle`: 2 calls, min 51.16 ms, mean 53.50 ms, max 55.83 ms.
  - `admin_resolve_replacement`: one normalized statement had 3 calls, min 167.52 ms, mean 189.86 ms, max 234.19 ms; another normalized form had 2 calls, min 24.00 ms, mean 26.73 ms, max 29.46 ms. Keep the query shapes distinct; do not pool them.
- These small cumulative counts are useful context only; they do not support p50/p95/p99. Some history also includes rollback-only architecture tests and deliberate mutex sleep probes, which must not be misrepresented as application latency.

**Bounded concurrent application-RPC benchmark (new evidence):**
- Ran from the existing GitHub Actions runner using the existing `STAGING_DATABASE_URL` secret; the workflow verified the connection target contains the Staging project ref `uurgomjrsvzfmcpsnitu`. No new resource or service was created.
- Client: `pgbench 18.7` against Staging PostgreSQL `17.11`; public `create_replacement_request_bundle(uuid,uuid[],text)` SECURITY INVOKER wrapper, calling the private implementation as the `authenticated` role with the dedicated Staging servant's `auth.uid()` context.
- Fixture: the servant's complete three-assignment published block on `2026-12-20` at one location. Each request executed the real wrapper and full validation/insert path, then deliberately raised a sentinel exception inside a subtransaction so the serving-request insert and any trigger side effects were rolled back. The benchmark marker count was zero after both runs.
- Single-client baseline: 27 transactions over 5.93 s wall time; 4.55 transactions/s; p50 145.15 ms, p95 254.74 ms, p99 298.66 ms, mean 155.73 ms, min 144.56 ms, max 298.66 ms. The sample is small; treat its p95/p99 as indicative only.
- Eight concurrent clients: 753 transactions over 15.98 s wall time; 47.12 transactions/s including connection startup (pgbench reported 53.07 transactions/s excluding initial connection time); zero failed transactions; p50 141.41 ms, p95 150.72 ms, p99 609.05 ms, mean 150.53 ms, min 136.06 ms, max 689.14 ms.
- Postflight: zero benchmark marker rows persisted, zero waiting scheduling-mutex contenders, and zero active benchmark sessions. Staging remained `ACTIVE_HEALTHY`.
- Interpretation: this is a useful, repeatable DB-level, eight-connection contention sample for one real replacement-request RPC. It does **not** measure the HTTP/PostgREST/edge/network path or generalize to every write path.

**Bounded mixed availability-write and authenticated member-read benchmark (new evidence):**
- Ran from the existing GitHub Actions runner using the existing Staging-only `STAGING_DATABASE_URL` secret; URL guard verified project ref `uurgomjrsvzfmcpsnitu`. No new resource or service was created.
- Client: `pgbench 18.7` against Staging PostgreSQL `17.11`; four availability writers and four authenticated member readers ran concurrently for approximately 15 seconds.
- Availability writer used the existing self-service `servant_availability` insert path as `authenticated` with the dedicated Staging servant's `auth.uid()`. It exercised the statement-level scheduling write mutex, availability ownership/deadline/creator triggers, and the normal notification trigger. Inside the same write transaction it queried published schedules and assignments while the mutex was held, then raised a sentinel exception in a subtransaction so the availability row and notifications were rolled back.
- Separate member readers repeatedly queried published schedules joined to assignments as `authenticated`, under the simultaneous availability-write load.
- Availability-write-plus-in-transaction-read stream: 391 transactions over 15.88 s wall time; 24.63 transactions/s including connection startup (pgbench reported 27.35 transactions/s excluding initial connection time); zero failed transactions; p50 124.09 ms, p95 262.46 ms, p99 895.56 ms, mean 146.14 ms, max 1006.13 ms.
- Separate authenticated member schedule-read stream: 473 transactions over 15.87 s wall time; 29.80 transactions/s including connection startup (pgbench reported 32.87 transactions/s excluding initial connection time); zero failed transactions; p50 121.09 ms, p95 123.25 ms, p99 124.88 ms, mean 121.39 ms, max 135.52 ms.
- Postflight: zero benchmark availability rows persisted, zero waiting scheduling-mutex contenders, and zero active benchmark sessions. Staging remained `ACTIVE_HEALTHY`.
- Read boundary: `20261118000000_gms_anonymous_public_privilege_hardening.sql` explicitly establishes that GMS workspace data requires authentication; current Staging also has no `anon` SELECT privilege on `schedules`, `assignments` or `servant_availability`. Therefore this result is an authenticated member-read benchmark, **not** an anonymous guest-read benchmark. Do not grant anonymous access just to run a performance test.
- Interpretation: under this bounded database-level workload, the authenticated member schedule read stream stayed around 121–125 ms p50–p99 while four availability writers ran. The availability-write stream had a longer tail (p99 895.56 ms; max 1006.13 ms), consistent with serialized writes. These are short single-run samples, not an agreed SLO or proof of whole-app HTTP latency.

**Bounded mixed admin schedule/assignment write and member-read benchmark (new evidence):**
- Ran from the existing GitHub Actions runner using the Staging-only `STAGING_DATABASE_URL` secret; URL guard verified project ref `uurgomjrsvzfmcpsnitu`. No additional resource was created.
- Client: `pgbench 18.7` against Staging PostgreSQL `17.11`; two admin assignment writers, two admin schedule-save writers, and four authenticated member readers ran concurrently for approximately 15 seconds.
- Assignment writer used the existing public `admin_bulk_assignments_grouped(jsonb,text)` invoker wrapper as the Staging administrator. It removed the FOH slot from the existing published `2026-12-20` service and exercised the private SECURITY DEFINER implementation, schedule locks, assignment delete/audit trigger, and grouped notification path; the whole operation was rolled back inside a subtransaction.
- Schedule writer used the existing public `admin_save_schedule_with_assignments(uuid,jsonb,jsonb)` invoker wrapper with that service's exact current service and two-assignment payload. It exercised the schedule table write mutex, schedule row update/audit trigger and assignment consistency checks; its published-to-draft change was rolled back inside a subtransaction.
- The separate member-reader process queried published schedules joined to assignments under both concurrent admin write streams.
- Admin assignment mutation: 201 transactions over 15.88 s; 12.65 transactions/s; zero failed transactions; p50 132.59 ms, p95 199.94 ms, p99 398.04 ms, mean 143.07 ms, max 480.99 ms.
- Admin schedule save: 202 transactions over 15.88 s; 12.72 transactions/s; zero failed transactions; p50 132.40 ms, p95 202.12 ms, p99 392.99 ms, mean 142.35 ms, max 480.69 ms.
- Authenticated member schedule read under admin writes: 471 transactions over 15.88 s; 29.65 transactions/s; zero failed transactions; p50 121.27 ms, p95 124.05 ms, p99 128.79 ms, mean 121.71 ms, max 139.18 ms.
- Postflight passed: schedule remained published with its original `updated_at`; both original assignments and the FOH servant/role mapping were restored; audit-log and member-notification counts matched their pre-run baselines; zero waiting mutex contenders and zero active benchmark sessions remained.
- Interpretation: this adds schedule-table and assignment-table application RPCs to the two previously measured write paths. Under this short test, authenticated member-read p95/p99 remained about 124/129 ms. Admin write p99 values were about 393–398 ms. These are DB-level, rollback-only, single-run samples; they do not establish browser-to-API latency, load capacity across all 15 mutex-triggered tables, or an SLO without agreed thresholds.

**Remaining gate:** The main Staging database write classes now have bounded measurements for replacement requests, self-service availability, admin assignment mutation and admin schedule save, with authenticated member reads under concurrent writes. Do not generalize those samples to every mutex-protected table or the HTTP/PostgREST/edge/browser path. The PostgREST log stream contains no request-duration records, so end-to-end latency remains unmeasured. Anonymous table reads are intentionally revoked for GMS workspace data; do not grant `anon` access to manufacture a guest benchmark. Define an acceptable latency/error threshold and, if needed, run a further longer-duration Staging test. Do not run in Production or introduce rate limiting as a substitute for resolving contention.
## 6. Stop and recovery rules

- Each migration's own transaction should roll back if that migration fails before commit. Confirm the ledger and catalog state before any retry.
- If a migration has committed and a later migration or smoke test fails, stop the sequence. Earlier committed migrations remain in place; they are not undone by a later transaction rollback.
- Do not delete rows from the migration ledger, manually drop objects to force a retry, replay a committed migration, or execute guessed reverse SQL.
- Decide between a reviewed forward-fix migration and a restore from the confirmed backup/PITR point with the database operator. Record expected data loss, restore scope, downtime and post-restore reconciliation before choosing restoration.
- After any recovery, re-read the complete migration ledger, catalog snapshots, ACLs, row counts and application health before restarting.
- Keep PR #340 Draft and Production deployment untouched until the migration outcome and all functional/operational checks are accepted.

## 7. Current gate status (2026-12-19)

| Gate | Current status |
|---|---|
| PR #340 exact-head CI | **4/4 passed** on `8e3e825392b19ddcef4e55b18da2d2134e9e23be`: Phase 1 run `50487502078` (Deno, frontend, rollback-only Staging SQL passed); Staging QA run `50487502076` (source regression, frontend, Deno passed); Production branch validation run `50487502068` (build passed); Monthly Smart Scheduler run `50487502103` (Deno and frontend-build passed; isolated Staging AI Worker deployment skipped by its existing condition) |
| Protected Preview | **READY and owner-accepted on 2026-12-19** — deployment `dpl_B89ejoLcnzYpon5RbaVteu84Jagv`, built from `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5`; current PR head differs only by release-document changes. SSO protection is enabled. The owner confirmed the authenticated interactive walkthrough was satisfactory. No HTTP status is claimed from the external network check |
| Staging migration package represented | Candidate migrations 1–14 and 17–18 are recorded; candidate migrations 15 and 16 were rollback-tested only and are not recorded. Do not replay recorded migrations |
| Production migration package | 19 candidate versions remain absent from Production |
| Staging migration ledger | 117 entries through `20261218191232`; candidate migrations 1–14 and 17–18 are represented. Separate Staging-only clock entries `20261217010822` and `20261217013303` are not candidate filenames |
| Production migration ledger | 56 entries through `20261203152737`; no candidate migration is recorded |
| Manual backup policy | **Owner-managed.** The owner confirms backups are established and retains responsibility for backup and recovery readiness. Do not ask for repeated evidence or make this a recurring assistant follow-up. |
| Production Data API exposed schemas | Verified by owner screenshots: `gms_internal` unchecked; `net` absent; recheck read-only immediately before execution |
| D-1 confirmation policy | Read-only Production and Staging checks confirm active gms-auto-confirm-d1 cron (0 17 * * * UTC), D-1 function and no H-7 function/job; release UI copy and architecture tests now state D-1 |
| Authenticated end-to-end Preview acceptance | **Complete by owner confirmation on 2026-12-19**; acceptance is limited to the protected Staging Preview and does not authorize Production actions |
| Representative mutex write-throughput/latency assessment | **Partial**; bounded Staging DB-level replacement, availability, assignment and schedule writes plus authenticated member reads were measured. HTTP/PostgREST/edge/browser latency and agreed SLO thresholds remain unmeasured |
| Human review of full release diff and ordered 18-migration package | In progress; targeted source, security-wrapper, migration-order, ledger and rollback-test review has been performed. A complete owner sign-off of all application paths and migration execution/recovery steps remains open |
| Production migration approval | Not granted |
| Merge to `main` / Production deployment approval | Not granted |

No Production changes were made while preparing this runbook.


### Release preflight clarification — manual backup and Data API confirmation (2026-12-17)

- Automated Supabase daily backups and PITR are paid features and are not part of the current GMS plan. The owner maintains database backups manually.
- A fresh manual Production database export is still required immediately before any approved migration window. Record timestamp, encrypted/off-site artifact path, checksums, and the documented restore operator/procedure in the release record. The standing manual-backup practice is not evidence that a backup has already been created for a particular release.
- Storage object contents must be backed up separately from database schema/data.
- Production Data API exposed schemas were confirmed from owner-identified screenshots: `public` and `graphql_public` selected; `gms_internal` unchecked; `net` absent. This closes the schema-exposure verification gate, subject to a final read-only recheck immediately before execution.
- Leaked Password Protection is a paid feature unavailable under the current plan and is an accepted limitation, not a required remediation.
- PR #340 remains Draft and unmerged. Production migration, merge to `main`, and Production deployment each require separate explicit approval.

## 8. 2026-12-18 — grouped same-day swap workload correction

- The accepted grouped same-day swap could be created and accepted, but a legitimate two-service-to-three-service exchange was rejected at administrator approval. The private executor counted each servant’s outgoing assignments as retained workload while adding the incoming bundle.
- Applied the forward-only correction to the existing Staging project as migration version `20261218191232`, filename `20261218191232_gms_grouped_swap_same_day_workload_exclusions.sql`. The requester workload check now excludes the requester’s outgoing source IDs; the recipient workload check excludes the recipient’s selected outgoing IDs. The function’s SECURITY DEFINER owner, search path, authorization checks, serialization, eligibility checks, and notification logic remain intact.
- Repeated application of the migration was checked inside a rollback-only transaction. The end-to-end Staging regression dynamically chooses a future Sunday after verifying both linked test accounts’ schedules, dated and recurring availability, service preferences, and FOH qualifications at GMS BSD and GMS Karawaci. It creates a two-service source block and three-service target block, completes requester creation, recipient acceptance, administrator approval, verifies the owner exchange and final workloads (3 and 2), checks both completion notifications and private-context cleanup, then rolls back all fixture rows.
- The complete rollback-only test passed. Postflight confirmed no fixture schedules, requests, offers, notifications or context rows remained, and the D-3 cutoff trigger remained enabled.
- Staging migration ledger: 117 entries through `20261218191232`. Production was not queried or changed as part of this correction. PR #340 remains Draft and unmerged; exact-head CI and the refreshed protected Preview are separate validation gates.

- CI test-fixture isolation follow-up: the earlier request-guard test referenced seeded December 27 assignments that now have a pending member request. That request was preserved. The test now creates its own dynamically selected future-date schedules and assignments, keeps the D-3 cutoff enabled, validates availability/preferences/qualifications, and rolls all fixtures back. This removes the shared-row dependency and does not change the existing request.


## 9. 2026-12-19 — exact-head verification and database catalog refresh

- Current PR #340 head: `8e3e825392b19ddcef4e55b18da2d2134e9e23be`; base `main` remains `15edd1d9fb5c799247616a0521258e34c9d67101`. The PR is open, Draft, mergeable and unmerged. No formal GitHub review submissions are recorded.
- All four required workflows passed on that exact PR head: Phase 1 `50487502078` (Deno, frontend and rollback-only Staging SQL jobs); Staging QA `50487502076` (Deno, frontend and SQL regression-source jobs); Production branch validation `50487502068` (build); Monthly Smart Scheduler `50487502103` (Deno and frontend build passed; isolated Staging AI Worker deployment skipped by the workflow condition).
- The accepted protected Preview remains READY at deployment `dpl_B89ejoLcnzYpon5RbaVteu84Jagv`, built from `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5`. Comparing that build commit with the current PR head shows only the runbook and release-inventory Markdown files changed. No application source, tests, workflows or SQL migrations changed after the accepted Preview build.
- Fresh Supabase catalog checks confirm Staging's public availability-removal wrappers are SECURITY INVOKER; Production still has both public wrappers as authenticated-executable SECURITY DEFINER functions. The two Production advisor warnings remain. The Staging private implementations are SECURITY DEFINER, owner postgres, pinned to `search_path=pg_catalog`, with anon execution denied.
- Both environments deny anon USAGE on `gms_internal`; authenticated and service_role have USAGE for the invoker-to-private-function path. Neither anon nor authenticated nor service_role has CREATE on `public`. The Staging-only `gms_internal.grouped_swap_request_context` table is private and denies SELECT to anon/authenticated/service_role; RLS is disabled. No ACL, function, schema or project setting was modified.
- The live function default ACLs in both projects still include anon/authenticated EXECUTE defaults for new functions in `public` and `storage`. Candidate migration 15, which changes future function defaults for `public`, remains rollback-tested only and unrecorded. Preserve and recheck the intended Storage default behavior during the full migration review.
- Latest Production advisor warnings also include `pg_net` in `public` and disabled leaked-password protection. Staging reports only the leaked-password warning among those three items. Remediation references: [authenticated SECURITY DEFINER RPCs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [extension in public](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public), and [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- Candidate migration 16 depends on earlier ordered migrations: migration 1 creates the private replacement-bundle function; migration 3 creates the grouped-swap executor; migration 7 introduces the private replacement resolver; later guardrail/serialization migrations revise those definitions before migration 16's exact-anchor wall-clock patch. Do not execute migration 16 alone or out of order. It fails closed if required function signatures or anchors are missing.
- Current hosted ledgers remain Staging 117 entries through `20261218191232` and Production 56 entries through `20261203152737`. Candidate migrations 1–14 and 17–18 are represented in Staging; 15 and 16 remain rollback-tested only. All 18 candidate versions remain absent from Production. Staging's separate clock entries `20261217010822` and `20261217013303` are not candidate filenames.
- Remaining release gates: complete full owner review/sign-off of all 82 PR paths and the ordered migration/recovery package; obtain fresh Production database and separate Storage backups with verifiable artifacts; recheck Data API exposed schemas and live Production catalogs immediately before execution; agree acceptable mutex latency/error thresholds; and obtain separate explicit approval for Production migrations, merge to `main`, and Production deployment.
- No Production migration, data/config/secrets/Auth/PostgREST/cron change, merge, Production deployment or alias promotion was performed for this update.


## 10. 2026-12-19 — owner-confirmed Production backup and final pre-sequence catalog

- **Backup:** The owner confirmed in chat on 2026-12-19 that the Production backup is done. No backup tool/artifact was exposed for independent inspection in this session. Exact timestamp, artifact path, checksum, restore test, and whether Storage objects are included remain unverified. Confirm a separate Storage-object export or document that the completed backup includes Storage contents before migration execution.
- **Production base-object preflight:** all 15 tables targeted by the scheduling mutex migration exist. The new `serving_requests.assignment_ids` and `servant_availability.submission_group_id` columns are absent as expected before migrations 1 and 2.
- **Production migration-12 function preflight:** 21 of 24 listed signatures currently exist. The three absent signatures are exactly the three declared optional/historically variant signatures in migration `20261210175558`: `gms_internal.admin_replace_weekend_schedules_atomic(jsonb)`, `gms_internal.create_replacement_request_bundle(uuid[],text)`, and `public.create_replacement_request_bundle(uuid,uuid[],text)`. The release sequence creates the latter two in earlier migrations (1 and 4); migration 16 later requires the private replacement-bundle function. Recheck after ordered prerequisites and do not skip or reorder earlier migrations.
- **Production schema/security baseline:** `anon` has no `USAGE` on `gms_internal`; `authenticated` and `service_role` do. Neither `anon` nor `authenticated` has `CREATE` on `public`. The private grouped-swap context table is absent in Production, as expected before migration 17.
- **API exposure:** `current_setting('pgrst.db_schemas', true)` returned NULL; this database setting does not independently reveal the Dashboard's Data API exposed-schema selection. The previous owner screenshot showed `gms_internal` unchecked and `net` absent, but the final Dashboard check remains open immediately before migration execution.
- **Scheduled jobs:** Production `gms-auto-confirm-d1` remains active at `0 17 * * *` UTC; `gms-clean-expired-availability` remains active at `15 0 * * *` UTC. No cron job or schedule was changed.
- **Extension:** Production `pg_net` remains version `0.20.4` in `public`, matching the previously documented parity warning. No extension move/reinstall was attempted.
- **Current candidate ledger:** Staging has 117 entries through `20261218191232`; candidate migrations 1–14 and 17–18 are recorded, while candidate migrations 15 and 16 are not. Production has 56 entries through `20261203152737`; none of the 18 candidate migration versions is recorded.
- These checks were read-only. No migration, database setting, function, ACL, or cron change was made.


## 11. 2026-12-21 — exact-head refresh and remaining release gates

- Current PR #340 head: `83576cd6748ed4abad59698e797e7e15cacd063d`; base `main` remains `15edd1d9fb5c799247616a0521258e34c9d67101`. PR remains open, Draft, mergeable and unmerged, with 82 changed paths.
- All four required workflows passed on the exact current head: Phase 1 `50507899336`; Staging QA `50507899310`; Production branch validation `50507899386`; Monthly Smart Scheduler `50507899371`. The isolated Staging AI Worker deployment step was skipped by its existing condition.
- The protected Preview remains READY at `dpl_B89ejoLcnzYpon5RbaVteu84Jagv`, built from application/test commit `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5`. The current PR head contains release-document changes after that Preview build only. Do not treat the current documentation head as deployed.
- Fresh project issue scans completed for both environments. Production still reports disabled leaked-password protection, two authenticated-executable SECURITY DEFINER availability-removal wrappers, and `pg_net` in `public`; Staging reports only the leaked-password warning. No remediation or project setting change was made.
- The owner-confirmed Production backup from 2026-12-19 remains unverified at artifact level: timestamp, checksum, restore evidence and Storage-object coverage were not inspected. Confirm Storage coverage and retain verifiable artifacts before any Production migration.
- Staging remains at 117 migration entries through `20261218191232`; Production remains at 56 through `20261203152737`. Candidate migrations 1–14 and 17–18 are represented in Staging; candidate 15 and 16 are rollback-tested only and absent from both hosted ledgers. Re-read live ledgers and catalogs immediately before any separately approved Production execution.
- Remaining gates: full owner review/sign-off of all 82 changed paths and the ordered migration/recovery package; verifiable database and Storage backups; Dashboard-level Data API exposed-schema recheck; accepted mutex latency/error thresholds; and separate explicit approvals for Production migrations, merge to `main`, and Production deployment.
- No Production migration, data/config/secrets/Auth/PostgREST/cron change, merge, Production deployment or alias promotion was performed. PR #340 remains Draft and unmerged.

## 12. 2026-12-21 — current-head refresh, migration provenance and owner review status

- **Exact PR identity:** #340 remains open, Draft, mergeable and unmerged on head `4f0e31bdac9d0de5ca3ee3e10443d8889d049b9f`, based on `main` `15edd1d9fb5c799247616a0521258e34c9d67101`. It contains 82 changed paths. The 15 commits after accepted Preview application/test SHA `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5` change only the two release Markdown files; no application source, tests, workflows or SQL migrations changed after that accepted Preview build.
- **Exact-head CI:** all four required workflows passed on the current head: Phase 1 run `50709916210`; Staging QA `50709916221`; Production branch validation `50709916293`; Monthly Smart Scheduler `50709916218`. The isolated Staging AI Worker deployment step was skipped by its existing workflow condition. The current documentation head is not itself deployed.
- **Protected Preview:** deployment `dpl_B89ejoLcnzYpon5RbaVteu84Jagv` remains READY, target Preview, branch `release/2026-12-04`, built from `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5`. Owner-accepted authenticated Preview QA remains applicable to unchanged application/test code; no new Preview deployment was created.
- **PR #346 review:** the owner confirmed review and approval in chat. The GitHub review API rejected a formal APPROVE submission because the authenticated account is the PR author. PR #346 remains open; its five required workflows passed on head `e9752be354939ff4ae5ea0be26e8d9e09d7cc193`. Treat the owner decision as chat-confirmed, not as a recorded GitHub approval or merge authorization. No merge was performed.
- **Live migration ledgers:** read-only refresh reports Staging 117 entries through `20261218191232`, Production 56 through `20261203152737`. Of PR #340's 18 candidate versions, Staging records 16 (1–14, 17–18) and does not record 15 or 16; Production records none. Staging separately records PR #345 versions `20261217010822` and `20261217013303`; do not replay them. Candidate migration 16 (`20261218014500`) is a separate consolidated migration and must not be treated as interchangeable with those PR #345 versions. Candidate migration 15 has the identical blob in PRs #340 and #346 (`fc7d353576956f4617dac49133a3cae07bd27a56`); retain one canonical release copy and preserve PR #346's clean-replay evidence.
- **Live ACL/catalog observations:** read-only checks found public availability-removal RPCs in Staging are SECURITY INVOKER, while Production still has two authenticated-executable SECURITY DEFINER public functions. Staging's private grouped-swap context table denies SELECT to anon, authenticated and service_role; that table is not present in Production before candidate migration 17. Both projects' postgres-owned public function default ACLs still include anon/authenticated EXECUTE before candidate migration 15. No ACL, function, schema, table, ledger, project setting or data was changed.
- **Migration 15/16 status:** both candidate migrations remain unrecorded in either hosted ledger and were tested only in rollback-only Staging transactions. Do not replay PR #345 migrations; do not run candidate 15/16 out of sequence or independently of the reviewed package.
- **Release gates remain open:** complete owner review/sign-off of all 82 changed paths and the ordered 18-migration/recovery package; verify a fresh Production database export and separate Storage-object backup by timestamp, checksum, readable artifact and restore evidence; recheck Dashboard Data API exposed schemas and Production catalogs/ledgers immediately before execution; agree measurable mutex latency/error thresholds and complete representative concurrent-writer testing; and obtain separate explicit approval for Production migrations, merge to `main`, and the single intentional Production deployment.
- **Safety boundary:** no hosted migration, Production data/configuration/secret/Auth/PostgREST/cron change, merge, Production deployment, alias promotion, or new hosted resource was performed. PR #340 remains Draft and unmerged. This refresh is documentation-only.

## 13. 2026-12-21 — refreshed Supabase advisor scan and grouped-offer UI note

Fresh security, performance and health advisor checks were completed read-only at approximately 2026-12-21 07:16 UTC.

- **Production security:** two authenticated-executable public SECURITY DEFINER availability-removal RPC warnings remain; pg_net in public remains one warning; leaked-password protection remains disabled as the previously accepted plan limitation. Two informational RLS-enabled/no-policy findings remain for gms_internal.assignment_operation_context and public.serving_push_queue. No critical-level finding was returned.
- **Staging security:** the availability-removal SECURITY DEFINER and pg_net warnings remain absent. Only the leaked-password-protection warning remains among the warning-level findings. The same two informational RLS findings remain.
- **Performance:** the advisor reports 12 unused-index findings in Production and 16 in Staging. These are informational candidates only; do not drop indexes as part of this release without workload evidence and a separate review.
- **Health:** both projects returned no health-advisor findings.
- **Grouped swap recipient UI:** source review confirms the client-side Accept availability check verifies that source/target schedules exist and have not started, but does not check that each schedule is still published. The database RPC independently revalidates published status and rejects unpublished services, so this is a non-blocking UI consistency issue, not a server-side integrity bypass. No source change was made; any fix would require new exact-head CI and fresh authenticated Preview acceptance.
- All checks were read-only. No migration, index, function, ACL, Auth, project setting, data, Preview or Production deployment change was made.


## 14. 2026-12-22 — refreshed exact-head Preview QA acceptance

- **Exact PR identity:** #340 remains open, Draft, mergeable and unmerged on `bb32097b2fc312a505da7f5503d2366320cdbb45`, based on `main` `15edd1d9fb5c799247616a0521258e34c9d67101`. It contains 84 changed paths.
- **Exact-head CI:** all four required workflows passed: Phase 1 `51104419999`, Staging QA `51104419940`, Production branch validation `51104419986`, and Monthly Smart Scheduler `51104419897`.
- **Protected Preview:** deployment `dpl_8nv7gswEZjyaPi5k5PUWoepUx5NK` reached READY at https://gms-sound-scheduling-system-9xcjlktvc-mike-s6.vercel.app, built from the exact PR head above. SSO protection is enabled. The deployment has Preview target only; no Production alias was changed.
- **Owner QA acceptance:** the owner confirmed on 2026-12-22 that all manual tests went well. The tested scope included declined assignments no longer blocking preference changes; pending/confirmed assignments retaining conflict checks; and the availability, schedule, replacement, and grouped-swap flows. Record this as owner-confirmed QA, not an independently captured test report.
- **Comparison with the earlier 2026-12-19 Preview:** the earlier Preview used application/test SHA `43d7ddd52dde710e02dd33fb71bb020dc11d5cf5`. The intervening application/test delta before the refreshed Preview touched five source files (`useAvailabilityActions.ts`, `coverCandidates.ts`, `eligibility.ts`, `servingDayWorkload.ts`, and the new `servingPreferenceEligibility.ts`) and two test files (`coverCandidates_test.ts` and `currentMonthServingDays_test.ts`). It centralizes serving-preference eligibility across schedule selection and replacement candidate checks, excludes declined assignments from personal upcoming schedules and preference-save conflicts, and adds exact-date/declined-assignment regressions. All of these changes are included in refreshed Preview `dpl_8nv7gswEZjyaPi5k5PUWoepUx5NK`; the owner confirmed the manual QA pass on that exact Preview.
- **Backup and recovery:** owner-managed. The owner confirms backups are established and retains responsibility for ensuring backup/recovery readiness before any approved Production execution; no further evidence request is outstanding.
- **Still-open gates:** finish owner review/sign-off of the 87-path diff and ordered 19-migration package; recheck Dashboard Data API exposed schemas and live Production catalogs/ledgers immediately before any execution; complete representative concurrent-writer and latency assessment and agree thresholds; create and owner-test a fresh protected Preview for the declined-assignment grouped-swap correction; obtain separate explicit approvals for Production migrations, merge to `main`, and the single intentional Production deployment.
- **Safety boundary:** no Production migration, data/configuration/secret/Auth/PostgREST/cron change, merge, Production deployment or alias promotion was performed. PR #340 remains Draft and unmerged.

- **Fresh read-only Production security advisor scan (2026-12-22 18:07 UTC):** two authenticated-executable public SECURITY DEFINER availability-removal RPC findings; one `pg_net`-in-public warning; one leaked-password-protection warning; and two INFO RLS-enabled/no-policy findings (`gms_internal.assignment_operation_context`, `public.serving_push_queue`). These are recorded findings, not new changes. No remediation was performed.
- **Fresh read-only migration ledgers (2026-12-22):** Staging remains 117 entries through `20261218191232`; Production remains 56 through `20261203152737`. Of the 19 candidate versions, Staging records 1–14 and 17–18; 15, 16 and the new 19 (`20261223090000`) are not recorded. Production records none of the 19 candidate versions.


## 15. 2026-12-23 — grouped-swap declined-assignment parity correction

- Focused review found the grouped same-day swap creator and administrator executor still counted declined assignments when rebuilding the mandatory source bundle and recipient target bundle, while the current client and replacement flow exclude declined assignments.
- Added forward-only migration `20261223090000_gms_grouped_swap_declined_assignment_exclusion.sql`. It patches the existing private creator/executor definitions using exact, fail-closed anchors, preserves environment-specific function bodies, excludes declined assignments from bundle construction, and rejects a source/target assignment that becomes declined before administrator approval.
- Updated the Requests client to omit declined source and recipient assignments. Extended the rollback-only grouped same-day swap approval fixture with one declined assignment on each side; both must remain with their original servant while the active 2-to-3 bundle exchanges successfully.
- This edge case was not covered by the prior owner QA pass. All four required workflows now pass on `32d7a33c08fc888a7f0a0377398c6e3009bb9dad`; the rollback-only Staging SQL regression applied the migration twice and passed the full 2-to-3 grouped-swap approval fixture with declined rows on both sides. A fresh protected Preview and owner QA pass are still required before accepting this new correction. No Preview was created.
- PR #340 remains Draft and unmerged. No Production migration, merge, or deployment was performed.


## 16. 2026-12-23 — owner acceptance of scheduling performance release thresholds

The owner explicitly accepted the proposed database/RPC-level performance thresholds in chat on 2026-12-23. These are now the release criteria for the representative Staging concurrency evidence; they do not authorize Production execution.

| Workload | Accepted p99 threshold |
|---|---:|
| Authenticated member reads under write load | ≤ 200 ms |
| Admin assignment mutations and admin schedule saves | ≤ 500 ms |
| Availability writes | ≤ 1,000 ms |
| Replacement-request RPC | ≤ 700 ms |

**Required correctness and cleanup conditions:** zero failed transactions, deadlocks, statement timeouts, lock timeouts, unexpected write failures, residual benchmark rows, or lock waiters after each run. A run that breaches a threshold or any correctness/cleanup condition is a stop condition pending review; do not weaken the global scheduling write mutex or its triggers as an ad hoc response.

**Evidence and interpretation:** the existing bounded Staging samples recorded zero failed transactions in every tested stream. Reported p99 values were 609.05 ms for the replacement-request RPC; 895.56 ms for availability writes (maximum 1,006.13 ms); 124.88 ms for authenticated member reads during availability writes; 398.04 ms for admin assignment mutations; 392.99 ms for admin schedule saves; and 128.79 ms for authenticated member reads during admin writes. Thus the observed p99 values are within the accepted limits, although the availability sample's single maximum was slightly above 1,000 ms. The acceptance criterion is p99, not maximum latency.

A fresh read-only Staging snapshot at 2026-12-23 11:22:03.397596 UTC reported zero competing active sessions, zero lock waiters and zero ungranted locks. Health advisor returned no findings; performance advisor returned 16 informational unused-index notices. No index was changed. Candidate migration `20261223090000` remains absent from the hosted Staging migration ledger because it was tested only inside a rollback-only transaction.

**Limitations:** these are short, single-run database/RPC measurements, not sustained-capacity evidence and not end-to-end HTTP/PostgREST/Edge/browser latency. The release gate records the scope actually measured; do not describe it as an end-to-end latency test. Re-run only if a relevant application/database change or a material workload/environment change invalidates the evidence.

**Safety boundary:** this acceptance records performance criteria only. PR #340 remains Draft and unmerged. It does not authorize Production migrations, merge to `main`, or Production deployment; each still requires separate explicit approval. No Production state was changed.

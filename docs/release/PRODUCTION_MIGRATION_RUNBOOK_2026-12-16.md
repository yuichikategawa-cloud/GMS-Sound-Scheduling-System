# GMS Production Migration Runbook — 2026-12-16

> **Status: preparation only. NOT AUTHORIZED FOR EXECUTION.** This document records the proposed order and the required preflight, verification, stop, and recovery controls. It does not authorize applying SQL, merging PR #340, or deploying Production.

## 1. Release identity and environment boundary

| Item | Current recorded value |
|---|---|
| GitHub repository | `yuichikategawa-cloud/GMS-Sound-Scheduling-System` |
| Release PR | #340 — open, Draft, unmerged |
| Release branch | `release/2026-12-04` |
| Last fully validated application-code SHA | `30c51f1c914b881d8fef1bfe3bac83675e7bf508` |
| Release PR status | #340 remains open, Draft, unmerged; fetch live head again before execution |
| Production main baseline | `15edd1d9fb5c799247616a0521258e34c9d67101` |
| Production Supabase project | `zqpmzvhudxprzdfijrtu` |
| Staging Supabase project | `uurgomjrsvzfmcpsnitu` |
| Exact application-code Preview | https://gms-sound-scheduling-system-pakyca0zc-mike-s6.vercel.app |
| Preview deployment | `dpl_ECCUQzvvZ7AEzNAkYyZDUB7t4K6t` — READY, SSO protected, Staging-backed; built from the application-code SHA above |

The current candidate's four exact-head GitHub Actions workflows passed. That establishes repository/CI validation, not Production migration authorization.

**Strict boundary:** Until separately approved, do not apply SQL or change data, secrets, Auth, PostgREST, Vercel Production settings, aliases, scheduled jobs, or Production deployment. Do not merge PR #340 to `main`.

## 2. Current migration crosswalk

Read-only project and migration-ledger checks on 2026-12-16 reported:

- Production: `ACTIVE_HEALTHY`, 56 recorded migrations through `20261203152737`.
- Staging: `ACTIVE_HEALTHY`, 113 recorded migrations through `20261216092829`. The newest entry is `gms_grouped_swap_recipient_expiry_guard`.
- All 14 candidate migrations below are represented in the Staging ledger and are ahead of the Production ledger. The fourteenth migration was applied to Staging on 2026-12-16 and verified with a rollback-only runtime probe. Do not replay any of them on Staging. Re-read both live ledgers immediately before any eventual Production execution; never rely on this snapshot as a substitute for the final preflight.

## 3. Ordered candidate migration manifest

Run strictly in timestamp order. Each file contains its own top-level `BEGIN;` and `COMMIT;`; the 14-file package is **not** one atomic transaction. A later failure does not roll back earlier migrations that have committed.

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

## 4. Mandatory preflight — before the first Production statement

The operator must capture and review a fresh, timestamped record of all the following:

1. **Identity and branch:** confirm PR #340 still points to the reviewed exact head, all required workflows pass, the Preview is READY, and its environment remains Staging-only.
2. **Project identity:** independently confirm the target Supabase project ref is `zqpmzvhudxprzdfijrtu` (Production), not `uurgomjrsvzfmcpsnitu` (Staging).
3. **Migration ledger:** fetch the live Production and Staging ledgers again. Confirm each of the 14 versions is absent from Production and represented in Staging. Investigate any partial, renamed, or unexpected version before proceeding.
4. **Data API exposed schemas:** directly inspect the hosted Production PostgREST/Data API exposed-schema configuration. Confirm `gms_internal` is not in the exposed schema list. A missing `pgrst.db_schemas` entry in `pg_roles`/database settings or a schema-cache relation count is not sufficient proof. Save the actual configuration evidence and compare the complete list with the approved API design.
5. **Internal schema ACLs:** capture `gms_internal` schema ACL, function ownership, SECURITY DEFINER/INVOKER flags, `search_path`, and function EXECUTE grants. Validate the public wrapper → private implementation paths used by the application. Do not revoke the existing authenticated `USAGE`/EXECUTE contract ad hoc; any ACL redesign requires a separate reviewed migration.
6. **Catalog snapshot:** capture before-state definitions and ACLs for affected tables, columns, indexes, policies, triggers and RPC signatures, plus current row counts for the affected business tables. Keep the snapshot with the release record.
7. **Backup and restore point:** the user confirmed on 2026-12-16 that regular Production backups are maintained and ready. Before execution, the operator must record the actual backup/PITR restore point identifier or timestamp, retention/availability, and the tested or documented restore path. The connected tools did not independently verify a backup artifact; do not describe this user confirmation as an inspected restore point.
8. **Application/operational window:** agree an execution window and acceptable lock-wait, latency and error thresholds. Migration 12 creates a global write serialization boundary across its listed tables. Use the existing Staging environment for any remaining representative concurrent read/write assessment; do not create a new paid project or hosted resource.
9. **Approval:** obtain separate explicit approval for (a) Production database migrations, (b) PR #340 merge to `main`, and (c) Production deployment. Approval of this runbook or a Preview review is not approval for those later actions.

### Data API gate — current evidence and unresolved requirement

Fresh read-only checks on 2026-12-16 confirm:

- Production `gms_internal`: schema USAGE is true for `authenticated` and `service_role`, false for `anon`; no CREATE was observed for authenticated or anon. Staging has the same schema-usage boundary.
- **`net` is also a Data API exclusion requirement.** In both Production and Staging, schema USAGE on `net` is true for `anon`, `authenticated` and `service_role`. Catalog membership checks show the `pg_net` extension functions live in `net` in both projects; `net.http_get`, `net.http_post`, `net.http_delete`, `net.http_collect_response` and the other extension member functions are executable by both `anon` and `authenticated`. If `net` were included in PostgREST's exposed schemas, those RPCs could be reachable through the Data API. The `pg_extension.extnamespace` difference (`public` in Production, `extensions` in Staging) does not change the actual member-function schema (`net`).
- Production `authenticator.rolconfig` contains only `session_preload_libraries=supautils, safeupdate`, `statement_timeout=8s` and `lock_timeout=8s`. `current_setting('pgrst.db_schemas',true)` and `current_setting('pgrst.db_extra_search_path',true)` both return NULL. This does not reveal a PostgREST environment/config-file value.
- A fresh Production PostgREST log search for schema/config events in the last 24 hours returned no matching events. Staging's most recent cache reload logged 22 Relations, 30 Relationships and 37 RPCs, but the event does not expose the exact schema-name list. Counts are not proof of the exposed-schema setting.
- The connected Supabase project metadata and SQL tools do not expose the hosted Data API configuration field. The authoritative read is the Supabase Management API `GET /v1/projects/{ref}/postgrest`; it returns `db_schema`. The current official API reference specifies OAuth scope `rest:read` or fine-grained token permission `data_api_config_read`. The newer `GET /v2/projects/{ref}/config` response also includes `api.db_schema` and requires `data_api_config_read` among its fine-grained permissions.

**Read-only operator verification (no configuration change):**

1. In the Supabase Dashboard, open [Production → Integrations → Data API](https://supabase.com/dashboard/project/zqpmzvhudxprzdfijrtu/integrations/data_api/settings). Read the **Exposed schemas** field only. Do not press Save or change the selection during this verification.
2. Alternatively, use a Supabase Management API personal access token with only `data_api_config_read` permission (or an OAuth token with `rest:read`). On macOS/Linux with `curl` and Python 3, run the following. It stores the token briefly in a mode-0600 temporary curl config file, never places it in the command line, prints only `db_schema`, and removes the file on exit:

```bash
set -euo pipefail
umask 077
token_config="$(mktemp)"
trap 'rm -f "$token_config"' EXIT
read -r -s -p 'Supabase Management API token: ' SUPABASE_ACCESS_TOKEN
printf '\n'
printf 'header = "Authorization: Bearer %s"\n' "$SUPABASE_ACCESS_TOKEN" > "$token_config"
unset SUPABASE_ACCESS_TOKEN
curl --silent --show-error --fail --config "$token_config" \
  'https://api.supabase.com/v1/projects/zqpmzvhudxprzdfijrtu/postgrest' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["db_schema"])'
```

3. Share only the resulting comma-separated schema list, project ref `zqpmzvhudxprzdfijrtu`, and the time checked. Never paste the Management API token or full API response into chat.
4. Pass only if neither `gms_internal` nor `net` is present as a complete comma-separated schema entry. If either appears, stop and retain the blocker; do not patch the setting without a separately reviewed/approved change.

**Why this matters:** Production still has the two legacy availability-removal functions in `public` as SECURITY DEFINER functions. In Staging, migration 13 moved their implementations into `gms_internal`; the public signatures are now SECURITY INVOKER wrappers. The private implementations remain SECURITY DEFINER and executable by `authenticated`, while authenticated still has schema USAGE on `gms_internal`. The separate `net` schema also has anon/authenticated USAGE and EXECUTE on its pg_net functions. Therefore the hosted Data API must exclude **both `gms_internal` and `net`**. The migration intentionally does not revoke authenticated schema USAGE or the private function EXECUTE grant because the public invoker wrappers need them.

**Gate remains unresolved:** Do not apply migration 13 to Production until the authoritative hosted setting proves that **neither `gms_internal` nor `net` appears in the exposed-schema list**, or authorized negative/positive API probes conclusively demonstrate those schemas are not reachable. Capture the exact returned `db_schema` value, project ref and check time in the release record. Do not modify the setting simply to make the check pass; verification must remain read-only.

### Current Supabase security-advisor comparison (2026-12-16)

Read-only `get_issues(type='security', severity='warning')` comparisons and catalog checks show:

- **Production:** Auth leaked-password protection disabled (one warning); two authenticated-callable public SECURITY DEFINER availability-removal RPCs (one warning group, two affected functions); `pg_net` installed in `public` (one extension warning). No critical security issue was returned by this warning-threshold scan.
- **Staging:** the two availability-removal SECURITY DEFINER findings are absent. Catalog state matches the intended migration-13 boundary: private `gms_internal` implementations are SECURITY DEFINER; public functions with the same signatures are SECURITY INVOKER; both expose authenticated EXECUTE and deny anon EXECUTE. This is direct evidence that migration 13 removes the specific public-function lint finding on Staging.
- **The remaining `pg_net` warning is a known, separately deferred parity difference.** Both projects have `pg_net` version `0.20.4`; `pg_extension.extnamespace` is `public` in Production and `extensions` in Staging, while the extension member functions reside in `net` in both. The existing `docs/release/PRODUCTION_PARITY_RELEASE_RUNBOOK_2026-11-23.md` records version 0.20.4 as non-relocatable and says moving it requires extension replacement/reinstallation. Do not relocate or reinstall it as part of this release; instead, ensure `net` is excluded from the Data API.
- **Leaked-password protection is a known plan limitation, not a release action.** The prior parity runbook records the user's confirmation that this Supabase Pro-only Auth feature is unavailable on the current plan. It is disabled in both environments; do not change Auth settings or block this release on it absent a subscription change.
- Informational RLS-enabled/no-policy findings relate to `gms_internal.assignment_operation_context` and `public.serving_push_queue`; the prior parity runbook records these as deliberate service-only/private tables without anon/authenticated table privileges. Do not add permissive policies.
- The Production security scan therefore has one migration-13-specific warning group that is absent in Staging, plus the two known non-release items (`pg_net` namespace and leaked-password protection). Keep the Data API schema-exclusion gate separate: the Staging lint improvement does not prove the Production hosted `db_schema` value.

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

### Additional checkpoint after migration 14

- Verify `gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])` remains SECURITY DEFINER with `search_path=pg_catalog, public, pg_temp`, authenticated EXECUTE true and anon EXECUTE false.
- Verify `public.respond_grouped_swap_offer(uuid,boolean,uuid[])` remains a SECURITY INVOKER wrapper to the private function.
- Verify the global scheduling write mutex is acquired before row locks; the parent serving request is locked and must still be pending for acceptance.
- Verify every source and offered target assignment still exists, belongs to the expected servant, and maps to a published service with a future Asia/Jakarta start time. Check that `clock_timestamp()` is captured after lock waits.
- Verify recipient decline remains available after service start or parent-request resolution.
- Re-run the rollback-only Staging runtime probe: reject late source and resolved-parent acceptance, permit decline, and confirm all fixture/auth-link changes roll back.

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

## 7. Current gate status (2026-12-16)

| Gate | Current status |
|---|---|
| PR #340 exact-head CI | 4/4 passed |
| Exact-head protected Preview | READY |
| Staging migration package represented | Yes; all 14 candidate migrations are represented; newest version `20261216092829`; do not replay |
| Production migration package | 14 versions still ahead |
| Staging migration ledger | 113 entries through `20261216092829`; newest grouped-swap expiry guard applied and runtime-verified |
| User-confirmed regular backup readiness | Confirmed; restore point not independently inspected |
| Direct hosted PostgREST exposed-schema proof | **Unverified — blocker** |
| Authenticated end-to-end Preview acceptance (issues #8/#9) | Pending; both issues remain open |
| Representative mutex write-throughput/latency assessment | **Partial**; Staging DB-level replacement, availability, assignment and schedule writes plus authenticated member reads measured; end-to-end HTTP/PostgREST latency and SLO thresholds remain unmeasured |
| Production migration approval | Not granted |
| Merge to `main` / Production deployment approval | Not granted |

No Production changes were made while preparing this runbook.

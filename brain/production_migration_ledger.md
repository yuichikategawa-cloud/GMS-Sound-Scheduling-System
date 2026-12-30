
# Production Migration Ledger

_Last updated: 2026-12-25 (Asia/Jakarta)_

## Purpose and operating rules

This file is the durable, append-only record of Production database migrations for GMS releases. Keep it alongside the agent brain so future work can verify what was applied without relying on chat history.

- Record the repository migration filename/version, exact source commit, Staging version/name, Production version/name, execution result, verification evidence, and any ledger reconciliation.
- Verify live remote migration ledgers after every migration. A successful SQL result alone does not prove the expected migration version was recorded.
- The 14-digit version in the repository migration filename is the canonical version. Preserve the actual version returned by the tool as an audit note if it differs.
- Never rerun a schema migration merely to correct migration history. If a connected tool assigns an execution-time version, verify the recorded SQL and reconcile only the matching ledger version using a guarded, single-row operation after owner authorization. Stop if the source row is ambiguous or the canonical version already exists.
- Keep Production schema migration approval separate from Production application deployment approval.

## 2026-12-25 — Service-specific servant role eligibility

### Release identity

- Feature PR: #347, merged into develop.
- Production release PR: #348, squash-merged into main.
- Production release commit: aafbced8c4e614407514bb78d6002f13ef5ccc49.
- Production release manifest: docs/release/PRODUCTION_RELEASE_CANDIDATE_2026-12-25_SERVICE_ELIGIBILITY.md.
- Production project: zqpmzvhudxprzdfijrtu.
- Staging project: uurgomjrsvzfmcpsnitu.
- Owner approval: explicit approval to apply both listed migrations to Production, received 2026-12-25.
- Production deployment: not performed; remains a separate explicit approval gate.

### Canonical migration crosswalk

| Order | Repository migration | Source file SHA | Staging ledger version/name | Production ledger version/name | Result |
|---:|---|---|---|---|---|
| 1 | 20261224134234_gms_servant_location_role_service_eligibility.sql | f9af25bf082e118d902fb435b963262c6aef5926 | 20261224134234 / 20261224134234_gms_servant_location_role_service_eligibility | 20261224134234 / 20261224134234_gms_servant_location_role_service_eligibility | Applied and verified |
| 2 | 20261225020117_gms_recurring_only_service_eligibility.sql | b85e3cc4b7e8d3100fe7598215fb1d14bd58cc73 | 20261225020117 / gms_recurring_only_service_eligibility | 20261225020117 / 20261225020117_gms_recurring_only_service_eligibility | Applied and verified |

### Execution-time ledger reconciliation

The connected Supabase apply_migration action assigned execution-time versions rather than the repository's canonical filename versions. The SQL was applied successfully and the exact rows were then reconciled in supabase_migrations.schema_migrations using guarded transactions that changed only the version field:

| Migration | Temporary execution-time version | Final canonical version | Guard |
|---|---|---|---|
| Order 1 | 20261225052046 | 20261224134234 | Exactly one row matched both temporary version and migration name; canonical version was absent; exactly one row updated |
| Order 2 | 20261225052940 | 20261225020117 | Exactly one row matched both temporary version and migration name; canonical version was absent; exactly one row updated |

The recorded SQL statement was retained in the migration ledger. No schema migration was rerun or rolled back to fix either version mismatch. Final list_migrations output confirmed both canonical versions in Production. The Production latest migration after this release is 20261225020117. The pre-existing Production migration 20261224055714 was not replayed.

### Production verification

- Both Production and Staging reported ACTIVE_HEALTHY.
- Eligibility table exists with primary key (servant_id, location_id, role), lookup index, RLS enabled, and the authenticated-read policy.
- Table access: authenticated SELECT allowed; authenticated INSERT denied; anon SELECT denied.
- Private setter is SECURITY DEFINER with an empty search path; public wrapper is SECURITY INVOKER. Execute is allowed to authenticated and denied to anon for both.
- Monthly-plan function contains the service allow-list enforcement, recurring-template check, and special-service exclusion.
- Setter validates only active recurring service templates.
- Special/off-template services remain exempt from this saved recurring-service allow-list; other scheduling constraints remain in place.
- Eligibility table row count is 0 after migration; no user-specific rules were inserted by the migrations.
- Eligibility table has no triggers.
- The owner confirmed the Production Data API exposed-schema list excludes both gms_internal and net.
- Read-only Production baseline immediately before migration: 45 servants, 3 locations, 21 service templates, 129 schedules. No application schedule data was modified by these migrations.
- Post-merge CI passed on the exact Production release commit; exact run IDs are recorded in the release audit and conversation.

### Existing advisor findings — not introduced or changed by this release

- Info: gms_internal.assignment_operation_context has RLS enabled with no policies.
- Info: public.serving_push_queue has RLS enabled with no policies.
- Warning: pg_net extension is installed in public.
- Warning: leaked-password protection is disabled.
- Staging previously reported an RLS-initplan performance warning on the eligibility table's authenticated-read policy. Any remediation is a separate scoped task and is not included in this release.

### Remaining release gate

- Completed: main merge, Production migration 1, Production migration 2, canonical ledger verification, object/security/function verification.
- Not completed: Production Vercel deployment and post-deployment smoke checks.
- Required next approval: explicit owner approval for one intentional Production deployment tied to commit aafbced8c4e614407514bb78d6002f13ef5ccc49. Do not deploy based solely on migration approval.


## 2026-12-25 — Production application deployment completed

### Deployment identity

- Owner approval: explicit approval for one intentional Production deployment, received 2026-12-25.
- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`.
- Production branch and commit: `main` / `aafbced8c4e614407514bb78d6002f13ef5ccc49`.
- Vercel project: `gms-sound-scheduling-system` (`prj_mKARDl6G5oR5jEF0x6P2tzQqAF9K`).
- Deployment ID: `dpl_HURytgSPkhba5ZKCfr8rHU2Dp83D`.
- Deployment URL: `https://gms-sound-scheduling-system-lx5i8liw0-mike-s6.vercel.app`.
- Target/state: Production / READY.
- Production aliases assigned: `gms-sound-scheduling-system.vercel.app`, `gms-sound-scheduling-system-mike-s6.vercel.app`, and `gms-sound-scheduling-system-git-main-mike-s6.vercel.app`.
- Deployment count: zero records existed for the approved SHA immediately before the create call; exactly one READY Production deployment exists for the SHA after completion. No redeploy or second create call was made.
- Git auto deployment remains disabled in `vercel.json`; no ongoing automatic deployment behavior was enabled.

### Build and post-deployment verification

- Exact-commit GitHub workflows: Production branch validation and Phase 1 validation with full test set both completed successfully on `aafbced8c4e614407514bb78d6002f13ef5ccc49`.
- Vercel build: TypeScript compilation passed; Vite production build passed; 1,735 modules transformed.
- Non-blocking build warnings: unknown npm `cache-dir` environment config; `esbuild@0.25.12` install-script allow-list notice; main minified JS chunk approximately 501.95 kB, above the 500 kB Vite warning threshold. No build failure.
- Production alias root returned HTTP 200 with the expected GMS app title and root mount. `/manifest.webmanifest`, main JavaScript bundle, main CSS bundle, Monthly Smart Scheduler lazy chunk, and Servant Information Panel lazy chunk each returned HTTP 200.
- Vercel runtime errors query found no runtime errors in the sampled 15-minute post-deployment window; no error/fatal runtime logs were returned for the deployment in that interval.
- Verification boundary: the agent verified deployment identity, status, aliases, static app shell/assets, and Vercel runtime error reporting. It did not perform an authenticated interactive user session or mutate application data. The owner had previously completed authenticated QA on the Staging-backed release Preview; the 29 paths in the release manifest had identical Git blob SHAs between that Preview commit and the Production release commit.

### Release status supersession

This deployment record supersedes the earlier “Remaining release gate” entry above that stated Production deployment and post-deployment smoke checks were not completed. The database migrations and their verification remain recorded in the sections above; no migrations were rerun during application deployment.


### Owner-confirmed interactive verification

- On 2026-12-25, the owner confirmed that Production login and workflow checks are okay after deployment.
- This closes the manual authenticated-verification follow-up. It records owner-reported QA only; no additional application/database changes or second deployment were made.


<!-- Reconciliation of PR #353: the following original dated records are preserved verbatim as historical snapshots; status and pending gates reflect their original dates, not current state. Later records and verified current repository state take precedence. -->
## 2026-12-25 — Availability UI Production application deployment completed (no migrations)

### Deployment identity

- Owner approval: explicit approval for one Production deployment of the exact merged commit, received 2026-12-25.
- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`.
- Release PR: #352, merged to `main`; merge commit `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- Vercel project: `gms-sound-scheduling-system` (`prj_mKARDl6G5oR5jEF0x6P2tzQqAF9K`).
- Production deployment: `dpl_6T7p7uC4E7GwLWsXdgW38b5xnPpy`.
- Deployment URL: `https://gms-sound-scheduling-system-cqn6qm3x8-mike-s6.vercel.app`.
- Target/state: Production / READY.
- Assigned aliases: `gms-sound-scheduling-system.vercel.app`, `gms-sound-scheduling-system-mike-s6.vercel.app`, `gms-sound-scheduling-system-git-main-mike-s6.vercel.app`.
- Exact-SHA Production deployment count: one.
- Git automatic deployment remains disabled in `vercel.json`; no Vercel project/environment settings were changed.

### Build and post-deployment verification

- Post-merge exact-commit workflows: Production branch validation and Phase 1 full test set both passed on `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- Vercel TypeScript and Vite build passed; 1,735 modules transformed.
- Non-blocking build warnings: npm unknown `cache-dir` environment config; esbuild install-script allow-list notice; main JS bundle approximately 501.95 kB (Vite warning threshold 500 kB).
- Primary Production root and `/manifest.webmanifest` returned HTTP 200.
- Main JavaScript/CSS, AvailabilityWorkspace JavaScript/CSS, PaginationControls JavaScript/CSS, MonthlySmartScheduler JavaScript, and ServantInformationPanel JavaScript all returned HTTP 200.
- Vercel runtime error clusters: none in the sampled 15-minute window. Error/fatal runtime log query scoped to the new deployment returned no records.

### Database and approval boundary

- This release is application-only. **No database migration was applied**, no migration ledger row was changed, and no application data was modified.
- The initial deployment create request omitted the Vercel target and created a non-Production deployment `dpl_6VWU96uUFTEgcZyddz5T96LGo1UB` (`target: null`). It was not promoted; the alias list for that deployment is empty. The approved Production deployment above was created separately with the explicit Production target. Exactly one Production deployment exists for the approved SHA.
- The owner has not yet reported a fresh authenticated Production UI check for this release; the agent did not use credentials or mutate application data.

# Production–Staging parity reference

**Last verified:** 26 November 2026 (Asia/Jakarta)  
**Purpose:** Reuse this record before future releases so that the same Production–Staging investigation is not repeated unnecessarily. Update the dated audit section only when a new read-only comparison establishes a changed state.

**Read the [GMS Implementation and Release Rules](../IMPLEMENTATION_AND_RELEASE_RULES.md) before starting work.**

**Current branch inventory:** The [Main / develop release inventory dated 27 November 2026](./MAIN_DEVELOP_RELEASE_INVENTORY_2026-11-27.md) records the current Git tree comparison, Production-only migration files, already completed Production reconciliation, and the release-snapshot preservation rule. That handbook is the durable authority for implementation, Git workflow, approval gates, testing, product behavior, and deployment rules. This file remains the dated record of observed Production/Staging parity.

## Protected release rules

1. **Drift-only promotion.** Promote only a verified Production requirement that is genuinely absent from Production. Before proposing SQL, prove that no equivalent object or behavior already exists under another migration name/version.
2. **Never promote Staging-only SQL or data into Production.** Staging may contain experiments, test support, additional overloads, bootstrap scripts, or branch-specific migrations.
3. **Do not compare migration counts as a parity test.** Migration filenames, version timestamps, and names may differ even when the resulting objects are equivalent.
4. **Do not wholesale-merge `develop` into `main` or `main` into `develop`.** Their histories are intentionally divergent from selective reconciliation and squash-merge release practices. Ahead/behind counts are expected historical metadata, not an application-parity measurement or a reason to merge branches wholesale.
5. **Reconcile by evidence, not commit ancestry.** Compare exact source files/blob identities, tests, workflow definitions, migration provenance, live database catalogs, and runtime behavior as separate layers. Promote only selected, reviewed changes that are required by the target environment. A squash merge creates a new commit identity; do not try to reconstruct feature ancestry from commit counts.
6. **Production requires a separate release gate.** The Vercel project is Git-connected. A merge to `main` may trigger a Production deployment. Confirm the PR head, base, checks, and deployment implications before merging. Do not run Production migrations, change Production functions/secrets/cron, or deploy Production without explicit approval.
7. **Keep Production's narrower privileges.** A broader Staging GRANT is not a missing Production capability when the application only needs a narrower column-level privilege. Never copy broad Staging grants into Production for convenience.
8. **No data parity operation by default.** This audit compared database catalogs and selected configuration metadata, not application rows or user data. Do not copy Staging business data to Production.

## Environment identifiers

| Environment | Supabase project ref | Use |
|---|---|---|
| Production | `zqpmzvhudxprzdfijrtu` | Live application database |
| Staging | `uurgomjrsvzfmcpsnitu` | Validation and migration rehearsal |

Vercel project: `gms-sound-scheduling-system`, project ID `prj_mKARDl6G5oR5jEF0x6P2tzQqAF9K`. It is Git-linked to this repository. The approved Production deployment following PR #154 was commit `8014df20d3f0641869151f446734254bcd062487`.

## Audit baseline: 26 November 2026

### Git

- `main`: `8014df20d3f0641869151f446734254bcd062487` (Production release).
- `develop`: `5cac9c3a3475c59cbfc510d84034f30121a4a6bf` at the initial audit time, before the later documentation/CI PR #155 integration.
- The two branch histories are divergent. The GitHub compare endpoint reported 634/15 commit differences at the initial audit snapshot because the release history has been selectively reconciled and squash-merged. After PR #155 was squash-merged into `develop`, the compare report was 635 ahead / 15 behind. These values are historical graph metadata, not missing source-change counts.
- At the initial audit time, all 34 application source paths surfaced by the two-way compare had identical blob SHAs on `main` and `develop`.
- **Permanent interpretation:** this divergence is expected and intentional. Do not launch another wholesale merge, history rewrite, reset, or force-push to make the graph appear aligned. For future releases, record the current branch SHAs and compare the actual changed paths and behavior. A commit-count change alone does not establish drift.

### Live database catalog

The following counts were read directly from both databases, not inferred from migrations:

| Object | Production | Staging | Result |
|---|---:|---:|---|
| All inspected tables | 69 | 69 | Same names and RLS-enabled flags |
| Public and internal application relations | 23 | 23 | Same |
| Application columns | 191 | 191 | Same definitions; two internal column ordinal positions differ |
| Constraints | 113 | 113 | Same |
| Indexes | 78 | 78 | Same |
| RLS policies | 57 | 57 | Same |
| Triggers | 24 | 24 | Same |
| Routines before Staging cleanup below | 78 | 82 | Four Staging-only overload/wrapper entries |

The catalog comparison covered `public` and `gms_internal`. It did not compare row data.

### Grouped-swap overload cleanup (completed on Staging)

Staging originally had an obsolete single-assignment RPC in addition to the supported array-based, multi-service RPC.

**Applied to Staging only:** migration version `20261126010341`, name `gms_remove_legacy_single_assignment_grouped_swap_rpc`.

Removed:
- `public.create_grouped_swap_offer(uuid, uuid, date, uuid, text)`
- `gms_internal.create_grouped_swap_offer(uuid, uuid, date, uuid, text)`

Preserved:
- `public.create_grouped_swap_offer(uuid[], uuid, date, uuid, text)`
- `gms_internal.create_grouped_swap_offer(uuid[], uuid, date, uuid, text)`

The drops used `RESTRICT`, not `CASCADE`, followed by a PostgREST schema-cache reload. The post-apply read-only check confirmed both scalar signatures are absent and both array signatures remain. Production was not changed. This cleanup removes only the obsolete overloads; it does not change the supported grouped-swap behavior or database data.

### Remaining Staging-only routines

The two remaining Staging-only routine entries from this audit are the public and internal wrappers for `admin_replace_weekend_schedules_atomic(jsonb)`.

The current frontend schedule paths inspected during the audit did not call this RPC. **Do not remove it automatically.** Keep it classified as a Staging-only legacy/compatibility candidate until migration provenance, SQL regression tests, and any operational callers are checked.

### Function behavior and job differences

- `public.gms_generate_daily_serving_reminders()` differs: Production additionally emits D-1 reminders for pending assignments scheduled for the next Jakarta day. Staging runs profile-verification and availability-deadline reminders but does not have that assignment-reminder loop.
- Production has six active cron jobs; Staging had three at audit time. Both have D-1 automatic confirmation, push dispatch every 30 seconds, and cron-history cleanup every five minutes. Production additionally schedules expired-availability cleanup, daily reminders, and notification/audit retention.
- Production retention behavior deletes notifications/push-queue records after 30 days and audit logs after 14 days. The cleanup function definition matched between environments.
- Other function source differences were mostly comments/formatting or normalized to equivalent definitions. Avoid treating raw function-text hashes as proof of a behavioral difference.

Treat Production's reminder and maintenance jobs as intentional live behavior until an explicit decision is made to exercise them in Staging. Do not rewrite Production's reminder function from Staging.

### Permissions, extensions, and secrets

- Production's authenticated GRANTs on notifications are narrower. It has the specific column-level UPDATE privilege on `serving_notifications.is_read` needed by the current app; Staging has broader table-level grants. The current mark-as-read path is allowed in Production. Preserve the narrower Production permissions.
- `pg_net` is installed in schema `public` in Production and `extensions` in Staging. Both have the same installed version and `net` functions. Treat this as a configuration difference; do not change it as part of an unrelated parity release.
- The three push Vault secret names match in both environments: `gms_push_project_url`, `gms_push_anon_key`, and `gms_push_dispatch_secret`. Secret values were not retrieved or compared.
- The `username-login` and `dispatch-push` Edge Function source files match between environments. Their version numbers differ (Production 8/7; Staging 3/4). Function source equality does not establish that environment secrets/settings are equal.

### Advisor baseline

Both projects reported the same security findings for:
- RLS-enabled tables with no policies (`gms_internal.assignment_operation_context` and `public.serving_push_queue`).
- Two authenticated-callable SECURITY DEFINER availability-removal RPCs; their function bodies explicitly enforce admin authorization for review and caller/servant ownership for requests.
- Leaked-password protection disabled.

Production additionally reports the `pg_net`-in-`public` extension warning. Both projects show unused-index informational findings. Re-run advisors before any relevant security change; do not automatically apply broad remediations.

### Migration history

At audit time:
- Production: 55 recorded migrations.
- Staging: 97 recorded migrations.
- Exact migration-name overlap: 40.

This difference is expected from environment-specific bootstrap, promotion, and equivalent migrations under different versions/names. Never copy the 97 Staging ledger entries to Production or attempt to equalize counts.

## CI and regression coverage at audit time

The branch workflow files were not identical. `main` had six additional test invocations compared with the corresponding `develop` workflows, covering registration, availability removal, admin availability notifications, monthly serving-day limits, grouped-swap migration checks, and grouped-swap recipient behavior. Some main-only test files referenced Production-specific migration filenames that do not exist on `develop`; do not copy those tests verbatim if their expected SQL is branch-specific.

The `develop` branch already had stronger Staging-specific assertions in several files:
- `tests/availability/removalApprovalAndInboxFilters_test.ts` includes creator/removal workflow and decision notification assertions.
- `tests/availability/recurringWeekPatternsMigration_test.ts` tests the Staging week-pattern and weekend-occurrence migrations.
- `tests/servants/monthlyServingDaySoftLimit_test.ts` checks Staging's idempotent baseline and max-10 migrations.
- `tests/requests/groupedSwapOfferMigration_test.ts` tracks the current Develop migration sequence.

Keep these Staging-specific assertions; reconcile CI execution rather than replacing them with Production-specific expectations. The approved grouped-swap UI is the **whole-bundle accept/decline** interaction, not per-service checkbox selection.

## Repeatable pre-deployment procedure

Perform these checks before each Production release:

1. Read the [Implementation and Release Rules](../IMPLEMENTATION_AND_RELEASE_RULES.md) and this file first. Record the latest verified `main` and `develop` SHAs and identify what has changed since this baseline.
2. Compare current branch file contents in both directions. Treat source, tests, workflow configuration, migrations, and environment settings as separate categories. Do not use ahead/behind counts as a reason for wholesale merging.
3. Compare live Production and Staging catalogs read-only: tables/columns, constraints, indexes, RLS policies, grants, functions and signatures, triggers, enums, and relevant extension placement.
4. Compare cron job names/schedules/active flags and inspect command definitions. Separate app behavior from environment-specific schedules.
5. Compare Edge Function source and version metadata. Compare only secret names unless an explicit secret audit is approved; never print secret values.
6. Compare migration ledgers for provenance, then verify the actual object definitions. A same-named migration is not proof that the objects are equivalent; a differently named migration is not proof of a gap.
7. Classify each finding as (a) equivalent object/behavior under a different migration, (b) intentionally Production-only, (c) intentionally Staging-only, (d) configuration difference, or (e) genuine Production gap.
8. Only for a proven Production gap: create a minimal reviewed migration with explicit source provenance, a rollback/impact note, and a rollback-only SQL regression. Never include Staging-only routines or data.
9. Ensure both Phase-1 and Staging-QA workflows run the applicable regression tests. Keep branch-specific migration expectations in the branch they actually describe.
10. Recheck Production/Develop source parity and CI. Then obtain explicit approval for any `main` merge, Production database change, Edge Function/secret/cron change, or Production deployment.

## Current follow-up state

- Staging scalar grouped-swap overload removal: completed and verified at migration `20261126010341`.
- Production: untouched by that cleanup.
- Current approved array-based grouped-swap API: preserved.
- Remaining Staging-only weekend replacement RPC: not removed; provenance/callers still require review.
- The main/develop divergence remains expected; no wholesale merge or history rewrite is required to address it.
- This file is the persistent starting point for future parity audits. Add a new dated status section rather than redoing the entire baseline investigation.

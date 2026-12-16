# Deployment Readiness Skill

**Status:** First version based on the 2026-12-07 GMS deployment walkthrough.  
**Purpose:** Prepare a repeatable, evidence-based release package while avoiding repeated checks, accidental Production changes, and unclear approval boundaries.

## 1. When to use this skill

Use this playbook when preparing a GMS release from approved development work through Preview testing and Production promotion.

The standard lifecycle is:

1. Approved feature work is integrated into `develop`.
2. A specific `develop` commit is selected and deployed to Preview after explicit approval.
3. Exact-commit automated checks and authenticated human QA are completed.
4. A Production release candidate is built from the current `main` baseline, selectively importing only approved and tested changes from `develop`.
5. The release package is reviewed and presented to the user.
6. The user separately approves promotion to `main`, Production migrations, and Production deployment.
7. Post-release verification is completed and recorded.

This skill prepares and verifies a release. It does not grant permission to merge, deploy, or change Production.

## 2. Required inputs

Collect or discover these values before beginning. Do not ask the user for values that can be read from the repository or connected services.

- Repository and current working branch.
- Current `main` SHA and `develop` SHA.
- Approved feature PRs and their exact merged commits.
- Selected release scope and reason each change is needed in Production.
- Release candidate branch, PR, base SHA, and exact head SHA.
- Release manifest listing every included path, source commit, target path, and reason.
- Target environment, Preview URL, Vercel deployment ID, and Preview configuration identity.
- Required GitHub Actions workflows and their exact-SHA run IDs.
- Live Production and Staging migration ledgers and relevant database object definitions.
- Human QA account roles and test data that are safe for Staging.
- Backup/PITR evidence and a documented recovery plan.
- Required approvals and the person responsible for each human-only check.

Never store passwords, OTPs, recovery codes, access tokens, API keys, private keys, service-role keys, or VAPID private material in the skill, repository notes, test fixtures, or reports.

## 3. Non-negotiable boundaries

Before starting, read:

- `brain/AGENTS.md`
- `brain/me.md`
- `brain/voice.md`
- `brain/facts.md`
- `docs/IMPLEMENTATION_AND_RELEASE_RULES.md`
- `docs/release/RELEASE_PROCESS.md`
- The latest dated Production–Staging parity reference and release inventory.

Follow these rules:

- Use only the existing GMS repository, Vercel project, Production Supabase project, and Staging Supabase project. Do not create another project, repository, database, or backend.
- Treat `main` as the Production release line and `develop` as the integration line.
- `main` and `develop` are intentionally divergent. Never wholesale-merge or replace the complete `main` tree with `develop`.
- Build the Production candidate from the current `main` baseline. Selectively port only approved and tested paths using a release manifest. Preserve Production-only migrations, release evidence, tests, and configuration unless a specific reviewed disposition says otherwise.
- Production is not a test environment. Read-only inspection is allowed; every Production mutation needs explicit approval for the exact action.
- A feature approval is not approval to merge, deploy Preview, apply Production migrations, or deploy Production.
- Obtain separate explicit approvals for each merge, Preview deployment, Production migration package, and Production deployment.
- A merge to `main` may automatically trigger Vercel Production deployment. Treat it as deployment-affecting.
- Never force-push, rewrite shared history, bypass required checks, delete records, or perform cleanup outside the narrow branch exception documented in `brain/AGENTS.md`.
- Keep to one active AI feature branch at a time and the configured active-work-branch limit.
- Group consecutive authorized actions into meaningful milestones. Do not stop after each tiny operation or make the user repeatedly type "please continue" to finish one task.
- Give concise updates at material milestones; avoid filler updates after every tool call.
- Meaningful batching must not skip required review, tests, or verification.
- Do not ask the user to say "continue" between steps that are already authorized. Give milestone updates and pause only at real approval gates or blockers.

## 4. Phase A — inventory and select the exact candidate

1. Read the current release process and governance documents.
2. Inspect current branch tips, active branches, open PRs, and relevant recent commits.
3. Record the exact `main` and `develop` SHAs.
4. Identify the approved work that has reached `develop`. Confirm its PR merge status and exact merge commit.
5. Inspect the current Production release inventory and the dated Production–Staging parity reference.
6. Create or verify one release candidate based on the current `main` SHA.
7. Build a release manifest that lists each path being imported, its source `develop` commit, the target path, and the reason it is required.
8. Review all Production-only paths and classify each as **keep**, **superseded by an approved replacement**, **archive**, or **explicitly approved removal**. Do not delete or overwrite Production-only assets by default.
9. Check that the PR is based on the expected `main` SHA and that its changed paths match the release manifest.
10. Freeze the candidate during final QA. If a fix is necessary, commit it to the candidate, update the manifest and repeat all affected checks against the new SHA.

Do not use Git ahead/behind counts or full-tree equality as a release decision. Inspect actual code, tests, configuration, migrations, and runtime database objects.

## 5. Phase B — exact-SHA automated validation

For the exact candidate SHA, identify the required workflows from the repository's current CI configuration. The established GMS validation areas include:

- Frontend TypeScript validation and Vite production build.
- Deno unit, architecture, authorization, and security regression tests.
- Phase 1 push/security validation.
- Staging QA validation.
- Monthly Smart Scheduler validation.
- SQL migration-source and security regression tests.
- Rollback-only SQL regression checks.
- Staging database compatibility checks where applicable.

Rules for evidence:

- A required workflow must finish successfully on the exact candidate SHA.
- A skipped, cancelled, stale, pending, or failed required check is not a pass.
- A skipped optional job must be disclosed; never report it as a success.
- A successful build does not prove runtime database behavior. A SQL source test does not prove the UI works.
- Use run IDs and direct links in the readiness report.
- If the candidate SHA changes, rerun all checks affected by the changed paths and dependencies. Do not reuse checks from a different SHA as if they covered the new commit.

### Evidence reuse to reduce repetitive work

Reuse an earlier passed check only when all inputs that affect its result are unchanged, including:

- Exact source commit and changed files.
- Dependency lockfiles and toolchain/workflow versions.
- Relevant build or test configuration.
- Target environment and environment-variable identity.
- Database schema/configuration for checks that depend on it.

Record the original run ID, exact SHA, environment, and why the evidence remains valid. Recheck only stale or affected evidence. Mandatory security, data-integrity, migration, backup/recovery, and approval gates are never waived by evidence reuse.

## 6. Phase C — Preview deployment and configuration

1. Confirm the user explicitly approved the specific Preview deployment.
2. Deploy only the selected candidate SHA to Preview.
3. Verify the returned Vercel deployment ID, URL, source branch, and source SHA.
4. Confirm Preview environment variables are branch-scoped to the release candidate and point to the existing Staging services:
   - Staging Supabase URL.
   - Staging publishable/anonymous key.
   - Staging public VAPID key, where used.
   - Staging AI Worker URL, where used.
5. Do not decrypt, print, copy, or expose secret values. Confirm names, scope, and non-secret host identity only.
6. Ensure Production Supabase settings and Production secrets are not used in Preview.
7. Inspect deployment/build status and logs. Confirm expected assets and health endpoints respond.
8. Record the deployment ID and URL.

A Vercel `READY` status or HTTP 200 is a smoke check only. It is not proof that a user can authenticate or complete a workflow.

Use the fewest deployments needed. Do not create another Preview merely to repeat an unchanged check.

## 7. Phase D — authenticated human QA

Use designated non-Production accounts and test data only. Never use active real-servant schedules or send real notifications as test data.

The human QA checklist must be tailored to the release scope and include the affected workflows. For a scheduling release that changes requests, swaps, and availability, cover:

1. **Sign-in and role access**
   - Administrator can access the admin workspace and its permitted controls.
   - Each servant can access their own permitted schedule/actions.
   - Servants cannot access administrator-only actions or another servant's private information.
2. **Schedule and dashboard**
   - Schedule and dashboard data load correctly.
   - Date, church, service, and assignment information is accurate.
3. **Replacement request and approval**
   - The servant can submit the intended request/bundle.
   - The administrator sees the correct request and only eligible candidates.
   - Approval applies the complete bundle consistently and updates both schedules, request status, Inbox, and notifications.
4. **Grouped swap**
   - Test a valid group using suitable existing Staging assignments.
   - Confirm the whole bundle is accepted or declined, with no partial/duplicate/overlapping assignments.
   - If no safe test data exists, record **BLOCKED**. Do not manufacture assignments without an approved test-data plan.
5. **Bulk availability and notifications**
   - Submit multiple dates.
   - Verify they appear as one coherent submission and the administrator sees the expected Inbox/notification item.
6. **Pagination**
   - Test next/previous page, summaries, row counts, and record continuity where enough data exists.
   - If test data cannot produce more than one page, record **BLOCKED** rather than adding artificial records solely for the test.
7. **Responsive layouts**
   - Inspect desktop and a narrow mobile viewport.
   - Check clipping, horizontal overflow, overlapping controls, dialogs, navigation, forms, and touch usability.
8. **Other features changed by this release**
   - Add targeted cases for every material user-facing or operational change in the release manifest.

For every case record **PASS**, **FAIL**, or **BLOCKED**, plus role, page/workflow, date, short result, relevant reference ID, browser/device, viewport, and screenshot for failures or unexpected behavior.

Distinguish the source of the result:

- **User-confirmed:** the user reports they completed the test and accepted the result.
- **Agent-observed:** the agent independently executed the test through a supported authenticated browser path.
- **Automated:** a named CI or integration test passed.

Do not turn a broad user confirmation into invented per-test screenshots, IDs, or independent agent test claims. A user-confirmed QA pass can close the human acceptance gate when the user explicitly says the tested accounts and features work. Retain the test procedure for future releases.

Do not delete test records as routine cleanup. Obtain approval before any cleanup.

## 8. Phase E — Production database and migration crosswalk

This phase is read-only until a separate Production migration approval is received.

1. Inspect the current live Production and Staging migration ledgers.
2. Compare the actual catalog objects relevant to the release. Do not assume the migration ledger is the whole truth.
3. Check for equivalent objects under different migration names or versions.
4. Inspect exact database object signatures, including:
   - Columns, data types, nullability, indexes, and constraints.
   - Functions and overloads, argument/return types, and full definitions.
   - Owners, grants, execute privileges, RLS policies, and security modes.
   - Triggers and trigger functions.
   - Scheduled jobs and application/operational callers.
5. For each proposed migration, classify its effect as one of:
   - Already applied in Production.
   - Equivalent behavior already exists under another name/version.
   - Genuine Production gap.
   - Staging-only or environment-specific behavior.
   - Unverified or conflicting provenance.
6. Include only proven Production gaps in the candidate migration plan.
7. Record exact migration source path, intended order, matching ledger entries, affected objects, preconditions, postconditions, and rollback/recovery implications.
8. Use the exact SQL source tests and rollback-only CI validation for the candidate. These tests must not mutate live Production or replay migrations in Staging without approval.
9. Stop if the live catalog differs from the reviewed assumptions. Reconcile the difference before requesting approval.

Never replay a migration simply because a filename is absent from one ledger. Never copy the Staging migration ledger to Production or try to equalize migration counts. Preserve Production-specific history and behavior. A successful migration command alone is not proof of a correct live result.

## 9. Phase F — backup, recovery, and rollback readiness

Treat this as a mandatory Production gate.

1. An operator must inspect the existing Production project's backup/PITR information through the Supabase dashboard or another authoritative account surface that exposes it.
2. Record the latest available backup/restore point timestamp, retention/availability information, and the exact Production project.
3. Confirm that the restore point is sufficiently recent for the planned release and that it is available, not merely scheduled or assumed.
4. Document the operator-reviewed recovery plan:
   - What failure conditions trigger a stop/rollback.
   - Who is authorized to execute recovery.
   - How database recovery is performed and what data-loss window applies.
   - How the previous application deployment is restored.
   - How the recovered database/application state is verified.
5. Do not claim the backup gate has passed when connected tools do not expose backup status. Mark it **UNVERIFIED** and the release **NOT READY** until the operator supplies authoritative confirmation.
6. A backup is not the same as a tested recovery plan. Record both separately.

The connected Supabase project metadata may confirm project health and PostgreSQL version but does not necessarily expose backup or PITR restore-point details. Use the dashboard/operator workflow when that status is unavailable through the API.

## 10. Phase G — code review and approval package

Review the exact PR diff against its intended base and release manifest.

- Confirm every changed path is necessary and included in scope.
- Review database security, authorization, data integrity, scheduling constraints, compatibility, error paths, and responsive UI where affected.
- Attach material findings to the relevant changed lines using inline review comments where possible.
- Do not add permanent source comments merely to label review feedback.
- Link each finding in the report to the exact file, line range, and review thread/comment.
- Verify formal review state and unresolved threads. A PR description or general conversation comment is not a substitute for inline review where a line-specific finding is needed.
- Resolve or explicitly accept material findings before requesting promotion.

Prepare one consolidated deployment-readiness report with:

1. Exact target environment, PR, candidate branch, base SHA, and head SHA.
2. Required CI checks with exact run links and results.
3. Evidence reused and why it remains valid.
4. Preview deployment ID/URL and Staging configuration verification.
5. Authenticated QA status and evidence source (user-confirmed, agent-observed, or automated).
6. Code-review findings with inline links.
7. Migration-by-migration Production crosswalk and proposed execution order.
8. Backup/PITR evidence and recovery/rollback plan.
9. Outstanding issues, risks, skipped checks, and unresolved questions.
10. Exact human actions and approvals still required.
11. Final recommendation: **READY** or **NOT READY**.

If the report is too long to communicate clearly, split it into no more than three reports: (1) readiness/evidence; (2) review/risks; (3) final approvals and recommendation.

## 11. Phase H — explicit Production release

Do not begin this phase without the user's explicit approval for the exact candidate and scope.

1. Present the complete approval package from Phase G.
2. Obtain explicit approval to merge/promote the exact candidate into `main`. This approval must acknowledge that the merge may automatically trigger a Production deployment.
3. Obtain separate explicit approval for each Production migration or SQL package, including the exact ordered migration list.
4. Obtain separate explicit approval for the Production deployment.
5. Recheck `main`, the release candidate SHA, PR state, CI, environment, migration ledger, backup status, and approval scope immediately before action.
6. Apply only the approved migration package in the approved order. Stop on any unexpected object/ledger mismatch or error; do not improvise a repair.
7. Promote/deploy only the approved tested application commit.
8. Record deployment ID/URL, deployed commit, applied migration versions, operator, and timestamps.
9. Do not make unrelated environment, Cloudflare, Vercel, secret, or configuration changes.

Approval for a feature, Preview, Staging migration, backup check, or one Production action does not approve any other action.

## 12. Phase I — post-release verification

After the approved release:

- Confirm the deployed Production commit and URL.
- Run the approved Production smoke checks for sign-in, schedule/dashboard read, key scheduling workflows, Inbox/notifications, and other changed areas.
- Verify relevant database routines, scheduled jobs, and critical data integrity conditions.
- Check application and database logs for release-related errors.
- Confirm no unexpected changes to Production configuration, credentials, or access controls.
- If a critical smoke check fails, stop further rollout and follow the approved recovery plan.
- Record the final result, evidence links, any follow-up work, and the release completion time.
- Return to normal feature PR flow only after the release record is complete.

## 13. Stop conditions

Stop and report **NOT READY** when any of the following applies:

- Candidate base/head SHA or release manifest is unclear.
- Required CI is failed, skipped where required, stale, or tied to another SHA.
- Preview uses Production services/credentials or its configuration cannot be verified.
- Authenticated QA fails or a critical in-scope scenario remains blocked.
- A migration's provenance or live object effect is unclear.
- The Production backup/restore point or recovery plan is unverified.
- Material code review findings remain unresolved.
- A required approval is missing or does not name the exact action/scope.
- The current environment differs from the reviewed release assumptions.

Do not work around a stop condition by skipping tests, changing Production, broadening permissions, creating a new project, or merging the whole `develop` tree.

## 14. Completion record and evidence reuse

Store the release-specific result in a dated brief under `brain/briefs/`. Keep durable user preferences in `brain/me.md`, confirmed decisions in `brain/decisions.md`, and dated environment/user facts in `brain/facts.md`.

For each future release:

- Reuse only evidence that is still tied to the same exact commit, environment, configuration, dependencies, and check definition.
- Record why reused evidence remains valid.
- Rerun only stale or affected checks while retaining mandatory security, data-integrity, migration, backup/recovery, and approval gates.
- Do not turn one release's candidate SHA, deployment URL, migration count, or account list into a permanent assumption. Re-verify time-sensitive environment facts.

## 15. First walkthrough outcome — 2026-12-07

The first walkthrough used the open Draft release candidate PR #340:

- Candidate branch: `release/2026-12-04`.
- Candidate SHA: `c461dfbb67858c2efc073f5815f18c1c4223601a`.
- Preview deployment: `dpl_8uaiS6D9pkUEn4xTnW4WNxLC3D9t`, reported READY.
- The user confirmed that all three Staging QA accounts (`admin`, `michaeljames`, and `mike1234`) worked as intended and that all features included in their QA exercise worked. This is a user-reported human QA pass, not an independent agent browser test.
- The current read-only Supabase crosswalk returned 56 Production migrations and 107 Staging migrations. Eight of the nine named candidate migrations are present in Staging; none are present in Production. The final candidate guardrail migration is present in neither ledger. These counts and names do not authorize replay; actual object and sequence review is required.
- Both existing Supabase projects report `ACTIVE_HEALTHY`.
- GitHub currently reports zero formal review submissions and zero inline review threads on PR #340.
- Production backup/PITR status was not exposed by the connected Supabase project metadata/tools and remains **UNVERIFIED** pending operator confirmation.
- PR #340 remains open and Draft. No merge, Production migration, Production data mutation, or Production deployment was performed.

The first walkthrough therefore demonstrates the Preview QA and evidence-reuse portions of this skill, but it does **not** mark PR #340 ready for Production. The outstanding backup/recovery and review/migration gates remain mandatory.

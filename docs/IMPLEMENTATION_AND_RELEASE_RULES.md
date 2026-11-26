# GMS Sound Scheduling System — Implementation and Release Rules

**Effective:** 26 November 2026  
**Status:** Project operating rules  
**Applies to:** Application code, Git branches and pull requests, Supabase databases and migrations, Edge Functions, CI, Vercel, AI integrations, and operational changes.

This is the project-wide implementation handbook. Read it before starting development, reconciliation, cleanup, testing, or release work. The [Production–Staging parity reference](./release/PRODUCTION_STAGING_PARITY_REFERENCE_2026-11-26.md) is the dated technical baseline for the live environment comparison; this handbook defines the rules for how work is performed.

If an older task note conflicts with a newer, explicitly approved decision, follow the newer decision and update this handbook. Do not silently reinterpret an approval as permission for unrelated changes.

---

## 1. Non-negotiable operating principles

1. **Protect Production first.** Production is not a test environment. Read-only inspection is allowed when relevant; any Production mutation requires explicit approval.
2. **Drift-only releases.** Promote only a proven requirement that is genuinely missing from Production. Do not promote Staging-only code, SQL, data, experiments, test fixtures, or convenience changes.
3. **Small, traceable changes.** Prefer the smallest coherent change that solves the requested problem. Avoid unrelated refactors, speculative cleanup, and broad rewrites.
4. **Verify before changing.** Inspect current source, database objects, callers, migrations, workflow behavior, and deployment effects before modifying or removing anything.
5. **Preserve approved behavior.** Do not change established business rules or approved UX flows while making an adjacent technical fix.
6. **No success by assumption.** Report only actions and checks confirmed by tool results. Distinguish verified, inferred, pending, and blocked work.

## 2. Production safety and approval gates

The following actions require explicit approval for the specific Production change:

- Applying, altering, or reverting Production database migrations or SQL.
- Mutating Production data or performing data backfills/copies.
- Changing Production grants, RLS policies, authentication, authorization, or other security controls.
- Changing Production Supabase Edge Functions, their settings, Vault secrets, push credentials, or cron jobs.
- Changing Production Vercel configuration or initiating a Production deployment.
- Merging a change into `main` when the merge can trigger the Git-connected Production deployment.

Approval is scoped. Approval for one migration, credential rotation, or deployment does not approve unrelated changes.

**Never:**
- Treat Staging as a source of truth that should be copied wholesale to Production.
- Copy Staging business data or user records into Production.
- retrieve, print, commit, or expose secret values, tokens, private keys, credentials, or VAPID private material.
- Put credentials in source code, logs, test fixtures, documentation, or client bundles.
- Use Production as a place to test a migration or function.
- Assume a Production action is safe merely because the same action passed in Staging.

For secret parity, compare required secret **names and presence metadata only** unless a separately approved security procedure explicitly requires more. Keep Production and Staging credentials independent.

## 3. Git branch model and intentional history divergence

### Branch purpose

- `main` represents the Production release line.
- `develop` is the integration branch for reviewed development and Staging-oriented validation.
- Feature, bug-fix, and documentation work should use a focused branch created from the current `develop`, then be proposed through a pull request targeting `develop`, unless an explicitly approved release/hotfix path requires otherwise.

### The main/develop divergence rule

**The Git histories of `main` and `develop` are intentionally and historically divergent. This is an expected consequence of selective reconciliation and squash-merge release practices. It is not, by itself, a defect or a reason to merge one branch wholesale into the other.**

Therefore:

1. Do not use ahead/behind commit counts, migration counts, or commit ancestry alone as evidence of application drift.
2. Do not wholesale-merge `develop` into `main`, or `main` into `develop`, merely to make Git report the branches as aligned.
3. Do not reset, force-push, or rewrite protected branch history to make the graphs look cleaner.
4. Reconcile by reviewing actual file contents, blob identities, behavior, tests, workflow configuration, migration provenance, and live database objects.
5. Promote only selected, reviewed changes that are required for the target environment. Keep the exact source path, source commit, target branch, and reason traceable.
6. A squash merge intentionally creates a new commit identity. Do not attempt to reconstruct the original feature-branch ancestry or infer missing implementation from the resulting ahead/behind count.
7. Record the exact `main` and `develop` SHAs used for each audit. Repeat comparisons from those known baselines and inspect only subsequent deltas where possible.

A Git compare result is a navigation aid, not a release decision. Source parity and runtime parity must be measured directly and separately.

### Branch hygiene

- Keep branches focused and named for their purpose.
- Do not push unrelated work into an existing feature branch.
- Do not merge a PR until its exact base branch, head branch/SHA, changed paths, checks, and deployment implications have been inspected.
- Do not close a PR solely because it is old. First determine whether its changes are already present, superseded, unsafe, or still needed. Leave a clear reason when closing stale work.
- Keep the number of open PRs small; avoid parallel PRs that implement competing versions of the same behavior.

## 4. Pull request and change-management rules

Every implementation PR should make clear:

- The user-visible or operational problem being solved.
- The exact base and head branches and intended target environment.
- The scope of changed files and why each area is necessary.
- Any database migration, RPC signature, permission, cron, secret, or Edge Function implications.
- The tests executed and their actual results.
- Any known limitation, rollout step, or rollback consideration.

Development workflow:

1. Inspect the current implementation and reproduce/locate the relevant behavior.
2. Create a focused branch from the correct base.
3. Make minimal changes; do not mix unrelated cleanup into the same PR.
4. Add or update regression tests for the behavior changed.
5. Run the applicable CI workflows and review the complete diff.
6. Verify the PR's base/head and current head SHA again before merge.
7. Merge only after the required approval and checks. Use the repository's deliberate squash-merge approach where appropriate.
8. Confirm the resulting target-branch state and any deployment consequence.

For stale PR review, inspect the current implementation, migrations, test expectations, PR diff, target environment, and whether the proposed behavior is superseded. Close with a concrete reason; never merge a stale or conflicting PR merely to clear the queue.

## 5. Supabase database and migration rules

### Prove the gap before writing SQL

Before proposing a Production migration:

1. Inspect the live Production catalog and relevant Staging catalog read-only.
2. Inspect migration history for provenance, but do not treat the ledger as the database's source of truth.
3. Search for equivalent objects under different names or versions.
4. Inspect exact routine signatures, overloads, grants, policies, triggers, indexes, and callers.
5. Classify the finding as equivalent behavior, intentionally Production-only, intentionally Staging-only, configuration difference, or genuine Production gap.

Only a proven Production gap is eligible for a Production migration proposal.

### Migration discipline

- Migrations must be minimal, reviewable, and tied to a clearly stated requirement.
- Preserve environment-specific migration histories when they represent equivalent outcomes or different bootstrap paths. Do not copy migration ledgers or equalize counts.
- Do not copy Staging-only routines, overloads, test support, or migrations to Production.
- Include exact object signatures and provenance when adding, replacing, or removing database routines.
- Prefer explicit dependency-safe operations such as `DROP ... RESTRICT`. Do not use `CASCADE` as a shortcut; first identify and deliberately handle dependencies.
- Make migrations safe to reason about and test. Use idempotency where appropriate, and include rollback/impact notes.
- Test SQL through the approved Staging validation path. CI SQL checks must be rollback-only and must not mutate live Production.
- Do not remove a routine until migration provenance, database dependencies, frontend/backend callers, scheduled jobs, and operational consumers have been checked.
- After a Staging migration, verify the live catalog directly and confirm both removed and preserved signatures. A successful migration response alone is not enough.

### Security and permissions

- Keep Production privileges least-privileged and no broader than required.
- Do not copy broad Staging table-level grants into Production when a narrower column-level grant is sufficient.
- Review RLS, grants, SECURITY DEFINER ownership/search path, and authorization checks as part of any relevant change.
- Do not remove RLS or relax a policy to make a failing request pass.
- When security behavior changes, add targeted regression coverage and verify the effective database privileges, not just the migration text.
- Do not retrieve secret values during ordinary parity reviews.

### Environment-specific behavior is allowed

Production and Staging are not required to have identical migration histories, cron schedules, extension placement, function versions, grants, secrets, or operational data. Differences must be understood and documented, not automatically eliminated.

Examples of known differences are recorded in the dated parity reference. In particular, Production-only reminder/maintenance jobs, narrower Production grants, and the `pg_net` schema placement are not incidental cleanup targets.

## 6. Application architecture and code quality

The architectural direction is a **modular monolith**, not a collection of premature microservices.

- Keep feature/domain logic grouped into clear modules with explicit interfaces.
- Keep UI components, state transitions, data access, and domain rules separated enough to test independently.
- Prefer shared typed state and reducers for related state transitions instead of growing many disconnected state setters.
- Reuse shared validation and domain logic; avoid multiple implementations of the same rule across screens.
- Keep database/RPC contracts explicit and typed. Treat RPC signature changes as API changes that require coordinated caller and test updates.
- Avoid oversized files, tangled cross-feature imports, duplicated CSS, and hidden global side effects.
- Keep styling organized around shared tokens, base styles, shared components, and theme-specific rules. Do not recreate a monolithic stylesheet.
- Preserve existing module boundaries unless the requested change requires a deliberate refactor.
- Do not add a dependency, framework, service, or architectural layer without a concrete need and a clear maintenance/cost justification.
- Keep error states explicit. A missing record, an empty result, a permission failure, and an unavailable backend are different states and must not be silently treated as equivalent.

## 7. CI, automated testing, and validation

Use GitHub Actions as the primary repeatable gate and favor targeted checks over unnecessary deployments.

The project's established validation areas include:

- Deno tests for security, authentication, RPC contracts, and server-side behavior.
- Frontend TypeScript validation and Vite production build.
- Staging-oriented SQL security/regression checks that are rollback-only.
- Phase-1 push/security validation.
- Staging QA validation.
- Monthly Smart Scheduler validation.
- Regression tests for schedule, availability, notification, servant, and swap workflows.

Rules:

1. Add tests for the specific behavior changed, including failure paths and authorization boundaries.
2. Keep tests aligned with the migration sequence and expectations of their branch/environment.
3. Do not copy Production-specific migration assertions into `develop` if the corresponding Staging migration has a different name or sequence. Reconcile test execution, not by erasing valid environment-specific assertions.
4. A static migration-text test does not replace a live catalog verification after a Staging migration.
5. A successful build does not prove database behavior; a successful SQL check does not prove frontend behavior. Validate each affected layer.
6. Review the actual workflow run results for the current PR head SHA. Do not rely on results from an earlier commit.
7. Prefer rerunning only failed jobs when appropriate; avoid unnecessary full workflow runs.
8. Do not deploy to Vercel simply to run a test that GitHub CI or Staging can cover.

## 8. GMS product and business rules

These rules describe approved product behavior and must not be changed as an incidental implementation detail.

### Church and administration model

- The application is **GMS Sound Scheduling System**.
- The central administration model covers GMS Alam Sutera, GMS BSD, and GMS Karawaci.
- One central admin manages scheduling across the three locations.
- Normal servant assignment is coordinator/admin-managed and manual. Do not silently introduce automatic assignment into the ordinary schedule workflow.
- Only administrators can publish or unpublish the final schedule.
- One servant cannot be assigned to different church locations on the same calendar day.

### Servant workflows

- Servants manage their availability, schedule confirmations, and requests through the application.
- Servants can view other servant schedules where required for swap coordination.
- Availability, confirmation, replacement, swap, and notification flows must preserve the relevant authorization and ownership checks.
- Admin-only leadership statistics and history export remain restricted to administrators.
- Upcoming schedule views should not keep past schedules presented as upcoming; historical export remains an admin function.

### Swap and grouped-swap contract

- The approved grouped-swap recipient experience is **accept the whole bundle or decline the whole bundle**.
- Do not reintroduce per-service checkboxes or partial selection in the grouped offer UI.
- The supported grouped-swap database/API contract is array-based for the set of service/assignment IDs.
- Do not reintroduce the obsolete scalar single-assignment overload.
- A swap across dates is allowed only when the resulting assignments pass schedule-conflict and eligibility checks.
- Keep the UI interaction and backend contract aligned; a frontend-only change must not accidentally call an obsolete RPC signature.

### Smart Scheduler constraints

The monthly Smart Scheduler is an admin planning tool. It is separate from ordinary manual scheduling.

- Existing assignments are preserved/locked; generation fills vacant roles rather than replacing assigned servants.
- Missing availability data for a servant means **eligible** under the approved rule.
- A failed or unreliable read of availability, recurring rules, or serving preferences is not the same as missing data; stop generation rather than guessing.
- Balance workload in proportion to practical availability and recent workload.
- Do not schedule a servant on consecutive calendar days.
- Do not allow more than four consecutive services for one servant in a day.
- Validate all hard constraints before presenting or applying generated assignments.
- Keep generated results reviewable by church and service before any publishing action.

### Confirmation, inbox, and notifications

- Schedule auto-confirmation is a D-1 rule and must use the Asia/Jakarta calendar boundary.
- Push notifications and the in-app Inbox should remain coordinated and avoid duplicate or unnecessary notification spam.
- Notification delivery failure must not corrupt the underlying schedule/request state.
- Keep retention behavior aligned with the approved environment configuration; do not change retention periods or cleanup schedules as unrelated housekeeping.

## 9. Authentication, scheduling operations, and servant workflows

These are approved product decisions and operational requirements. Preserve them when changing implementation details.

### Authentication and account handling

- The application uses **username-based login**, not email-as-the-login-identifier.
- Preserve the currently approved registration fields and validation contract; do not change account identity semantics as an incidental UI refactor.
- Do not allow public registration or profile editing to grant administrator privileges. Administrator provisioning is a controlled administrative/database operation.
- Keep authentication, session handling, RLS, and server-side authorization aligned. A hidden UI control is not an authorization boundary.

### Schedule configuration and administration

- Keep normal scheduling coordinator/admin-managed and manual; Smart Scheduler remains a separate admin planning tool.
- Service schedules must support the approved church-specific recurring templates and changes in weekly patterns. Do not hardcode a single immutable set of service slots where a template or one-off service is required.
- Support one-off/special services and configurable recurrence patterns within the existing schedule model.
- Provide bulk scheduling and bulk servant/availability input where that is the approved workflow; avoid restoring redundant per-service actions on the servant profile page.
- Admin schedule publishing is per church and admin-only. The approved admin controls include publish-all/unpublish-all for a selected church.
- Destructive bulk deletion must use an explicit confirmation step requiring the exact acknowledgement phrase **“I do understand”**. Do not replace this with a single accidental-click action.
- Schedule completeness, eligibility, fairness, and conflicts should be visible to administrators before publishing.
- The daily dashboard overview should remain collapsible and should provide a useful high-level schedule summary.

### Servant directory, statistics, and history

- Use the term **“Servant”** rather than “Member” in the product's servant-management context.
- The servant directory should distinguish linked accounts from unlinked servant records.
- Servants may see the schedule information needed to coordinate swaps, subject to the approved privacy and authorization rules.
- Servants manage their own availability, confirmations, and requests; administrators retain central scheduling and publishing authority.
- Serving statistics and schedule-completeness tools should not disclose admin-only leadership statistics to servants.
- Past schedules should not appear as upcoming work. Historical schedule exports and leadership reporting are admin-only.

### Inbox, push notifications, and PWA

- Keep swap and replacement events discoverable in the in-app Inbox; push delivery supplements the Inbox and is not the sole record of a request or decision.
- Coordinate push notifications and Inbox entries to reduce duplicate or excessive notifications.
- Keep notification delivery failures from corrupting swap, assignment, or schedule state.
- The app is intended to be an installable PWA with a splash experience and offline-friendly loading.
- Cache static application resources for offline loading. Do not imply that a schedule mutation was saved while offline unless a deliberate, tested synchronization queue exists.
- Keep VAPID and push-dispatch credentials in the appropriate environment secret store; never hardcode or expose them.
- The current parity baseline records notification/push retention of 30 days and audit-log retention of 14 days. Treat retention as an explicit operational setting; do not shorten or lengthen it without a deliberate, approved change and verification.

## 10. UI, accessibility, and product consistency

- Use the full product name **GMS Sound Scheduling System** where the app identity is displayed.
- Use **“Welcome home”** rather than “Welcome back”.
- Preserve the approved branding and navigation decisions; do not reintroduce the church icon on the login screen.
- Keep layouts responsive, especially on iPhone/mobile widths. Check for horizontal overflow, clipped fields, unreadable dialogs, and controls that are difficult to tap.
- Maintain readable type sizes for FOH Monitor and Assistant views.
- Maintain contrast and readability in both light and dark themes.
- Use consistent labels and terminology across servant, schedule, availability, swap, inbox, and admin screens.
- Keep date presentation consistent with the established screen convention; the Smart Scheduler calendar uses the approved day–month–year presentation. Do not silently change date formats across the app.
- Preserve the approved whole-bundle swap interaction and existing confirmation/publishing boundaries.
- When UI changes touch a flow with an existing mobile QA checklist, repeat the affected checks on a preview or test environment before calling it verified.

## 11. Deployment, Vercel, and cost controls

- The Vercel project is Git-connected. A merge to `main` may automatically trigger a Production deployment.
- Merges to `develop` are for integration and do not, by themselves, authorize a Production release.
- Treat every `main` merge as potentially deployable. Verify the PR base/head, CI, changed files, release scope, and approval before merging.
- Keep Vercel deployments minimal to conserve project/deployment quota. Use GitHub CI and Staging checks first.
- Preview deployment should be used when it provides necessary visual or integration verification; it is not a substitute for automated tests.
- Do not manually deploy, promote, roll back, or alter Production without explicit approval.
- For AI features, use free-tier services only under the approved cost constraint. Do not introduce a paid provider, paid usage path, or surprise billing dependency.
- AI is optional to core scheduling reliability. When the free AI service is unavailable or disabled, provide a clear unavailable/degraded state and preserve deterministic non-AI workflows. Never let AI availability silently block essential schedule operations.

## 12. Documentation and audit trail

- Keep this handbook as the durable source for implementation and release rules.
- Keep the parity reference as the dated record of observed Production/Staging state, exact SHAs, catalog results, and outstanding differences.
- For application modularity work, follow [the Modularity Roadmap and Milestone Log](./MODULARIZATION_ROADMAP.md). Read it before refactoring and update its milestone status, PR/merge evidence, and change log as part of the same PR as the implementation.
- Update the dated parity audit only after a new read-only comparison establishes the actual state.
- When a task changes an approved rule, document the decision and the reason in the appropriate project document.
- Record exact branch names, commit SHAs, PR numbers, migration names/versions, and workflow run IDs when they matter to future work.
- Distinguish a rule from an observed environment fact: rules remain until changed by an explicit decision; environment facts must be re-verified.
- Do not document secret values, personal data, or unnecessary operationally sensitive details.

## 13. Release readiness checklist

Before any release proposal, verify all applicable items:

- [ ] Read this handbook and the latest Production–Staging parity reference.
- [ ] Record current `main` and `develop` SHAs; do not interpret ahead/behind counts as a parity verdict.
- [ ] Review exact code, tests, workflow, migration, and configuration changes.
- [ ] Prove every proposed Production database change is a genuine gap, not an equivalent object under another migration name/version.
- [ ] Confirm no Staging-only SQL, test support, or business data is being promoted.
- [ ] Verify affected grants, RLS, routine signatures, triggers, cron jobs, and callers.
- [ ] Add and run targeted regression tests on the current PR head.
- [ ] Confirm required CI workflows are green.
- [ ] Confirm the PR's exact base/head and target environment.
- [ ] Evaluate whether merging can trigger a Vercel Production deployment.
- [ ] Obtain explicit approval for every Production mutation or deployment in scope.
- [ ] After an approved Staging change, verify the live catalog and record the result.
- [ ] After an approved Production release, verify deployed commit and live behavior, then update the dated parity baseline.

---

## Current known follow-up (as of 26 November 2026)

- The `main` and `develop` Git histories remain divergent by design; no wholesale merge is planned or justified by commit counts.
- The 26 November parity reference is the latest recorded Production/Staging audit baseline.
- The Staging-only legacy scalar grouped-swap RPC overloads were removed and verified; the array-based API remains supported.
- The Staging-only `admin_replace_weekend_schedules_atomic(jsonb)` wrapper pair remains a review candidate. Do not remove it until provenance and operational callers are verified.
- Production was not changed by the 26 November Staging cleanup and documentation work.

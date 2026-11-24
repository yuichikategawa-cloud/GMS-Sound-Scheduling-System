# GMS Release Process

## Purpose

Use one traceable release candidate instead of reviewing and promoting a long queue of unrelated pull requests. This process does not authorize Production deployment or database changes.

## Branch rules

- `main` is Production source. Never push directly.
- `develop` is the integration branch. Feature and maintenance work targets `develop`.
- Keep only one active `release/YYYY-MM-DD` candidate at a time.
- Create the release candidate from the exact `develop` tree selected for release. Record the source SHA in the release PR.
- If `develop` has accumulated a large ancestry gap from `main`, do not import hundreds of historical commits just to promote the tree. Create a one-commit snapshot branch from `main`, apply the exact changed-file tree from the selected `develop` SHA, and verify the snapshot tree matches `develop` before opening the release PR. Keep the PR's file diff reviewable and its commit history compact.
- Freeze the candidate during final QA. Any fix must be committed to the candidate and rerun the required checks.
- Do not merge unrelated or stale branches merely to reduce the branch count.

## Pull request consolidation

1. Inventory all open PRs and active branches.
2. Close PRs whose changes are already present in `develop`; retain a note linking to the commit that contains the change.
3. Group only independent, compatible changes. Keep database/security changes separate when they need distinct review or staging validation.
4. Merge approved feature PRs into `develop` only after required CI passes.
5. Do not merge a release PR into `main` until the release candidate has passed the release gate and the user explicitly approves Production promotion.

## Single release gate

For the exact candidate SHA, require:

- Frontend TypeScript check and Vite production build.
- Deno unit, architecture, and security regression tests.
- SQL migration source checks and rollback-only SQL regressions.
- Staging-only database compatibility and regression checks where applicable.
- A migration crosswalk against the live Staging and Production migration ledgers. Never replay migrations by filename alone or copy migration ledgers to force parity.
- Preview smoke test for login, dashboard/schedule loading, servant actions, notifications, and mobile layout.
- Preview Supabase URL, publishable key, and VAPID public key must be branch-scoped to Staging. Production Supabase variables must target Production only; never share Production database variables with Preview.
- A documented list of migrations, application changes, known limitations, and recovery steps.

A skipped, cancelled, stale, or failed required check is not a pass. Checks must correspond to the exact candidate SHA.

## Production promotion

1. Present one approval summary containing candidate SHA, PR, checks, Preview result, database migration plan, backup status, and rollback/recovery plan.
2. Obtain explicit approval for that exact package.
3. Apply only the reviewed Production migration package, in documented order, after confirming the live schema and migration provenance. Stop on any mismatch.
4. Promote the exact tested application commit to `main` and deploy it.
5. Run post-deployment smoke tests and verify critical database RPCs and scheduled jobs.
6. Restore temporary deployment-build allowlist changes immediately after the approved Preview/Production build.
7. If a smoke test fails, stop further changes and execute the approved recovery plan.

Approval for a `develop` merge, Preview deployment, backup, or Staging migration is not Production approval.

## Release completion

- Record deployed commit, deployment URL/ID, migration versions applied, smoke-test results, and any follow-up work.
- Close the release candidate and return to normal feature PR flow.
- Promote validated work promptly; do not let completed changes accumulate into a large release backlog.

## Current repository audit (2026-11-23)

- No open pull requests were returned by GitHub's repository Pull Requests API.
- `develop` was at `cede8751b213f7f92d9162de54e4bddc5589fed5`.
- `main` was at `e1432933b4d30af1f2b9fc9761fb63c4f3a2c250`.
- The only non-protected active branch besides the archival snapshot was `chore/staging-push-security-hardening`; it had diverged substantially from `develop` (51 commits ahead and 533 behind in the comparison). It must be reviewed commit-by-commit before any cherry-pick or deletion.
- `archive/develop-pre-reconciliation-2026-11-09` is a historical snapshot; preserve it as an archive, not as a merge candidate.

This audit is a point-in-time snapshot. Recheck branch tips and PR state before every release.

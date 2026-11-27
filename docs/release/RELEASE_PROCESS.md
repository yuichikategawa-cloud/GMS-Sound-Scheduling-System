# GMS Release Process

## Purpose

Use one traceable release candidate instead of reviewing and promoting a long queue of unrelated pull requests. This process does not authorize Production deployment or database changes.

## Branch rules

- `main` is Production source. Never push directly.
- `develop` is the integration branch. Feature and maintenance work targets `develop`.
- Keep only one active `release/YYYY-MM-DD` candidate at a time.
- Select the exact `develop` SHA for release and record it in the release PR. Build the candidate from the current `main` baseline using an explicit release manifest; do not assume that the complete `develop` tree can replace the Production tree.
- If `develop` has accumulated a large ancestry gap from `main`, do not import hundreds of historical commits just to promote the tree. Create a release candidate from the exact `main` SHA and apply only the approved `develop` paths listed in a release manifest. Do **not** replace the entire `main` tree with `develop` or require full-tree equality: Production-only migration files, release evidence, and environment-specific tests must be preserved unless each has an explicit reviewed disposition. Verify the candidate against the release manifest, keep the PR diff reviewable, and keep its commit history compact.
- Freeze the candidate during final QA. Any fix must be committed to the candidate and rerun the required checks.
- Do not merge unrelated or stale branches merely to reduce the branch count.

## Pull request consolidation

1. Inventory all open PRs and active branches.
2. Close PRs whose changes are already present in `develop`; retain a note linking to the commit that contains the change.
3. Group only independent, compatible changes. Keep database/security changes separate when they need distinct review or staging validation.
4. Merge approved feature PRs into `develop` only after required CI passes.
5. Do not merge a release PR into `main` until the release candidate has passed the release gate and the user explicitly approves Production promotion.

## Production-only artifact preservation

Before constructing a snapshot release, inventory every path present on `main` but absent from the selected `develop` tree. Classify it as keep, superseded by an approved replacement, archive, or explicitly approved removal. Applied Production migration files are preserved in the normal release process; do not delete them merely because their source path is absent from `develop`. Preserve historical Production release review documents and Production-specific tests unless a separately reviewed documentation/test migration replaces them.

The [Main / develop release inventory](./MAIN_DEVELOP_RELEASE_INVENTORY_2026-11-27.md) records the 27 November 2026 baseline and demonstrates why full-tree equality is unsafe: `main` contains Production migration history that is not present on `develop`.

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

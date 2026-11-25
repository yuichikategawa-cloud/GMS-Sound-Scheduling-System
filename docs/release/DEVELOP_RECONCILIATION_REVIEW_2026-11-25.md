# Develop-to-Production Reconciliation Review — 2026-11-25

## Decision

This PR is a selective reconciliation from `develop` onto the current Production `main` baseline. It is deliberately **not** a merge of the `develop` branch or its migration history.

- Production baseline at branch creation: `d4d4ca1aaa12d828d91491c3f00cf9f4594e46a3`
- Develop tip reviewed: `5cac9c3a3475c59cbfc510d84034f30121a4a6bf`
- Release branch: `release/develop-reconciliation-2026-11-25`

GitHub reports the branches have diverged in commit history. That commit count is not a count of missing features: a direct file-content review found that the majority of application changes listed by commit comparison are already identical on `main`.

## Verified application parity

The reviewed `main` and `develop` file contents already match for the current application implementations in the following areas:

- App orchestration and grouped-swap wiring.
- Availability workspace, actions, persistence, data loading, and recurring-rule logic.
- Requests panel, servant Inbox, request actions, request persistence, and grouped-swap service.
- Monthly Smart Scheduler, special-service composer, schedule dialogs/workspace/actions, schedule optimizer, and serving-day workload helper.
- Servant Information UI, styles, servant actions, and servant-management service.
- Shared scheduling contracts and application types.

The Production `GroupedSwapOffers.tsx` was intentionally retained rather than replaced by the `develop` copy. The Production version has the safer and richer recipient flow: recipients can select a subset of offered services, the selected IDs are submitted explicitly, unavailable services are handled without presenting them as selectable, and the UI validates an empty selection. The reviewed `develop` copy accepts the whole bundle only.

## Changes brought over

1. Registration UI and metadata now consistently handle Team Leader, Coach, and CG Leader signup states. A person does not enter their own leadership name; Team Leaders do not need leader phone numbers.
2. Direct-swap modal styling now includes the missing responsive destination flow, service/servant selection, validation state, dark-mode treatment, and compact exchange preview.
3. Regression tests cover registration, recurrence patterns, availability removal/Inbox filters, administrator availability notifications, the Production monthly serving-day limit, and responsive swap modal styles.
4. Staging QA and Phase 1 workflows run the corresponding tests.

## Migration and environment boundaries

No Staging migration files were copied into this Production release branch. In particular:

- Production already has a canonical monthly serving-day maximum migration at `20261124145003_promote_monthly_serving_day_soft_limit.sql`.
- Production already has the recurring service-scope and related reconciliation migrations under the Production migration names.
- The availability creator/removal workflow, grouped cross-date swap backend, and recurring week-pattern support were promoted through the reviewed consolidated migration `20261125220000_gms_production_drift_only_promotion_20261125.sql`.
- Migration source tests added here point to the Production migration filenames that exist in `main`; they do not refer to Staging-only or future-dated `develop` filenames.

This PR contains **no database migration changes**, no SQL execution, no Staging data copying, no secrets/Edge Function/cron changes, and no Vercel deployment.

## Validation and release gates

- The release branch starts from current `main` and preserves its Production-only files and behavior.
- Test sources are aligned to the canonical migrations in `main`.
- CI must pass on this branch before review.
- This PR remains draft/unmerged until review is complete.
- Any later Production database migration or Vercel deployment requires its own explicitly approved release step.

## Known review note

The older broad integration PR #142 targets the stale release branch `release/production-drift-2026-11-25`, rather than current `main`, and GitHub reports merge conflicts. This selective PR supersedes that approach; it does not use the old integration branch as its base.

# Develop-to-Production Reconciliation Review — 2026-11-25

## Decision

This PR is a selective reconciliation from the reviewed `develop` application state onto the current Production `main` baseline. It is deliberately **not** a wholesale merge of the diverged `develop` history or its migration history.

- Production baseline at branch creation: `d4d4ca1aaa12d828d91491c3f00cf9f4594e46a3`
- Develop tip reviewed: `5cac9c3a3475c59cbfc510d84034f30121a4a6bf`
- Release branch: `release/develop-reconciliation-2026-11-25`

GitHub reports the branches have diverged in commit history. That commit count is not a count of missing features: a direct file-content review found that the majority of reviewed application files already match.

## Verified application parity

The reviewed `main` and `develop` file contents already match for the current application implementations in the following areas:

- App orchestration and grouped-swap wiring.
- Availability workspace, actions, persistence, data loading, and recurring-rule logic.
- Requests panel, servant Inbox, request actions, request persistence, and grouped-swap service.
- Monthly Smart Scheduler, special-service composer, schedule dialogs/workspace/actions, schedule optimizer, and serving-day workload helper.
- Servant Information UI, styles, servant actions, and servant-management service.
- Shared scheduling contracts and application types.

## Approved grouped-swap recipient design

The previous review correctly observed a difference between the two components, but made the wrong release decision by treating the Production variant as preferable. The approved `develop` UI is the product-design source of truth and must be followed.

This PR copies `src/features/requests/components/GroupedSwapOffers.tsx` directly from the reviewed `develop` tip. The approved interaction is:

- The recipient sees the offered service group.
- The recipient chooses **Accept offer** or **Decline offer** for the complete group; per-service selection is not part of the approved design.
- Accepting sends all offered target assignment IDs; declining sends an empty ID list.
- Rows without both a loaded schedule and assignment are filtered out of the displayed service list.
- Acceptance does not immediately change assignments; the administrator reviews and executes the swap.

The Production-only per-service checkbox variation is intentionally **not** copied. The existing Requests service and Production RPC already accept the offered assignment ID list through `p_selected_assignment_ids`, so following the approved UI design requires no new database migration.

Source-contract regression coverage protects the whole-bundle accept/decline behavior, the displayed-row filter, and the RPC argument mapping. The Requests architecture test is also aligned with the reviewed develop version; the main-only partial-selection assertion was removed because it contradicted the approved whole-bundle interaction.

## Changes brought over

1. Registration UI and metadata now consistently handle Team Leader, Coach, and CG Leader signup states. A person does not enter their own leadership name; Team Leaders do not need leader phone numbers.
2. The approved `develop` grouped-swap recipient component is used, with whole-bundle accept or decline.
3. Direct-swap modal styling now includes the responsive destination flow, service/servant selection, validation state, dark-mode treatment, and compact exchange preview.
4. Regression tests cover registration, grouped-swap whole-bundle recipient behavior, recurring week patterns, availability removal and Inbox filters, administrator availability notifications, monthly serving-day limit, and responsive swap modal styles.
5. Staging QA and Phase 1 workflows run the corresponding tests.

## Migration and environment boundaries

No Staging-only migration files were copied into this Production release branch. In particular:

- Production already has a canonical monthly serving-day maximum migration at `20261124145003_promote_monthly_serving_day_soft_limit.sql`.
- Production already has the recurring service-scope and related reconciliation migrations under the Production migration names.
- The availability creator/removal workflow, grouped cross-date swap backend, and recurring week-pattern support were promoted through the reviewed consolidated migration `20261125220000_gms_production_drift_only_promotion_20261125.sql`.
- Migration source tests added here point to the Production migration filenames that exist in `main`; they do not refer to Staging-only or future-dated `develop` filenames.

This PR contains **no database migration changes**, no SQL execution, no Staging data copying, no secrets/Edge Function/cron changes, and no Vercel deployment.

## Validation and release gates

- The release branch starts from the Production `main` baseline and carries only reviewed application/test/workflow changes.
- The approved `develop` grouped-swap recipient interaction is preserved exactly; Production-specific checkbox behavior is not substituted.
- Test sources are aligned to the canonical migrations in `main`.
- CI must pass on this branch before review.
- This PR remains open and unmerged until review is complete.
- Any later Production database migration or Vercel deployment requires its own explicitly approved release step.

## Known review note

The older broad integration PR #142 targets the stale release branch `release/production-drift-2026-11-25`, rather than current `main`, and GitHub reports merge conflicts. This selective PR supersedes that approach; it does not use the old integration branch as its base.

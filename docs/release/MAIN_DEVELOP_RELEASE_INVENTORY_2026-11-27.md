# Main / develop release inventory — 2026-11-28

## Status and purpose

**Status:** Read-only GitHub repository audit snapshot. This document is a release-planning input, not a Production deployment approval.

**Repository:** `yuichikategawa-cloud/GMS-Sound-Scheduling-System`  
**Audit date:** 28 November 2026 (Asia/Jakarta)

The purpose is to preserve what is already implemented on Production `main`, distinguish it from the ongoing `develop` implementation, and prevent a future release snapshot from deleting Production-only migration history or release evidence.

Read this together with:
- [Implementation and Release Rules](../IMPLEMENTATION_AND_RELEASE_RULES.md)
- [Production–Staging parity reference](./PRODUCTION_STAGING_PARITY_REFERENCE_2026-11-26.md)
- [Release Process](./RELEASE_PROCESS.md)
- [Production drift-only release review (25 November)](./PRODUCTION_DRIFT_ONLY_RELEASE_REVIEW_2026-11-25.md)
- [Develop reconciliation review (25 November)](./DEVELOP_RECONCILIATION_REVIEW_2026-11-25.md)

## 1. Exact Git baseline

This tree comparison was refreshed on 28 November 2026 using the exact branch commits below, after the Schedule CSS cascade and visual acceptance PRs #313–#326 and the documentation reconciliations through PRs #312 and #324.

| Item | `main` | `develop` |
|---|---|---|
| Branch HEAD | `8ac0e305baa56092cffb436ba8d052cc76e96658` | `a4e8c241afd08a1a052f8c2dff657bd23a289302` |
| Tree SHA | `5bd6caea8f97ff25d0fad92e200f214498804ea6` | `6b9a1d6ba242049814c47130ee379c633c002780` |
| Tracked file blobs | 382 | 435 |
| Branch role | Production release line | Development / integration source of truth |

The Git compare API reports intentional history divergence: 782 commits ahead on the `develop` side and 25 commits behind relative to the common ancestry. These are ancestry counts, not counts of missing features or files.

### Actual tree comparison

A recursive Git tree comparison was performed using the exact commit tree SHAs above. Both Git tree responses were complete (not truncated).

| Tree relationship | Count |
|---|---:|
| Same path and identical blob SHA | 348 |
| Same path, different blob SHA | 18 |
| Present only on `main` | 16 |
| Present only on `develop` | 69 |

The 69 develop-only paths are largely the Schedule CSS extraction, split style-ownership suites, development governance/roadmap/release documents, browser visual smoke fixture, and Staging-specific migration/test artifacts. They are not 69 missing Production features.

The 16 main-only paths are:
- 13 Production-branch migration files listed in section 4.
- 2 historical Production release review documents.
- 1 Production-specific availability-removal migration test.

The 18 same-path/different-blob files are:

- `.github/workflows/phase-1-push-security-validation.yml`
- `.github/workflows/staging-qa-validation.yml`
- `docs/release/RELEASE_PROCESS.md`
- `src/features/availability/components/AvailabilityWorkspace.css`
- `src/features/schedule/components/ScheduleWorkspace.css`
- `src/features/schedule/components/ScheduleWorkspace.tsx`
- `src/styles/dark-theme.css`
- `src/styles/shared-components.css`
- `tests/architecture/featureDependencyGraph_test.ts`
- `tests/availability/recurringWeekPatternsMigration_test.ts`
- `tests/availability/removalApprovalAndInboxFilters_test.ts`
- `tests/requests/groupedSwapOfferMigration_test.ts`
- `tests/requests/groupedSwapRecipientSelection_test.ts`
- `tests/schedule/scheduleArchitecture_test.ts`
- `tests/schedule/specificDateOverrideMigration_test.ts`
- `tests/schedule/swapModalResponsive_test.ts`
- `tests/servants/monthlyServingDaySoftLimit_test.ts`
- `tests/styles/styleOwnership_test.ts`

Interpret these paths by purpose. In particular, the Schedule CSS difference is an architectural split on `develop`, while several test differences reflect different migration names and environment expectations. The extra `RELEASE_PROCESS.md` difference is intentional: develop now documents the manifest-based release snapshot procedure and explicit preservation of Production-only artifacts.

## 2. What is already implemented on Production main

The following merged work is part of the current `main` history.

### November 25 selective Production reconciliation

| PR / commit | State | Implemented scope |
|---|---|---|
| [#149](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/149) | Merged | Availability creator tracking, removal requests, administrator approval/decline, and notification database workflow |
| [#150](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/150) | Merged | Availability and Requests/Inbox application workflows, recurring availability patterns, grouped cross-date swap application flow |
| [#152](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/152) | Merged | Authenticated availability creator provenance hardening |
| [#153](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/153) | Merged | Reviewed Production drift-only database promotion and release evidence |
| [#154](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/154) | Merged | Selective application reconciliation from reviewed develop, including approved whole-bundle grouped-swap recipient UX |

These were selective reconciliations from reviewed source, not wholesale branch merges.

### Production database promotion already recorded as completed

PR #153 records that the user-confirmed Production backup was created and that the following two migrations were applied successfully to Production on 25 November 2026, in this order:

1. `20261125180000_gms_enforce_availability_creator_identity.sql` — Supabase ledger version `20261125164934`.
2. `20261125220000_gms_production_drift_only_promotion_20261125.sql` — Supabase ledger version `20261125164956`.

The recorded postflight confirmed:
- The `created_by` column and `auth.users` foreign key exist.
- All 236 historical availability rows were preserved with `created_by = NULL`; historical creators were not guessed.
- Availability-removal and grouped-swap workflow tables, policies, triggers, and indexes exist.
- The creator-scoped availability DELETE policy replaced the legacy broad servant DELETE policy.
- Grouped-swap recipient request visibility and the approved RPC permissions were installed.
- Anonymous execution was false for the five promoted workflow RPCs.
- The recurrence constraint includes `first_week`, `third_week`, `last_week`, and `weekend_occurrence`.
- The recorded business row counts were unchanged; no Staging data was copied.

Do not replay either migration as part of a future release. Do not edit Supabase's internal migration ledger. The recorded ledger versions differ from the canonical migration filename prefixes.

### Production deployment already recorded

PR #153 records a successful Vercel Production deployment for commit `d4d4ca1aaa12d828d91491c3f00cf9f4594e46a3`:
- Deployment: `dpl_FgUcuVurEcaYzVRBvK3LsRfFVGXB`
- State: `READY`
- Build: `tsc -b && vite build`
- The three Production aliases were verified against that deployment at the time.

This is historical evidence for the 25 November release, not proof that the current `main` HEAD (`8ac0e305`) is the currently deployed Production commit. Verify the live Vercel Production deployment and alias targets immediately before any future release. This audit did not inspect or change live Vercel state.

### Approved application behavior already reconciled to main

PR #154 explicitly reconciled the approved grouped-swap recipient design:
- Accept the complete offered bundle or decline the complete bundle.
- No per-service checkboxes or partial recipient selection.
- Accept sends the complete offered target assignment ID list; decline sends an empty list.
- The administrator still reviews and executes the swap.
- Rows without a loaded schedule and assignment are omitted from the displayed group.

PR #154 also reconciled Team Leader / Coach / CG Leader registration behavior and responsive direct-swap modal styling. Its description states that no new migration was needed for the grouped-swap UI alignment because the Production RPC already accepted the complete offered ID list.

## 3. Main-only CSS cleanup PRs #288–#297

All PRs #288–#297 were merged into `main` before the audited HEAD `8ac0e305`. They are implemented on the Production branch, but the original diffs target the monolithic `ScheduleWorkspace.css` and the consolidated style-ownership test.

| PR | Main implementation | Develop reconciliation status at this audit |
|---|---|---|
| [#288](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/288) | Remove duplicate dark assignment-overview tile surface rule | Reimplemented with main PRs #289–#292 in [PR #306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306); merged after all five workflows passed |
| [#289](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/289) | Remove legacy monthly church-tab selected palettes | Reimplemented in [PR #306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306); church-accent selected palettes retained |
| [#290](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/290) | Remove superseded assignment-location dark surface selector | Reimplemented selectively in [PR #306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306); active bulk-preview styling preserved |
| [#291](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/291) | Remove superseded assignment-location dark text selectors | Reimplemented in [PR #306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306); dedicated location text rules retained |
| [#292](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/292) | Remove overridden dark selected-tab background/border while retaining the independent inset indicator | Reimplemented in [PR #306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306); independent inset indicator retained |
| [#293](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/293) | Trim overridden selectors from dark surface groups | Partially reimplemented in [PR #307](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/307); only two superseded selector memberships removed; active develop-only surfaces retained |
| [#294](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/294) | Remove standalone upcoming-item dark surface rule while preserving independent shadow and church/category accents | Reimplemented in [PR #308](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/308) against the extracted dark-theme owner; church/category accent overrides retained |
| [#295](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/295) | Remove superseded dark error, workspace-panel, and selected-count palettes | No port required: develop already contains only the final canonical dark error, transparent workspace-panel, and selected-count declarations; existing ownership coverage retained |
| [#296](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/296) | Remove redundant narrow search-field span at <=520px | Reimplemented in [PR #301](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/301); merged as `9e3155ef` after all five workflows passed |
| [#297](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/297) | Remove generic narrow bulk-group action layout superseded by the more-specific church-group mobile grid | Reimplemented in [PR #303](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/303); canonical extracted responsive grid retained |

These are not instructions to cherry-pick or copy the old PRs. For every candidate, inspect current JSX usage, stylesheet imports/order, specificity, media queries, theme overrides, and the split ownership test. Reimplement only the declarations that are still redundant in the current `develop` tree.

**Disposition complete — 27 November 2026:** Every main CSS cleanup PR in #288–#297 now has an explicit develop disposition. PRs #288–#292 were reimplemented in #306; the safe subset of #293 was reimplemented in #307; #294 was reimplemented in #308; #295 required no port; #296 and #297 were reimplemented in #301 and #303. No original main PR branch was cherry-picked or retargeted. The develop-specific implementations were validated on their own PR heads. Remaining M2.1 work is the final cascade/ownership audit and visual acceptance, not a backlog of unreviewed #288–#297 candidates.

PR #298 was closed unmerged and must remain a reference only. Its intended bulk-group cleanup was independently reimplemented against the extracted develop stylesheet in PR #299, which is merged. PR #300 then reconciled the M2.1 roadmap. Neither #298 nor its main-based branch is a release source.

## 4. Migration inventory and environment-specific provenance

The repository contains 81 migration files on `main` and 77 on `develop`. A path-by-path inventory found:
- 68 migration paths are shared with identical blob SHAs.
- 13 migration paths exist only on `main`.
- 9 migration paths exist only on `develop`.
- There are no shared migration paths with different blob contents at this snapshot.

Migration filename counts are not a live database parity test. Several main-only and develop-only files are alternate names, timestamp orders, or consolidated/split forms of related functionality. The live catalog and migration ledger must be checked independently before any database release.

### Main-only migration files — preserve as Production branch history

**Migration application-status warning:** A file's presence on `main` does not prove that it has been applied to the live Production database. PR #153 explicitly records applied ledger versions for the two migrations listed in section 2; the remaining main-only migration files require a fresh Production ledger and catalog check before classifying them as applied or pending. Preserve their source files regardless of that status.


| Production migration | Release handling |
|---|---|
| `20261124130000_optimize_auth_rls_initplans_production.sql` | Production-specific RLS performance hardening; preserve and verify current catalog state |
| `20261124145003_promote_monthly_serving_day_soft_limit.sql` | Production canonical monthly soft-limit promotion; do not replay develop's equivalent sequence by filename |
| `20261124145016_reconcile_production_foreign_key_indexes.sql` | Production FK-index reconciliation; preserve |
| `20261124160000_consolidate_permissive_rls_policies_production.sql` | Production-named RLS consolidation; compare resulting policies, not migration names |
| `20261124170906_recurring_availability_service_scope.sql` | Production recurring service-scope history; crosswalk to develop's differently timestamped migration |
| `20261124174128_recurring_availability_service_scope_db_guard.sql` | Production recurring service-scope DB guard; crosswalk to develop |
| `20261125011247_harden_recurring_service_scope_names.sql` | Production-specific follow-up hardening; preserve and inspect live definitions |
| `20261125180000_gms_enforce_availability_creator_identity.sql` | Already applied to Production; ledger version recorded as `20261125164934`; do not replay |
| `20261125220000_gms_production_drift_only_promotion_20261125.sql` | Already applied to Production; ledger version recorded as `20261125164956`; do not replay |
| `20261127093000_gms_block_invalid_grouped_swap_creation.sql` | Production grouped-swap migration ordering/name differs from develop; compare SQL and live RPC behavior |
| `20261127094000_gms_notify_multi_service_swap_recipient.sql` | Production grouped-swap migration ordering/name differs from develop; compare SQL and live trigger behavior |
| `20261127094500_gms_validate_grouped_swap_destination_dates.sql` | Production grouped-swap migration ordering/name differs from develop; compare SQL and live validation behavior |
| `20261127114000_gms_grouped_swap_offer_creation_guard_and_notification.sql` | Production-only later grouped-swap guard/notification migration at this snapshot; verify equivalent behavior before any future migration proposal |

### Develop-only migration files — Staging/develop history, not a Production replay list

- `20261124150000_consolidate_permissive_rls_policies.sql`
- `20261124173000_recurring_availability_service_scope.sql`
- `20261124180000_servant_monthly_serving_day_soft_limit.sql`
- `20261124190000_recurring_availability_service_scope_db_guard.sql`
- `20261124191000_servant_monthly_serving_day_soft_limit_max_10.sql`
- `20261126010341_gms_remove_legacy_single_assignment_grouped_swap_rpc.sql`
- `20261127093000_gms_notify_multi_service_swap_recipient.sql`
- `20261127094000_gms_validate_grouped_swap_destination_dates.sql`
- `20261127094500_gms_block_invalid_grouped_swap_creation.sql`

Important distinctions:
- The monthly serving-day limit is represented by one Production promotion file versus a two-migration develop sequence. Do not apply both sequences.
- RLS consolidation and recurring service-scope migrations use different names/timestamps between branches. Compare exact policies, function definitions, grants, and live state.
- The availability creator/removal and grouped-swap Production promotion was consolidated into the 25 November Production drift bundle, while develop tracks related work through separate Staging-oriented migrations.
- The three grouped-swap migrations dated 27 November use different names/order between the branches. Do not infer dependency order from timestamp alone.
- The obsolete scalar grouped-swap RPC removal migration is develop/Staging-only in this inventory. The prior Production release review explicitly excluded legacy scalar overload cleanup from the Production drift bundle. Do not promote this migration without a fresh Production signature/caller audit and explicit approval.
- The 27 November Production grouped-swap guard/notification migration has no same-path counterpart in develop at this snapshot. It must be checked against current live Production definitions and develop's latest grouped-swap implementation before deciding whether any reconciliation is needed.

## 5. CI and test differences

At this snapshot:
- `main` has five workflow files; `develop` has six.
- `develop` adds `.github/workflows/modularity-visual-guardrails.yml`, which is absent from `main`.
- The Phase 1 and Staging QA workflow files differ between branches.
- Main's workflow invokes Production-specific migration tests and names; develop's workflow invokes Staging/develop-specific tests, CSS architecture checks, legacy grouped-swap RPC removal coverage, and responsive swap-modal coverage.
- Main contains `tests/availability/availabilityRemovalMigration_test.ts`, which is absent from develop. Develop contains `tests/requests/legacyGroupedSwapRpcRemoval_test.ts`, which is absent from main.
- The split `tests/styles/styleOwnership/*.ts` suites and browser visual smoke fixture are develop-only; main still has the consolidated style-ownership suite.

Do not copy workflow files or migration-source tests from one branch to the other wholesale. Keep environment-specific migration assertions aligned with the migration sequence that actually exists in that branch. For a future release candidate, run the develop visual guardrails and all applicable frontend, Deno, SQL-source, rollback-only Staging, and preview checks on the exact candidate SHA.

## 6. Critical correction to the release snapshot procedure

The existing release-process wording that says to copy the exact `develop` tree onto a `main`-based snapshot and verify that the entire snapshot tree matches `develop` is unsafe if interpreted literally.

The 27 November tree audit proves that `main` has 16 files absent from `develop`, including 13 Production migration files, two historical release review documents, and one Production-specific regression test. Replacing the entire `main` tree with the `develop` tree would delete these Production artifacts. Some migrations have already been applied to Production and must remain in repository history; deleting their source files is not an acceptable way to make branch trees match.

For future releases:
1. Create a release candidate from the exact current `main` SHA.
2. Create an explicit release manifest from the selected `develop` SHA. Classify each changed path as application source, test, workflow, migration, documentation, or environment/configuration.
3. Copy/reconcile approved application source and tests from `develop` selectively. Verify the resulting behavior and imports, especially where CSS has been extracted into multiple files.
4. Preserve all applied Production migration files and historical Production release evidence unless a separately reviewed archival policy says otherwise. Never delete an applied migration merely because it is absent from develop.
5. For each migration candidate, map it to live Production schema objects and the actual Supabase ledger. Mark already-applied, equivalent, Production-only, Staging-only, and genuine-gap cases. Do not replay a migration based on filename or timestamp.
6. Preserve Production-specific workflow/test expectations where needed, while adding validated develop guardrails. Do not replace the whole workflow set blindly.
7. Verify the release candidate against the manifest, not against an unconditional full-tree equality check with develop. Every main-only file must have an explicit keep, supersede, archive, or approved-remove disposition; applied migrations are keep-only in the normal release process.
8. Run the full release gate on the exact candidate SHA, including Staging QA, visual/browser checks, migration crosswalk, Preview smoke, and current Production preflight.
9. Obtain explicit approval for the exact main PR, any Production migration, and any Production deployment. These are separate approval gates.

This correction is necessary to preserve the agreed branch model: `develop` is the source of truth for ongoing application development; `main` remains the Production release line and retains its Production-specific migration provenance and release records.

## 7. Release readiness and outstanding work

This audit does not authorize a release. Before any future promotion:
- Complete M2.1 CSS cascade/ownership audit and visual acceptance on develop.
- Reconcile the remaining main CSS cleanup candidates against extracted develop stylesheets.
- Confirm all required workflows and test suites pass on the exact release candidate SHA.
- Review every same-path/different-blob file and every main-only file through the release manifest.
- Re-run the Production/Staging live catalog, migration ledger, grants/RLS, routine, trigger, cron, Edge Function metadata, and Vercel deployment preflight.
- Verify the current Production deployment commit and alias targets; the 25 November deployment record is historical.
- Confirm a current restorable Production backup before any database migration.
- Obtain explicit approval before merging to `main`, applying Production SQL, or initiating a Production deployment.

No Production database, Vercel, Edge Function, cron, secret, or data operation was performed for this audit. This document records repository evidence only.


## 8. Post-audit develop follow-up

The 27 November `e973f5af` snapshot has been superseded by the 28 November exact tree comparison in section 1. After the earlier snapshot:

| PR | Reimplemented main cleanup | Develop merge | Validation |
|---|---|---|---|
| [#301](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/301) | Main PR #296: remove redundant narrow search-field span | `9e3155ef2f62e7d0111d9b71c70f5db681cb4316` | All five PR workflows passed |
| [#303](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/303) | Main PR #297: remove generic narrow bulk-group action rules | `eb7739919bfc44ccddebf381bf7098c91cbaf7fd` | All five PR workflows passed |
| [#306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306) | Main PRs #288–#292: dark Assignment Overview, church-tab, location, and selected-state cascade cleanup | `0d9557f4743d9dcf66dbea1f4d7462163e39bd84` | All five PR workflows passed after correcting a test selector-boundary assertion; 739 CSS characters removed |
| [#307](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/307) | Safe develop-specific subset of main PR #293: remove two superseded dark surface selector memberships | `78d57c5c113d2a715b8232261be56869d1a1c4cd` | All five PR workflows passed; 95 CSS characters removed |
| [#308](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/308) | Main PR #294: remove duplicate upcoming-assignment dark surface rule from the extracted theme owner | `c7a4c1da72d78f92f910f6578d2fbea0d474e09d` | All five PR workflows passed; 111 CSS characters removed; text and church-accent rules retained |

Both were independent CSS/test reimplementations against the extracted `develop` stylesheets. Neither changed `main`, application behavior, database migrations, or Production configuration.

**Current 28 November tree snapshot (after PR #326):** `main` HEAD `8ac0e305baa56092cffb436ba8d052cc76e96658` / tree `5bd6caea8f97ff25d0fad92e200f214498804ea6`; `develop` HEAD `a4e8c241afd08a1a052f8c2dff657bd23a289302` / tree `6b9a1d6ba242049814c47130ee379c633c002780`. The recursive comparison is complete (not truncated): 348 identical path/blob pairs, 18 same-path/different-blob files, 16 main-only files, and 69 develop-only files. The 16 main-only files remain the 13 Production migration files, two historical release reviews, and one Production-specific availability-removal test. Regenerate the recursive tree comparison and release manifest from fresh branch SHAs immediately before constructing any release candidate.

### 28 November 2026 — latest develop follow-up

| PR | Develop change | Merge commit | Validation |
|---|---|---|---|
| [#313](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/313) | Consolidate Personal Upcoming dark-theme declarations and remove empty media-query blocks | aaab1ad1e3cfb02912bcef9ac8f1222079f1d565 | All five required workflows passed |
| [#314](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/314) | Correct Schedule workspace tab grid breakpoints | 6d1616e017dc3b745212bebbf05c779d520ab5a8 | All five required workflows passed |
| [#315](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/315) | Canonical monthly church date header light/dark/mobile cascade | 0e228ecc5f3178c9c9c9d49ebf6c2d5eca44617a | All five required workflows passed |
| [#316](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/316) | Remove superseded Church-wide action flex refinements | 91d32a576b256d18d86be272f85ad31703f5d3b4 | All five required workflows passed |
| [#317](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/317) | Remove superseded Personal Upcoming typography rules | dcea86cd86d8410fb44fa207cc31fe657537c4e8 | All five required workflows passed |
| [#318](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/318) | Remove redundant My Days mobile declarations | 5ccda65653d481091bda693f07016972eb5cd001 | All five required workflows passed |
| [#319](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/319) | Consolidate My Next church identity rail width | f654b08d6521dfd3dc4419414ff24fe937ec6cc6 | All five required workflows passed |
| [#320](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/320) | Remove superseded Personal Schedule summary mobile rules | 576cf00bdedff0d319e63de7bc3864a7697fff4c | All five required workflows passed after correcting test fixture tuple ownership |
| [#322](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/322) | Move Bulk Assignment row-action dark palette into Schedule ownership | 3eed058c8757252f99b90df27079a22a75de2941 | All five required workflows passed on the updated develop baseline |
| [#323](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/323) | Expand visual acceptance matrix and correct the Bulk Assignment Select column width | 62bea7633c4237ce6f53a90b9014cc04577e9d8e | All five required workflows passed; 96 layout checks and 24 screenshots reviewed |
| [#325](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/325) | Remove no-op Personal Schedule My Days grid positioning | 9236aa76099ba0f3ccadaae2d1ce7ef98996f6c9 | All five required workflows passed; active single-column layout and typography preserved |
| [#326](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/326) | Move Availability-only bulk servant list styles out of shared CSS and remove unrendered Schedule rules | a4e8c241afd08a1a052f8c2dff657bd23a289302 | All five required workflows passed after correcting stale ownership assertions; visual guardrails passed |

PR #321 was closed unmerged because its branch was based on the pre-#320 develop commit. Its intended row-action theme ownership change was reimplemented against the current base in PR #322. No original stale-base branch was merged.

The expanded browser fixture is an unauthenticated representative DOM/CSS check, not a live application or authenticated workflow test. Authenticated visual/pixel-diff acceptance remains deferred until a dedicated non-Production test identity and approved environment are available. The M2.1 extraction count remains 40; PRs #325 and #326 are cascade/ownership cleanup, not new extractions. The final 28 November recursive tree comparison is 348 identical blobs, 18 same-path/different-blob files, 16 main-only files, and 69 develop-only files. No Production deployment, database migration, data operation, AI Worker deployment, or Vercel configuration change was performed.


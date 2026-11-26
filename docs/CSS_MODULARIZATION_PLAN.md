# GMS Sound Scheduling System — CSS Modularization Plan

## Objective

Complete the move from a cascade-heavy global stylesheet to explicit, feature-owned styling without changing the visual design or causing desktop/mobile regressions. This is a staged extraction, not a redesign.

## Historical baseline (pre CSS foundation extraction)

The following measurements are retained as historical context from the earlier CSS extraction stage, not as the current working baseline. Inspected on branch `security/push-endpoint-hardening`:

- `src/style.css`: approximately 89.7 KB and 1,600 lines.
- The global stylesheet still contains shared primitives, many feature-specific selectors, cross-cutting dark-mode overrides, and a large number of `!important` declarations.
- Nine feature-owned stylesheets exist under `src/features`, plus `src/app/components/AppShell.css`.
- `ScheduleWorkspace.css` is the largest extracted feature stylesheet at approximately 52.4 KB / 1,409 lines.
- `AvailabilityWorkspace.css` is approximately 15.5 KB / 439 lines.
- Schedule and Availability light/responsive rules have been extracted more fully than their dark-mode ownership. Several dark rules remain global intentionally because cascade order previously determined their effective appearance.

The current arrangement is a valid intermediate state. Moving dark rules mechanically would risk bringing back the exact kind of overflow and contrast regressions already observed.

## Target ownership

### Global foundation — keep small and stable

`src/styles/tokens.css` owns semantic design tokens only: surface, text, border, accent, focus, status, navigation and spacing values.

`src/styles/base.css` owns document resets, body defaults, heading defaults, native-control defaults, and global accessibility preferences such as reduced motion.

`src/style.css` becomes the import manifest plus genuinely shared primitives: buttons, generic cards, form controls, tables, banners, utility text and common empty states. It must not encode the internal layout of Schedule, Availability, Requests, Servants, Auth, Audit or Statistics.

### App shell

`src/app/components/AppShell.css` owns sidebar, header, page frame, mobile bottom navigation, More menu, and their light/dark/responsive states.

### Feature stylesheets

Each feature owns its component layout, responsive behavior, and dark-mode styling:

- Auth: login, registration, recovery and profile forms.
- Schedule: overview, daily calendar, assignment matrix, bulk assignment, generation and schedule dialogs.
- Availability: single entry, bulk entry, recurring rules, serving preferences and availability records.
- Servants: KPI/dashboard, servant directory, account-link dialog and record details.
- Requests: admin requests, servant Inbox, notification history and request dialogs.
- Notifications: push settings and notification-specific affordances.
- Statistics: metrics, location summaries, tables and servant statistics.
- Audit: audit rows, pagination and filters.

Feature stylesheets must not rely on accidental import order or broad global selectors to obtain their final appearance.

## Phased execution

### C0 — Establish visual baselines and ownership inventory

- Capture desktop and mobile screenshots for each feature in light and dark themes.
- Record the final computed appearance of shared primitives and feature-specific components.
- Inventory global selectors by owner and classify them as shared, shell, or feature-specific.
- Add/extend a browser screenshot harness before moving complex layout or dark-mode rules.
- Freeze visual changes while establishing parity.

Exit criteria: every moved selector has an identified owner and a baseline screenshot.

### C1 — Stabilize the shared foundation

- Consolidate semantic tokens and compatibility aliases.
- Identify the true shared control/card/table/button primitives.
- Replace feature-specific values that can use semantic tokens without changing contrast.
- Keep the global reset and shared primitives in the global foundation.
- Avoid introducing CSS cascade layers during the first extraction pass; the existing `!important` precedence must be understood before changing cascade semantics.

Exit criteria: no feature layout is moved in this phase; shared controls remain visually identical.

### C2 — Finish Schedule ownership

- Split the large Schedule stylesheet by actual component ownership: workspace/calendar, daily summary, assignment overview/matrix, bulk actions, generation panel and dialogs.
- Move each component's light rules and matching dark overrides together.
- Keep responsive rules beside the component they affect.
- Replace broad generic selectors with scoped `.schedule-*` owners where practical.
- Remove duplicate declarations only after screenshot parity and computed-style review.

Exit criteria: Schedule UI has no internal layout rules left in `src/style.css`; week/month calendar, assignment matrix and generation flows match their baselines.

### C3 — Finish Availability ownership

- Move remaining bulk-form, recurring-rule, serving-preference and availability-row selectors to Availability-owned files.
- Co-locate dark and narrow-viewport overrides with their component.
- Explicitly test fieldsets, checkbox grids, date/time inputs, native select controls and long validation messages.
- Preserve the existing form order and behavior.

Exit criteria: no Availability-specific layout rules remain global; the registration CG-day fix is not affected.

### C4 — Auth, profile and people/request features

- Consolidate Auth and Member Profile control rules under their own owners.
- Move remaining Servants, Requests/Inbox, Notifications, Statistics and Audit selectors.
- Keep shared tables and controls global only when they are truly shared.
- Check account-link dialogs, request actions, notification settings and long user names at mobile widths.

Exit criteria: each feature owns its own light, dark and responsive presentation.

### C5 — Dark-mode and cascade cleanup

- Remove superseded dark-mode rules one feature at a time.
- Replace duplicated literal colors with semantic tokens where parity can be demonstrated.
- Reduce `!important` only when the normal cascade produces the same computed style.
- Do not use broad specificity increases to compensate for ownership mistakes.
- Introduce cascade layers only as a separately reviewed change after all feature imports are explicit and precedence tests exist.

Exit criteria: no duplicate dark-mode declarations for the same component state; theme toggling does not alter layout or interaction geometry.

### C6 — Final QA and acceptance

Use a browser automation and screenshot matrix:

| Viewport | Required checks |
|---|---|
| 320 × 740 | No horizontal overflow; controls and actions remain reachable |
| 360 × 800 | Registration, Availability and bottom navigation |
| 375 × 812 | Forms, dialogs, date/time controls and keyboard behavior |
| 390 × 844 | Schedule calendar, Inbox and More menu |
| 430 × 932 | Full-width forms, cards and matrix overflow |
| 768 × 1024 | Navigation transition and tablet workspace |
| 1024 × 768 | Dense desktop/table layouts |
| 1440 × 900 | Sidebar, content bounds, calendar and admin matrix |

Run every viewport in light and dark themes. Include keyboard navigation, focus visibility, Escape behavior, reduced-motion preference, long names, empty states, loading states, validation errors, and the iOS software keyboard.

Acceptance requirements:

1. No horizontal page overflow.
2. No overlapping controls, legends, labels, or cards.
3. Every action remains reachable above the fixed mobile navigation and safe-area inset.
4. Focus rings stay visible and inside the viewport.
5. Color contrast and status semantics remain consistent.
6. No feature stylesheet imports another feature's stylesheet.
7. Feature-specific selectors are absent from the global stylesheet.
8. All Deno, frontend build, SQL staging, and browser visual tests pass.
9. No production deployment or database change is bundled into CSS extraction.

## Execution guardrails

- Work only on the approved working branch; never merge to `main` as part of modularization.
- One feature/ownership boundary per commit.
- No broad CSS rewrite or automated selector move without a visual baseline.
- Keep database schema, migrations, secrets, Supabase Edge Functions, and production configuration out of CSS work.
- Do not trigger Vercel previews without explicit approval.
- Report moved selector groups, remaining global ownership, visual test coverage, and CI result after each phase.


## Latest working baseline — 26 November 2026

Inspected on `develop` immediately after M1 merge commit `aeab105046f23aa9df2fceaffe5fce1349205f5c`:

- `src/style.css`: 353 bytes / 7 lines; it is an import manifest for tokens, base, shared primitives, and dark theme.
- `src/features/schedule/components/ScheduleWorkspace.css`: 146797 UTF-8 bytes / 3,408 lines.
- `src/features/schedule/components/MonthlySmartScheduler.css`: 36,871 characters / 888 lines.
- The pre-extraction Schedule stylesheet inventory recorded 768 `!important` occurrences, 107 media-query blocks, and approximately 957 hard-coded color occurrences. The M1 CSS guard now reports Schedule-wide diagnostics after expanding all 16 modules: 768 `!important` declarations, 797 hard-coded hex color values, and 211 repeated selector groups. These are diagnostics, not automatic removal targets; the structural split does not remove or normalize them.
- `ScheduleWorkspace.tsx` imports `ScheduleWorkspace.css`; its related presentation is shared across `ScheduleManagementPanels.tsx`, `ScheduleDisplayComponents.tsx`, and `ScheduleDialogs.tsx`. The Monthly Smart Scheduler already has its own stylesheet import.

### M2.1 first extraction boundary

The initial decomposition is implemented in [PR #159](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/159): `ScheduleWorkspace.css` remains the single import entry point and imports 16 contiguous modules under `src/features/schedule/components/schedule-workspace/`. The manifest preserves the original source order. A Deno regression test reconstructs the original Git blob SHA (`a1456a13c19c5be9bb08853a2e8208df1d830b61`) from the module contents, proving byte-for-byte extraction. The full Phase 1, Staging QA, Monthly Smart Scheduler, Production branch validation, and visual guardrail workflows all passed; the browser fixture reported 64 layout checks and 16 screenshots with zero failures. The 16 modules are transitional source-order boundaries, not the final component-scoped structure. Continue with component-specific grouping, moving matching light/dark/responsive rules together, only after reviewing selector ownership and visual parity. Selector consolidation, token replacement, specificity changes, and removal of `!important` remain separate reviewable tasks.

The CSS ownership Deno tests and local Playwright fixture must expand the manifest imports in their declared order. Do not treat the representative-DOM screenshot fixture as an authenticated application baseline or pixel-diff test.


### Schedule component ownership map — next M2.1 slice

The current 16 files preserve source order and are transitional. The next pass should converge on these actual React ownership boundaries:

| Component owner | Main visual responsibilities | Selector families to reconcile |
|---|---|---|
| `ScheduleWorkspace.tsx` | Workspace tabs, filters, view switches, page headings, calendar-period navigation and workspace disclosures | `.schedule-workspace-*`, `.filters`, `.calendar-switch`, `.filter-panel-*`, `.collapsible-panel`, `.calendar-period-*` |
| `ScheduleManagementPanels.tsx` | Assignment overview, bulk assignment matrix, selection/pagination, workload guidance, recurring templates and generation controls | `.assignment-overview-*`, `.bulk-*`, `.workload-*`, `.generate-*`, `.template-*`, `.church-bulk-*` |
| `ScheduleDisplayComponents.tsx` | Daily overview, church-grouped calendar, service cards, role cells and personal upcoming schedule | `.daily-*`, `.monthly-church-*`, `.church-schedule-*`, `.schedule-card`, `.my-*`, `.role-*`, `.coverage-pill` |
| `ScheduleDialogs.tsx` | Direct/grouped swap flows and assignment dialogs | `.swap-*`, .swap-modal, assignment dialog-specific selectors; keep genuinely shared modal primitives global |
| `MonthlySmartScheduler.tsx` / `MonthlySpecialServiceComposer.tsx` | Monthly planner, preview, workload, AI explanation and one-off service composer | Already use the separate `MonthlySmartScheduler.css`; retain as the M2.4 boundary |

Do not simply move all dark-mode rules into one theme file. Co-locate a component's light, dark and responsive rules only after the final selector owner and cascade relationship are established. Generic selectors such as `.filters` and `.collapsible-panel` should be scoped only after all usage sites are verified.

### Transitional 16-module ownership crosswalk

The module names describe source-order slices, not exclusive component ownership. The following inventory was checked against the selectors in each CSS file and the Schedule React component boundaries. It is intended to prevent moving a whole transitional file into the wrong owner.

| Transitional module | Dominant selector families found in source | Ownership to resolve before moving |
|---|---|---|
| 01 — workspace controls | `.filters`, `.collapsible-panel`, `.template-picker-head`, `.bulk-apply-footer` | Workspace filters/disclosures; Management template and bulk actions |
| 02 — dark theme overrides | `.bulk-servant-list`, dark daily-location/service selectors, `.generate-controls` | Cross-owner theme rules; split by the underlying light-rule owner, not into one global dark file |
| 03 — daily overview foundation | `.daily-overview`, `.daily-card`, `.schedule-card`, `.role-grid`, `.generate-panel` | Display daily cards and role grid; Management generation panel |
| 04 — calendar and personal schedule | `.calendar-switch`, `.calendar-period`, `.my-schedule-summary`, `.my-upcoming-panel`, `.church-bulk-actions`, `.swap-modal` | Workspace calendar controls; Display personal schedule; Management church actions; Dialog swap modal |
| 05 — generation and location controls | `.schedule-location-group`, `.generate-panel`, `.template-options`, `.workload-preview`, `.new-template-form`, `.filter-panel-collapsible`, `.bulk-preview-card` | Management generation/templates/workload; Workspace filter disclosure; preserve any shared display guidance |
| 06 — bulk assignment center | `.bulk-assignment-center`, `.bulk-matrix`, `.bulk-preview-panel`, `.workload-warning` | Management |
| 07 — assignment overview | `.assignment-overview-*`, `.bulk-assignment-collapsible`, `.bulk-church-group` | Management |
| 08 — workspace and matrix | `.schedule-workspace-tabs`, `.schedule-page-heading`, `.assignment-overview-ops`, `.bulk-matrix`, `.assignment-field-feedback`, swap modal header | Workspace tabs/headings; Management assignment matrix; Dialog modal header |
| 09 — assignment matrix refinements | bulk matrix headers, bulk group actions, assignment feedback | Management |
| 10 — daily overview and schedule cards | `.daily-service-row`, `.daily-service-identity`, `.daily-assignee-cell`, `.church-schedule-group`, plus bulk selection/pagination | Display daily services and church groups; Management bulk matrix selection/pagination |
| 11 — assignment dark theme | dark `.generate-panel` and `.generate-note` selectors | Management; co-locate with generation panel light and responsive rules |
| 12 — responsive controls and manual tools | `.assignment-tools-section`, `.assignment-tools-summary`, `.bulk-row-actions`, template form and responsive service rows | Primarily Management; responsive rules must follow each control's eventual owner |
| 13 — calendar agenda and church identity | `.calendar-period-accordion`, `.daily-church-tabs`, `.daily-service-card`, `.monthly-church-overview`, `.my-upcoming-item`, `.bulk-church-group`, special-service controls | Display calendar and personal schedule; Management bulk groups/locations; monthly special-service composer where the JSX confirms ownership |
| 14 — assignment selectors and feedback | `.bulk-servant-select-wrap`, `.assignment-field-feedback`, `.my-next-service`, daily service-card labels | Management assignment selectors/feedback; Display personal and daily service presentation |
| 15 — schedule typography | schedule-card titles, bulk matrix columns, daily service-card headings, personal upcoming schedule | Display and Management; keep typography with the owning component rather than a global Schedule typography bucket |
| 16 — swap dialogs | `.swap-modal`, `.swap-flow-fields`, `.swap-source-options`, `.swap-exchange-preview` | Dialogs; only genuinely shared modal primitives stay global |

**Observed coupling:** the most obvious cross-owner collisions are `.generate-panel` (Management) also present in the early daily foundation, `.church-bulk-actions` (Management) mixed with personal schedule rules, `.bulk-matrix` (Management) repeated in daily and responsive slices, `.swap-modal` (Dialogs) embedded in calendar/workspace slices, and `.my-upcoming-*` (Display) mixed into calendar, church-identity and typography slices. These are not safe whole-file moves.

**Required next operation:** build a selector-to-JSX usage inventory and split by individual rule groups, including their dark and media-query variants. Retain the manifest as the compatibility entry point until all moved rules have a stable owner and actual rendered-component visual evidence. The current representative-DOM Playwright fixture is a layout smoke test only; it does not authorize a broad component stylesheet move or establish authenticated live-app pixel parity.

### Component ownership regression anchors

Added `tests/schedule/scheduleCssComponentOwnership_test.ts` as a focused source-level guard. It checks representative static class anchors against the four actual Schedule component files (workspace, management panels, display components, and dialogs), and explicitly records `.assignment-field-feedback` as shared by Management and Dialogs. These anchors are intentionally not an exhaustive selector map and do not prove runtime visual parity. They protect the ownership boundary while the full selector-to-JSX inventory is completed.

### First-pass selector-to-JSX audit — 26 November 2026

A source-level pass compared the 16 extracted CSS modules with static `className` literals in the four Schedule component files. It found **1,016 distinct selector heads** in the module files: 65 selector groups intersected static class names found in more than one component, and 236 did not intersect any static class literal in those four files.

These are triage counts, not an ownership verdict. The audit is intentionally conservative and incomplete: it does not fully parse JSX expressions/template literals, child components rendered inside the Schedule tree, class names assembled by helpers, global shared primitives, or selector applicability at runtime. In particular, the 236 unmatched selectors are **not** approved for deletion; some may be legacy styles, while others may belong to nested or dynamically composed markup. The 65 multi-owner intersections also include broad utility classes such as `.btn` and `.subtle`, so they do not all indicate genuine shared component ownership.

**Next audit steps:** expand the JSX inventory to nested components and dynamic class expressions; distinguish shared primitives from true multi-owner selectors; inspect unmatched selectors against all Schedule descendants and app-wide usage; then choose a small, unambiguous component rule group for the first stylesheet move. Preserve the manifest order and do not move mixed light/dark/responsive rule groups until the corresponding owner and cascade relationship are confirmed.

The latest visual workflow passed on implementation head `ba52fcf5f04fe97c42e6f73e3d03eebdd7b834c6`: 64 layout checks across eight viewports and two themes, 16 screenshots, zero failures. The evidence covers representative Availability, Requests, Schedule and Servants fixtures; it is not an authenticated live-app or pixel-diff baseline. The screenshot artifact is retained for seven days in [workflow run 45763494729](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45763494729).

### M2.1 validation evidence — 26 November 2026

Latest implementation head validated: `ba52fcf5f04fe97c42e6f73e3d03eebdd7b834c6` (PR #159).

- Phase 1 full test set: passed — [workflow run 45763494677](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45763494677). Frontend TypeScript/Vite build, Deno suite, and rollback-only staging SQL regressions all passed.
- Modularity browser visual guardrails: passed — [workflow run 45763494729](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45763494729). Playwright smoke matrix and screenshot upload steps completed successfully.
- Staging QA: passed — [workflow run 45763494648](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45763494648).
- Monthly Smart Scheduler validation: passed — [workflow run 45763494717](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45763494717).
- Production-branch validation: passed — [workflow run 45763494679](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45763494679).
- Visual evidence artifact `gms-modularity-visual-evidence` was created (1,218,395 bytes; not expired at validation time).

**Scope qualification:** these are source/CI and representative-DOM browser smoke results. They are not authenticated live-app pixel-diff evidence. A dedicated non-Production test identity/environment is still required before claiming full live visual parity. M2.1 therefore remains in progress: the 16-file import manifest is a structural extraction, not yet final component-owned CSS.

### M2.1 remaining work after the structural extraction

- Map every selector group to the owning component above; identify selectors shared by multiple owners.
- Split transitional modules into component-owned stylesheets while preserving import order and computed styles.
- Co-locate each owner's light, dark, and responsive rules.
- Replace broad generic selectors with explicit Schedule-scoped selectors where safe.
- Reduce duplicate selectors, hard-coded colors, and `!important` only after computed-style and visual parity evidence.
- Keep authenticated live-app and pixel-diff baselines deferred until a dedicated non-Production identity/environment exists.


### Latest M2.1 validation — 26 November 2026

Validated implementation head: `c3d9b871457cc1565acc608725b1f16d62a6d1b1` on PR #159.

- [Phase 1 full validation — 45765016699](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016699): passed (frontend TypeScript/Vite, full Deno suite, rollback-only Staging SQL suite).
- [Modularity visual guardrails — 45765016750](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016750): passed (browser smoke matrix and screenshot artifact upload).
- [Staging QA — 45765016648](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016648): passed.
- [Monthly Smart Scheduler — 45765016586](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016586): passed.
- [Production branch validation — 45765016636](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016636): passed.

The selector inventory now recognizes dynamic class prefixes and JSX expression boundaries; the Schedule CSS ownership/inventory test passed in the Phase 1 Deno suite. These checks remain a conservative source-level aid, not an exhaustive JSX parser or runtime ownership proof. Continue to review each candidate against nested descendants and global shared primitives before moving rules.

**Do not close M2.1 yet.** The 16 modules are still transitional source-order slices. The next implementation step remains a small, unambiguous component-owned rule-group extraction, preserving source/cascade order and moving the relevant light/dark/responsive variants together. The representative-DOM browser fixture is not authenticated live-app or pixel-diff evidence; that remains deferred pending a dedicated non-Production test identity/environment. No merge or deployment is authorized by this validation update.


### Component-owned CSS extraction 01 — ScheduleDialogs — 26 November 2026

Moved the final swap-dialog source-order slice into `src/features/schedule/components/ScheduleDialogs.css` and imported it directly from `ScheduleDialogs.tsx`. The `ScheduleWorkspace.css` compatibility manifest now contains 15 transitional modules; dialog styles are no longer owned by that manifest. The Deno Schedule style reader includes the component stylesheet after the manifest for selector inventory and reconstruction checks. The browser smoke fixture likewise loads it after the Schedule manifest so its late override order is preserved.

Validated extraction head: `caa7de46a706e971970401a27b01e13ffb3d7ac5`.

- [Phase 1 full validation — 45765715359](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715359): passed, including TypeScript/Vite, Deno ownership/architecture tests, and rollback-only Staging SQL.
- [Modularity visual guardrails — 45765715264](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715264): passed, including 64 layout checks and screenshot artifact upload.
- [Staging QA — 45765715322](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715322): passed.
- [Monthly Smart Scheduler — 45765715278](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715278): passed.
- [Production branch validation — 45765715269](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715269): passed.

This extraction preserves the original dialog stylesheet content and its late cascade position in the smoke fixture. It does not yet prove authenticated live-app pixel parity. Continue with small rule groups only; do not move mixed-owner modules wholesale or normalize selector values during ownership extraction.


### Component-owned CSS extraction 02 — ScheduleManagementPanels pagination — 26 November 2026

Moved the isolated `.bulk-pagination` rule group (desktop layout, button sizing, and the max-width 520px mobile variant) out of transitional module `10-daily-overview-and-schedule-cards.css` into `src/features/schedule/components/ScheduleManagementPanels.css`, imported directly by `ScheduleManagementPanels.tsx`.

Ownership was verified against the JSX: `.bulk-pagination` is rendered by the management panels component around the upcoming-services pagination control. The group has no Schedule-specific dark-theme override; its responsive rule travels with the base group. The remaining module-10 selectors stay in the compatibility manifest because it contains mixed Display and Management ownership.

The Deno style reader reinserts the extracted stylesheet at its exact original position inside module 10 when reconstructing the pre-split CSS blob. The first CI run caught that appending it after the whole module changed the blob hash; the insertion now uses a guarded cascade anchor immediately before the dark calendar overrides. The browser smoke fixture loads the new component stylesheet after the Schedule manifest and before the dialog stylesheet. The extracted selectors are unique to this pagination group, so this later component stylesheet load does not supersede another matching Schedule rule group.

Added a CSS ownership regression test for the component import and both desktop/mobile rule anchors. No business logic, assignment rules, schedule behavior, theme tokens, or production configuration changed. All five required workflows passed on final head `6e6d0b3dab4e65319a9a8874959adaa8da9a8238` (runs `45767370518`, `45767370574`, `45767370557`, `45767370498`, `45767370544`). The full CSS blob reconstruction test passed byte-for-byte.


### Reconstruction regression correction — 26 November 2026

The first full Phase 1 run after extraction caught a source-order reconstruction mismatch: the extracted pagination rules had originally appeared inside module 10, before the dark calendar overrides, not at the end of module 10. The browser fixture and all other validation workflows passed, but the byte-for-byte Git blob test failed with hash `846f5801187b5a9b92a592c008104eea016cf3b7` instead of the expected `a1456a13c19c5be9bb08853a2e8208df1d830b61`.

Corrected `readScheduleStyles()` to reinsert the extracted component stylesheet at the exact in-module cascade anchor before the dark calendar overrides. The helper now fails closed if that anchor moves. This restores the original source order for reconstruction and aggregate diagnostics; the actual component stylesheet remains imported by `ScheduleManagementPanels.tsx`. Full CI revalidation is pending.


### Expanded Schedule selector inventory — 26 November 2026

Expanded the source-level selector inventory from four primary owner files to every `.tsx` component discovered recursively under `src/features/schedule/components`. The scan records the owning component file for each matched selector, recognizes static literals and supported dynamic template prefixes, and compares multi-component intersections against global CSS selectors so shared global utilities are reported separately from component-to-component overlap.

The inventory remains diagnostic rather than a JSX compiler or runtime ownership proof. Latest validated result: 8 Schedule TSX components scanned; 234 CSS class selectors; 195 mapped; 7 multi-component intersections; 4 global-utility intersections; 36 Schedule-family selectors remain for manual review. Unmatched selectors are manual-review candidates only and must not be deleted or moved based on absence from this scan. Before each subsequent extraction, inspect nested rendered components, CSS selector ancestry, theme variants, media queries, and global primitives.


### Final revalidation — 26 November 2026 — head `6e6d0b3dab4e65319a9a8874959adaa8da9a8238`

All five required workflows passed:

- [Phase 1 full validation — 45767370518](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370518): passed; frontend, Deno, and rollback-only staging SQL jobs all green. The CSS blob reconstruction test passed byte-for-byte, the new management pagination ownership test passed, and the expanded eight-component selector inventory passed.
- [Modularity visual guardrails — 45767370574](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370574): passed; 64 layout checks, 16 screenshots, zero failures, 18 CSS files loaded. Artifact: [15091949667](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370574/artifacts/15091949667).
- [Staging QA — 45767370557](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370557): passed.
- [Monthly Smart Scheduler — 45767370498](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370498): passed; isolated AI Worker deployment skipped.
- [Production branch validation — 45767370544](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370544): passed.

Schedule diagnostics remain at 768 `!important` declarations, 797 hard-coded hex color values, and 211 repeated selector groups. These are tracked diagnostics, not cleanup targets until each selector's ownership and visual impact are understood.

No Vercel Preview or Production deployment occurred. No Production database, migration, secret, Edge Function, or configuration was changed. PR #159 remains open and unmerged.


### Component-owned CSS extraction 03 — ScheduleWorkspace calendar grouping — 26 November 2026

Moved the servant calendar grouping base/responsive rules and shared calendar switch dark-theme variants from transitional module `10-daily-overview-and-schedule-cards.css` into `ScheduleWorkspaceComponent.css`, imported directly by `ScheduleWorkspace.tsx`. Source inspection confirmed both calendar-switch instances are rendered by ScheduleWorkspace and no other Schedule TSX component declares these classes.

The browser visual fixture loads this component stylesheet immediately after the ordered Schedule manifest and before the independently owned Management Panels, group actions and Dialogs stylesheets. The Deno Schedule reader reinserts the two extracted slices at guarded original source anchors so the pre-split Git blob reconstruction remains byte-for-byte exact. Ownership tests verify the component import, base/responsive/dark selectors, and removal from the transitional module.

No business logic, schedule behavior, theme values, selector declarations, or responsive breakpoints were changed. This is an isolated ownership move; further Schedule CSS extraction remains subject to exact reconstruction and full five-workflow validation.


### Reconstruction anchor correction — ScheduleWorkspace calendar grouping — 26 November 2026

The first CI run after extraction correctly failed because the management-pagination reconstruction helper still expected the dark calendar-switch selector that had just been moved into `ScheduleWorkspaceComponent.css`. Updated the management stylesheet insertion anchor to the stable following section comment, then reinserted the extracted dark-theme rules immediately before that comment. This preserves the original order: management pagination, calendar-switch dark rules, then daily schedule presentation. The byte-for-byte reconstruction test remains unchanged and must pass; no test was weakened.


### Final validation — ScheduleWorkspace calendar grouping extraction — 26 November 2026

Validated implementation head: `2394f5e00cd4fd712aa478f1a24f0e0b9e2a17c0`.

- [Phase 1 full validation — 45768542184](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542184): passed; frontend, full Deno suite and rollback-only Staging SQL all green. The byte-for-byte legacy CSS Git blob reconstruction test passed, as did the new ScheduleWorkspace calendar ownership test.
- [Modularity visual guardrails — 45768542211](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542211): passed; 64 layout checks, 16 screenshots, zero failures, 20 CSS files loaded. Evidence artifact: [15093475728](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542211/artifacts/15093475728).
- [Staging QA — 45768542138](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542138): passed.
- [Monthly Smart Scheduler — 45768542134](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542134): passed; isolated AI Worker deployment skipped.
- [Production branch validation — 45768542143](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542143): passed.

The first CI attempt correctly rejected a stale reconstruction anchor after the dark-theme selector was extracted. The helper was updated to use the stable next-section comment, and the original hash assertion was retained. The corrected head passed all five workflows. M2.1 remains in progress; no merge, Vercel Preview, Production deployment, Production database change, migration, secret, Edge Function or configuration change occurred.


### Component-owned CSS extraction 04 — ScheduleManagementPanels matrix status — 26 November 2026

Moved the compact `.bulk-matrix-status` label rules for draft/published states and their dark-theme color variants from transitional modules 08 and 11 into `ScheduleManagementMatrixStatus.css`, imported by `ScheduleManagementPanels.tsx`. JSX inspection confirmed the class is emitted by the bulk assignment matrix in ScheduleManagementPanels. The Deno reader reinserts the base and dark slices at guarded original anchors for byte-for-byte reconstruction; the browser smoke fixture loads the stylesheet in component import order. Ownership tests check both theme variants and ensure they no longer remain in transitional modules.

No status values, semantic behavior, business logic, or color declarations were changed. Full five-workflow validation is required before another extraction.


### Final validation — ScheduleManagementPanels matrix status extraction — 26 November 2026

Validated implementation head: `bc1d410a89f4e62f4107dfafe149a08555194e9f`.

- [Phase 1 full validation — 45769257454](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257454): passed; frontend, complete Deno suite and rollback-only Staging SQL all green. The byte-for-byte legacy CSS Git blob reconstruction and new matrix-status ownership tests passed.
- [Modularity visual guardrails — 45769257456](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257456): passed; 64 layout checks, 16 screenshots, zero failures, 21 CSS files loaded. Evidence artifact: [15092753512](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257456/artifacts/15092753512).
- [Staging QA — 45769257450](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257450): passed.
- [Monthly Smart Scheduler — 45769257492](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257492): passed; isolated AI Worker deployment skipped.
- [Production branch validation — 45769257503](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257503): passed.

The first run on this extraction head passed all tests without reconstruction or visual regressions. No Vercel Preview or Production deployment occurred. M2.1 remains in progress; PR #159 remains open and unmerged.


### Component-owned CSS extraction 05 — ScheduleManagementPanels pending matrix status — 26 November 2026

Extended `ScheduleManagementMatrixStatus.css` to own the `.bulk-matrix-pending` unsaved-edit indicator, including its dark-theme color. The base rule was moved from transitional module 10 and the dark variant from module 11. JSX inspection confirms the indicator is rendered inside the ScheduleManagementPanels bulk assignment table. The Deno reader reconstructs both original positions with guarded anchors; no duplicate style declarations or visual token changes were introduced. Full five-workflow validation is required before proceeding.


### Pre-validation helper review correction — pending matrix status — 26 November 2026

A final source review caught an incorrect intermediate array reference in the new reconstruction helper before the CI result was accepted. Corrected the mapping so the matrix dark status slice is reinserted into module 11, the pending indicator base slice into module 10, and the pending indicator dark slice into module 11. The byte-for-byte Git blob assertion remains unchanged and is the acceptance gate.


### Final validation — ScheduleManagementPanels pending matrix status extraction — 26 November 2026

Validated implementation head: `49f138450626e797651c714fc0b1229914842656`.

- [Phase 1 full validation — 45769731276](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731276): passed; frontend, full Deno suite and rollback-only Staging SQL all green. The byte-for-byte legacy CSS Git blob reconstruction test and expanded matrix-status ownership test passed.
- [Modularity visual guardrails — 45769731311](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731311): passed; 64 layout checks, 16 screenshots, zero failures, 21 CSS files loaded. Evidence artifact: [15093621770](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731311/artifacts/15093621770).
- [Staging QA — 45769731333](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731333): passed.
- [Monthly Smart Scheduler — 45769731336](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731336): passed; isolated AI Worker deployment skipped.
- [Production branch validation — 45769731296](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731296): passed.

The first helper attempt was rejected by TypeScript because of an incorrect intermediate array reference. The correction was committed separately and the complete five-workflow set passed on the validated head above. No tests were weakened. Aggregate Schedule diagnostics remain 768 `!important` declarations, 797 hard-coded hex values, and 211 repeated selector groups. No Vercel Preview or Production deployment occurred. M2.1 remains in progress and PR #159 remains open and unmerged.


### Bulk Assignment Matrix ownership crosswalk — 26 November 2026

The next cohesive ownership candidate is the Bulk Assignment Matrix rendered by `ScheduleManagementPanels.tsx` (the matrix toolbar and grouped table are in the `BulkAssignmentCenter` JSX around lines 247–248 at this plan revision). The class family is owned by ScheduleManagementPanels, but its styles are distributed across multiple transitional source-order modules:

| Source module | Current matrix-related responsibility | Extraction caution |
|---|---|---|
| `06-bulk-assignment-center.css` | Table base, cells, checkboxes, select controls, toolbar, horizontal overflow wrapper, responsive bulk-assignment layout | Some selector lists are shared with `.bulk-copy-panel`; split only the matrix selector from the grouped rule where necessary. |
| `07-assignment-overview.css` | Church-group wrapper and nested matrix wrapper/table sizing | Keep church-group summary styling with the matrix only where the same component owns it; do not move unrelated overview-card rules. |
| `08-schedule-workspace-and-matrix.css` | Dark table surfaces, sticky final action column, heading copy, assignment-cell controls, responsive toolbar and sticky-header refinements | Several blocks combine matrix and non-matrix selectors; preserve non-matrix declarations in place. |
| `09-assignment-matrix-refinements.css` | Later sticky header/action-column refinement | Preserve its late source order relative to earlier matrix rules. |
| `11-assignment-dark-theme.css` | Dark table header/cell/select/sticky-column styles and muted matrix copy | Several comma-separated rules combine matrix selectors with copy panels, workload and other management components. Split selector lists without changing declarations or specificity. |
| `14-assignment-selectors-and-feedback.css` | Servant selector wrapper, assignment cell and feedback controls | Confirm whether each descendant is exclusive to the matrix or shared elsewhere before moving. |
| `15-schedule-typography.css` | Matrix column widths, typography, cell spacing and nested assignment controls | Retain the final typography override order and avoid moving non-matrix selectors from grouped rules. |

Already extracted to component-owned stylesheets: `.bulk-group-selection-actions` (`ScheduleManagementGroupActions.css`), `.bulk-matrix-status` and `.bulk-matrix-pending` including dark variants (`ScheduleManagementMatrixStatus.css`). The matrix extraction should therefore focus on the remaining table layout, sticky columns, responsive refinements, dark-theme selectors and child controls. The CSS ownership scan and JSX inspection are evidence for the component boundary; they do not authorize moving whole mixed selector groups. The next change should use selector-level splits, guarded source anchors in every affected module, byte-for-byte Git blob reconstruction, and the full five-workflow validation.


### Component-owned CSS extraction 06 — ScheduleManagementPanels matrix header — 26 November 2026

Moved the Bulk Assignment Matrix toolbar, heading-copy and tablet responsive rules from transitional modules 06 and 08, plus the dark-theme heading-copy rule from module 11, into `ScheduleManagementMatrix.css`, imported by `ScheduleManagementPanels.tsx`. The JSX boundary was verified in the `BulkAssignmentCenter` matrix toolbar. The extraction deliberately leaves the matrix table body, sticky columns, servant selector controls, and other dark-theme table rules in the transitional modules for a later cohesive move. The Deno reader reinserts the three source slices at guarded anchors; the browser fixture loads the component stylesheet after the matrix status stylesheet. Ownership regression tests cover the import and all moved variants.

No selector declarations, responsive breakpoints, values, or business behavior were changed. Full five-workflow validation and exact Git blob reconstruction are required.


### Matrix header responsive ownership correction — 26 November 2026

The first ownership test found an additional `max-width:700px` `.bulk-matrix-toolbar` alignment rule nested inside the broader transitional bulk-assignment media query. The rule is now moved into `ScheduleManagementMatrix.css` with the other matrix toolbar/header variants. The Deno reader reinserts it immediately after the existing mobile bulk-copy button rule inside the original media block, preserving exact source reconstruction. The test now checks that this 700px rule is present in the component stylesheet and absent from module 06; no acceptance assertion was relaxed.


### Reconstruction correction — matrix mobile media wrapper — 26 November 2026

The first byte-for-byte reconstruction run after moving the 700px matrix toolbar rule found that the helper reinserted the component stylesheet's complete `@media(max-width:700px)` wrapper inside the original module's existing 700px media block. The component stylesheet correctly keeps a standalone media wrapper; the reconstruction helper now validates and strips that wrapper before inserting only the inner selector rule at the original position. The original Git blob hash assertion remains unchanged.


### Final validation — Bulk Assignment Matrix header extraction — 26 November 2026

Validated implementation head: `1b43bdfb50b28221de152b11aec3ad9c635e607c`.

- [Phase 1 full validation — 45770975094](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975094): passed; frontend, full Deno suite and rollback-only Staging SQL all green. The byte-for-byte legacy CSS Git blob reconstruction and component matrix header ownership tests passed.
- [Modularity visual guardrails — 45770975155](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975155): passed; 64 layout checks, 16 screenshots, zero failures, 22 CSS files loaded. Evidence artifact: [15093878651](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975155/artifacts/15093878651).
- [Staging QA — 45770975157](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975157): passed.
- [Monthly Smart Scheduler — 45770975110](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975110): passed; isolated AI Worker deployment skipped.
- [Production branch validation — 45770975119](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975119): passed.

The first ownership test found the 700px matrix-toolbar alignment rule still embedded in the transitional media block; it was moved into the component stylesheet. The subsequent byte-for-byte test caught a nested media wrapper in the reconstruction helper; the helper now reinserts only the inner rule into the original media block. The unchanged original Git blob hash assertion passed on the validated head. No test was weakened. No Vercel Preview or Production deployment occurred. M2.1 remains in progress.


### Documentation revalidation — matrix toolbar/header — 26 November 2026

The roadmap and this plan now record the successful matrix responsive reconstruction correction. The code head `1b43bdfb50b28221de152b11aec3ad9c635e607c` passed all five required workflows, with byte-for-byte Git blob reconstruction, 64 browser layout checks, 16 screenshots, 22 CSS files loaded, and zero browser failures. The documentation-only follow-up `632674683b1d61971be569258568eadae870a3e3` also passed all five workflows (Phase 1 run `45771299314`, Staging QA `45771299326`, Monthly Smart Scheduler `45771299255`, Production branch validation `45771300629`, Modularity visual guardrails `45771299294`). No application CSS or business logic changed in the documentation commit. M2.1 remains open; next work is the remaining matrix body/sticky-column ownership extraction.

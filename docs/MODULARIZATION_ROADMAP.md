# GMS Sound Scheduling System — Modularity Roadmap and Milestone Log

**Document owner:** GMS Sound Scheduling System engineering process  
**Established:** 26 November 2026 (Asia/Jakarta)  
**Target integration branch:** `develop`  
**Current integration commit:** `a4e8c241afd08a1a052f8c2dff657bd23a289302`  
**Status:** M1 complete; M2.1 automated cascade/ownership and responsive visual matrix validated; authenticated live-app acceptance remains deferred pending an approved non-Production test identity/environment.

> This is the single source of truth for the application modularity improvement process. Every implementation milestone must be planned, updated, evidenced, and closed in this document. Do not rely on chat history as the project status record.

## 1. Purpose and outcome

Improve modularity across the whole application, including TypeScript/React composition, feature boundaries, state management, service/domain logic, CSS ownership, theme tokens, responsive styling, and architecture regression tests.

The target is a maintainable **modular monolith**:

- Each feature owns its UI, state orchestration, services, and styles.
- Cross-feature behavior is coordinated through application composition and stable shared contracts, not imports of another feature's internal implementation.
- Shared components and tokens are genuinely reusable and centrally governed.
- Components and stylesheets have clear, limited responsibilities.
- CSS changes remain isolated, predictable, responsive, and consistent in light and dark themes.
- Scheduling and authorization business rules remain unchanged unless a separate, explicit product decision approves a change.
- The architecture is protected by automated checks so that modularity does not regress.

This is an incremental refactoring programme, not a rewrite. Each milestone is delivered in small pull requests against `develop`.

## 2. Operating rules

These rules apply to every milestone.

1. **Read this roadmap before starting work.** Check the latest status, baseline, open milestone, dependencies, and current branch SHA.
2. **Use focused feature branches from current `develop`.** Submit a PR targeting `develop`; keep each PR scoped to one milestone or a clearly bounded sub-milestone.
3. **Do not make unrelated changes.** Avoid mixing UI redesign, business-rule changes, database changes, dependency upgrades, and modularization in one PR.
4. **Preserve behavior.** Component extraction or CSS restructuring must not change business rules, permissions, RPC signatures, publishing rules, or the approved UI interaction.
5. **Production stays protected.** This roadmap does not authorize Production database changes, migrations, secrets, Edge Functions, cron changes, Vercel configuration changes, or Production deployment.
6. **No automatic wholesale branch merge.** `main` and `develop` are historically divergent by selective reconciliation and squash merges. Reconcile actual files and required changes; never use ahead/behind counts as a reason for wholesale merging.
7. **Test the affected layer.** TypeScript/build and relevant Deno tests are required. CSS/UI refactors also require responsive and light/dark visual verification on the supported test/preview path.
8. **Update this document with evidence.** When a milestone starts, record the PR and date. When a PR merges, record the merge commit, checks, and completed acceptance criteria. Do not mark a milestone complete merely because a branch or PR exists.
9. **One source of truth.** Update the status table, detailed milestone checklist, and change log together. If scope or acceptance criteria change, document why.
10. **Stop if a refactor exposes behavior uncertainty.** Preserve the existing code path and raise the question separately instead of silently changing behavior.

### Status definitions

| Status | Meaning |
|---|---|
| Not started | No implementation work has begun |
| In progress | Work has started and a branch/PR or active task is recorded |
| Partially complete | Some acceptance criteria are met; remaining work is explicit |
| Blocked | A named dependency or decision prevents progress |
| Complete | All acceptance criteria pass, required PR is merged to `develop`, and evidence is recorded |

A milestone may only be marked **Complete** after merge into `develop` and verification of all applicable acceptance criteria.

## 3. Baseline inventory — 26 November 2026

### 3.1 Repository and architecture

Reviewed branch: `develop`  
Reviewed commit: `b75061ca604e11241e156d2b1e3d1c742d5f8b93`

The `src` tree contains 118 files:

| File type | Count |
|---|---:|
| TypeScript | 65 |
| React TSX | 30 |
| CSS | 23 |
| **Total** | **118** |

Current feature areas include app composition, auth, schedule, availability, servants, requests, coverage, notifications, statistics, audit, shared components, and shared contracts.

**Existing strengths confirmed:**
- Feature folders separate major product capabilities.
- Feature components, hooks, and service files are already separated in several domains.
- `tests/architecture/featureDependencyGraph_test.ts` checks that features do not import other feature implementations and that app/feature/shared imports are acyclic.
- `src/app/state/dashboardState.ts` provides a typed reducer for coordinated dashboard hydration and targeted updates.
- Dashboard loading and stale-request protections have dedicated service/controller modules.
- Feature-owned stylesheets already exist for major application areas.
- `src/style.css` is a small global entry point and delegates to tokens, base, shared primitives, and dark-theme styles.

### 3.2 CSS baseline

There are 23 CSS files under `src`, totaling **388,215 bytes (379.1 KiB)** at the baseline commit.

| Stylesheet | Bytes | Approx. lines |
|---|---:|---:|
| `ScheduleWorkspace.css` | 146,797 | 3,408 |
| `AvailabilityWorkspace.css` | 68,095 | 1,768 |
| `ServantInformationPanel.css` | 46,617 | 1,424 |
| `MonthlySmartScheduler.css` | 36,871 | 888 |
| `RequestsInbox.css` | 29,058 | 680 |

The five largest stylesheets account for approximately 84% of all CSS bytes.

Specific source-level observations:
- `ScheduleWorkspace.css`: 768 `!important` occurrences, 107 media-query blocks, 957 hard-coded color occurrences, and repeated selectors (including `.daily-service-card-heading>div>b` nine times and `.template-picker-head` eight times).
- `AvailabilityWorkspace.css`: 311 `!important` occurrences and 43 media-query blocks.
- `ServantInformationPanel.css`: 84 `!important` occurrences.
- Other large feature stylesheets also contain repeated selectors, hard-coded colors, and feature-level dark-mode overrides.
- Component stylesheet imports are ordinary CSS imports. Colocation provides organizational ownership but does not guarantee selector isolation; selectors remain global unless scoped or modularized.

The above are static source metrics, not a claim that every repeated selector is a defect. Some later rules intentionally represent responsive, state, or theme overrides. Refactoring must inspect the cascade and browser result before removing rules.

### 3.3 Component and orchestration baseline

| File | Approx. size / lines | Observation |
|---|---:|---|
| `src/App.tsx` | 39.4 KB / 742 lines | Session, dashboard, navigation, refresh, theme, PWA, notifications, overlays, and feature composition remain concentrated in the root |
| `ServantInformationPanel.tsx` | 52.1 KB / 871 lines | Directory, profile summary, account linking, qualifications, soft limits, merge/delete, and dialogs |
| `MonthlySmartScheduler.tsx` | 46.5 KB / 953 lines | Large planning and preview UI with significant local state |
| `AvailabilityWorkspace.tsx` | 42.6 KB | 43 state hooks in the component |
| `ScheduleManagementPanels.tsx` | 41.2 KB / 326 lines | Several scheduling management UI responsibilities in one module |
| `monthlyAssignmentOptimizer.ts` | 44.8 KB / 1,209 lines | Large pure scheduling optimization module with separable stages |

These are refactoring candidates, not automatic defects. File size alone is not a sufficient reason to split a module; responsibility, cohesion, state ownership, testing needs, and change frequency must guide extraction.

### 3.4 Existing architecture test baseline

- `tests/architecture/featureDependencyGraph_test.ts`: 2 architecture tests for feature dependency boundaries and import cycles.
- `tests/styles/styleOwnership_test.ts`: 50 CSS/style ownership and regression tests at the baseline.
- Additional feature-level architecture tests exist for schedule, availability, requests, auth, notifications, servants, statistics, and audit.

The existing tests are a strong starting point. The planned work is to strengthen maintainability and add browser/computed-style validation where source-text assertions are insufficient.

### 3.5 Baseline limitations

This baseline is a source and architecture review of the `develop` commit recorded above. It did not:
- Change any code or CSS.
- Run a new browser visual regression suite.
- Measure runtime rendering performance or bundle-size changes.
- Reconcile the `main` and `develop` histories.
- Apply database migrations or change Production/Staging configuration.

Re-run relevant measurements from the latest `develop` before each implementation milestone; do not assume these baseline metrics are still current.

## 4. Milestone overview

| ID | Milestone | Priority | Initial status | Primary output |
|---|---|---|---|---|
| M0 | Baseline architecture and modularity review | Foundation | **Complete** | This inventory and measured baseline |
| M1 | Strengthen modularity and visual regression guardrails | High | **Complete** | Automated dependency, CSS, and visual validation |
| M2 | CSS architecture modularization | Highest implementation priority | **In progress** | Smaller, owned, scoped feature styles; consistent tokens and cascade |
| M3 | Feature component and state decomposition | High | Not started | Smaller cohesive components and feature hooks |
| M4 | Application composition and root orchestration | High | Not started | Thin `App.tsx`, clear session/navigation/dashboard controllers |
| M5 | Scheduling domain and Smart Scheduler modularization | High | Not started | Separable optimizer stages and clearer scheduling UI composition |
| M6 | Architecture hardening and close-out | Foundation | Not started | Final gates, updated baseline, and completed programme record |

M0 is the only milestone completed at initial publication. Existing architecture tests and CSS modules are recognized baseline assets; they do not mean the future milestones are already complete.

## 5. Milestone definitions and acceptance criteria

### M0 — Baseline architecture and modularity review

**Status: Complete**  
**Completed:** 26 November 2026  
**Baseline:** `b75061ca604e11241e156d2b1e3d1c742d5f8b93`

- [x] Inspect repository tree and current feature boundaries.
- [x] Review feature dependency and import-cycle guardrails.
- [x] Review root app composition and dashboard state/loading.
- [x] Inventory major feature components and services.
- [x] Inventory CSS file count, total footprint, largest stylesheets, repeated selectors, media queries, hard-coded colors, and `!important` usage.
- [x] Review current style ownership tests and note their limits.
- [x] Record the baseline and prioritized refactoring sequence in this roadmap.

**Evidence:** Repository source and architecture tests at the baseline SHA; source measurements in Section 3. No implementation change was made in M0.

### M1 — Strengthen modularity and visual regression guardrails

**Status: Complete**  
**Merged:** 27 November 2026  
**PR:** [#158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158)  
**Squash merge commit:** `aeab105046f23aa9df2fceaffe5fce1349205f5c`

Purpose: establish adequate automated checks before changing high-risk CSS and shared components.

**M1.1 implementation note — 26 November 2026**

This first implementation slice strengthens static architecture and CSS regression checks without changing application runtime code or visual styling. The import scanner now covers static/type imports, side-effect imports, re-exports, literal dynamic imports, and TypeScript path mappings. The CSS guard scans every stylesheet under `src`, checks structural delimiter/string/comment integrity and disallows cross-feature CSS imports, and emits advisory counts for repeated selector groups, `!important`, and hard-coded hex color values. Existing Vite build CI continues to parse the actual CSS grammar.

**M1.2 implementation note — 26 November 2026**

The 50 existing CSS ownership tests are now separated into six topical suites under `tests/styles/styleOwnership/`, with shared helpers and the original `styleOwnership_test.ts` retained as the compatibility entry point. The split preserves all 50 test cases and existing assertions.

A Playwright browser smoke fixture now loads the real repository stylesheets for Schedule, Availability, Servant Information, Requests/Inbox, the global foundation, and the application shell. Representative feature DOM structures are rendered in both themes at eight widths (320, 360, 375, 390, 430, 768, 1024, and 1440 pixels). The matrix checks horizontal overflow, content bounds, and desktop/mobile navigation visibility (64 layout checks). It also captures screenshots at 390×844 and 1440×900 in both themes as 16 CI review artifacts retained for seven days. The fixture is local and deterministic: it does not authenticate, call Supabase, use staging/Production data, or deploy a Preview.

**Remaining limitation:** these are stylesheet/representative-DOM browser checks, not authenticated end-to-end tests of the live React workspaces; screenshots are review artifacts rather than committed pixel-diff baselines. A live authenticated visual suite or pixel baseline comparison should be considered only when a dedicated non-Production test identity and approved test environment are available. All M1 implementation work items and acceptance checks were satisfied on the PR head and are now integrated into `develop`. The five required workflows passed on head `b2a0a76a4d838c0a317ec0dd39fc621341931dfd`; the browser matrix reported 64 checks with zero failures, and 16 screenshot artifacts were reviewed. The PR was squash-merged on 26 November 2026 as `aeab105046f23aa9df2fceaffe5fce1349205f5c`. Authenticated live-app and pixel-diff baselines remain deferred until a dedicated non-Production test identity and approved environment are available.

Work items:
- [x] Extend the feature dependency graph guard to recognize side-effect/static imports, type imports, re-exports, literal dynamic imports, and configured TypeScript `paths` aliases.
- [x] Enforce the dependency direction in CI: feature internals stay within their feature and may use shared contracts; shared modules may not depend on app or feature implementations; app composition may depend on features.
- [x] Split the 50 existing CSS ownership tests into six topical suites (global/theme, app shell, auth/profile, Schedule, Availability, and feature ownership), with shared helpers and the original test path retained as an aggregator.
- [x] Add a CI CSS structure guard for comments, strings, braces, parentheses, brackets, and cross-feature CSS imports. Emit an advisory diagnostic count for repeated selector groups, `!important`, and hard-coded hex color values. Vite's production build remains the CSS grammar parser; legacy diagnostic counts are not blocking thresholds until visual baselines and exceptions are established.
- [x] Establish a repeatable Playwright browser fixture using the real source stylesheets and representative markup for Schedule, Availability, Servant Information, and Requests/Inbox across light/dark themes and eight viewport widths (64 layout checks).
- [x] Capture 16 mobile/desktop light/dark screenshot artifacts from the isolated local fixture in CI; the fixture has no Supabase/API connection and does not use Production or Staging data.
- [x] Document the fixture's scope and limitations in this roadmap; run it through the dedicated `modularity-visual-guardrails.yml` pull-request workflow. Screenshots are review evidence (seven-day retention), not pixel-diff baselines.

Acceptance criteria:
- [x] Architecture tests detect forbidden cross-feature imports and cycles, including the newly covered import forms and aliases.
- [x] CSS is parsed by the Vite production build and its structure/feature ownership is checked by dedicated CI tests. Legacy selector/color/`!important` diagnostics remain advisory pending visual baselines.
- [x] CSS ownership tests are split into six understandable suites with the existing 50 cases preserved.
- [x] Critical feature styles have repeatable browser layout/visual smoke checks across mobile, tablet, and desktop in both themes, using local representative DOM fixtures.
- [x] CI is green on the milestone PR head: browser visual guardrails, Staging QA, Monthly Smart Scheduler, Production branch validation, and full Phase 1 validation all passed.

### M2 — CSS architecture modularization

**Status: In progress**  
**Implementation priority:** First major refactoring milestone after M1 guardrails.

**M2.1 — Schedule Workspace: Partially complete (40 merged extractions; obsolete-style cleanup is also merged; final ownership/cascade audit and acceptance work remain)**  
**Merged:** 27 November 2026  
**PR:** [#161 — Extract Schedule Workspace control styles](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/161)  
**Squash merge:** `93f06912a06b7f1e46c262f027fd35a858c84c7a`  
The `.filters` and `.collapsible-panel` rules were moved to `src/features/schedule/components/ScheduleWorkspace-Controls.css`. `ScheduleWorkspace.tsx` imports this stylesheet before `ScheduleWorkspace.css`; declarations were moved without changing values. Schedule ownership tests now treat both stylesheets as one feature-owned style surface. All applicable PR checks passed: frontend, frontend build, build, Deno, Deno tests, SQL staging, SQL regression source, and browser visual smoke. The isolated staging AI Worker deployment job was skipped by workflow conditions; no deployment was performed.

PR #163 is the second completed, bounded extraction in M2.1. The foundational `.daily-service-cards`, `.daily-service-card`, heading, role-grid, and role-cell rules—including their foundational dark-theme rules—now live in `ScheduleWorkspace-DailyServiceCards.css`. PR #166 is the third completed extraction: the `.bulk-servant-select-wrap` and `.bulk-servant-select-display` foundation plus existing dark-theme option/display rules now live in `ScheduleWorkspace-BulkAssignmentSelect.css`. PR #168 is the fourth completed extraction: foundational VSS, regular, AOG card variants, `.service-category-label`, and foundational dark-theme category rules now live in `ScheduleWorkspace-DailyServiceCardCategories.css`. PR #170 is the fifth completed extraction: the foundational Bulk Assignment Center presentation block, including its mobile foundation, now lives in `ScheduleWorkspace-BulkAssignmentCenter.css`; dark-theme, tablet/responsive refinements, matrix sizing, church-group rules, and later overrides remain in `ScheduleWorkspace.css` to preserve cascade order. PR #170 was squash-merged as `b82aa5183ec5dda725d5e1deb58d6963891eb71b` after all required checks passed; the isolated Staging AI Worker job was skipped and no deployment occurred. PR #180 then extracted the later mobile Daily Overview header into `ScheduleWorkspace-DailyOverviewHeader.css`, loaded after the workspace stylesheet; PR #184 extracted the mobile role-grid structure into `ScheduleWorkspace-DailyOverviewRoleGrid.css`, also loaded after the workspace stylesheet. Both merged after all applicable checks passed.  PR #188 is the eleventh completed bounded extraction: Daily Overview assignee-cell foundations, missing-assignment presentation, and app-shell church/service tint refinements now live in `ScheduleWorkspace-DailyOverviewCellPresentation.css`, imported before `ScheduleWorkspace.css` to preserve the original override-before-base order. Later root dark-theme and mobile refinements remain in the main stylesheet. The Schedule style-surface tests verify ownership, import order, retained later overrides, and CSS balance. All required checks passed; the isolated Staging AI Worker job was skipped and no deployment occurred. Squash merge: `daf383f6f9725a73ce851ee1186afb02fa78f94e`. PR #172 is the sixth completed bounded slice: the desktop recurring-generation guidance layout (`.generate-note`, `.generate-note-title`, and paragraph grid at the 701px breakpoint) now lives unchanged in `ScheduleWorkspace-GenerationGuidance.css`, imported immediately before `ScheduleWorkspace.css` to preserve its original cascade position. Schedule style ownership aggregation and dedicated assertions were updated. All applicable checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke); the isolated Staging AI Worker job was skipped and no deployment occurred. Squash merge: `ada6c36f2b936483fbe8933628067cb4d583d1b0`. PR #174 is the seventh completed bounded slice: the desktop template picker toolbar rules now live unchanged in `ScheduleWorkspace-TemplatePicker.css`, imported immediately after `ScheduleWorkspace-GenerationGuidance.css` and before `ScheduleWorkspace.css` to preserve their original cascade position. Responsive/mobile and dark-theme refinements remain in the main stylesheet. Schedule style-surface aggregation and dedicated ownership assertions were updated. All applicable checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke); the isolated Staging AI Worker job was skipped and no deployment occurred. Squash merge: `9509740d22f4ef2c505fdc79882ec74e101a876f`. PR #177 is the eighth completed bounded slice: the Bulk Assignment Center apply footer base layout and 700px mobile stacking rules now live unchanged in `ScheduleWorkspace-BulkApplyFooter.css`, imported immediately before `ScheduleWorkspace.css`. The later dark-theme footer refinement remains in the main stylesheet after the foundation. Schedule style-surface aggregation and dedicated ownership assertions were updated. All applicable checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke); the isolated Staging AI Worker job was skipped and no deployment occurred. Squash merge: `c036c6dcfc9df62313b88b05db6ee1a86aafe9aa`. Later special-service category refinements and church-identity accent rules remain in `ScheduleWorkspace.css` at their original cascade positions; responsive/later overrides remain for separately mapped passes. M2.1 remains partially complete.

Principles:
- Split by component/visual responsibility, not by arbitrary line count.
- New or refactored components should own their style modules.
- Introduce CSS Modules or an explicit feature-scoping convention for new work and migrate existing selectors incrementally.
- Keep global CSS limited to reset, design tokens, truly shared primitives, and genuinely global theme behavior.
- Prefer semantic tokens for surfaces, text, borders, accents, status colors, spacing, typography, radii, shadows, control sizes, and z-index layers.
- Consolidate overrides only after the effective desktop/mobile/light/dark result has been checked.
- Avoid introducing a CSS framework or build dependency unless a demonstrated need justifies it.

Work sequence:
- [ ] **M2.1 Schedule Workspace:** split layout, filters, daily overview, schedule/calendar cards, bulk assignment, recurring templates, servant schedule, dialogs, responsive rules, and theme rules according to component ownership.
  - [x] Extract filter controls (`.filters`) and generic disclosure panel (`.collapsible-panel`) into `ScheduleWorkspace-Controls.css`; preserve import order and update ownership tests (PR #161).
  - [x] Extract the foundational daily service card and role-cell rules plus foundational dark-theme rules into `ScheduleWorkspace-DailyServiceCards.css`; update imports and style-ownership coverage (PR #163).
  - [ ] Map and extract remaining daily service card responsive refinements and later visual overrides from `ScheduleWorkspace.css` without changing the existing cascade or visual behavior.
  - [x] Extract Assignment Overview foundational presentation into `ScheduleManagementPanels-AssignmentOverview.css`; retain later responsive and dark-theme refinements in `ScheduleWorkspace.css` and preserve import precedence (PR #262).
  - [x] Extract Daily Service role typography and mobile spacing into `ScheduleWorkspace-DailyServiceRoleTypography.css`, preserving the 760px/520px/600px cascade (PR #264).
  - [ ] Map and extract bulk assignment matrix/table refinements and warning placement only after documenting their cascade dependencies.
  - [ ] Continue with recurring template/generation controls, personal schedule, and dialog styles as separately verified slices.
  - [x] Extract the recurring-template creation form foundation and 800px/520px responsive grid into `ScheduleWorkspace-NewTemplateForm.css` (PR #247).
  - [x] Extract the recurring-generation footer foundation and 700px mobile stacking into `ScheduleWorkspace-RecurringGenerationFooter.css` (PR #250); retain later spacing and dark-theme refinements in the main stylesheet.
  - [x] Extract Bulk Assignment native cell-selector dark-theme styling into `ScheduleWorkspace-BulkAssignmentCellTheme.css` (PR #260); retain base sizing and responsive selector rules in the main stylesheet.
  - [x] Extract the two existing Bulk Assignment church-group header responsive blocks into `ScheduleWorkspace-BulkAssignmentGroupResponsive.css` (PR #261); preserve both blocks and their source order without consolidating their cascade.
  - [x] Extract the recurring template selection list, per-location groups, and per-template removal controls into `ScheduleWorkspace-TemplatePickerOptions.css` (PR #244).
- [ ] **M2.2 Availability:** separate entry forms, overview/list, recurring restrictions, serving preferences, deadline, responsive, and theme styles.
- [ ] **M2.3 Servant Information:** separate overview/statistics, directory/records, qualification editor, account linking, merge/delete dialogs, responsive, and theme styles.
- [ ] **M2.4 Monthly Smart Scheduler:** separate planner controls, preview/calendar, workload summaries, special-service composer, AI explanation, responsive, and theme styles.
- [ ] **M2.5 Requests and Inbox:** separate admin request center, grouped swaps, servant Inbox, notifications, responsive, and theme styles.
- [ ] **M2.6 Remaining app/auth/shared styles:** verify the remaining small stylesheets and move any incorrectly owned rules to the proper component/feature.
- [ ] Replace legacy aliases and hard-coded visual values with semantic tokens where safe.
- [ ] Remove superseded duplicate rules and unnecessary `!important` declarations.
- [ ] Keep intentional theme and responsive overrides explicit and close to the owned component.

Acceptance criteria:
- [ ] Each major component/feature has one clear stylesheet ownership boundary.
- [ ] No accidental cross-feature generic selector collisions remain in migrated areas.
- [ ] Global styles contain only documented global/shared responsibilities.
- [ ] Duplicate selector declarations are reviewed; intentional cascade layers are documented.
- [ ] `!important` usage is materially reduced from the baseline in migrated files, with remaining exceptions justified.
- [ ] Hard-coded theme colors in migrated components are replaced by appropriate semantic tokens, except documented data-driven/brand exceptions.
- [ ] CSS ownership and parser/lint tests pass.
- [ ] Mobile layout and both themes are visually verified on affected screens.
- [ ] No functional or visual regressions are introduced without an explicitly approved design change.

### M3 — Feature component and state decomposition

**Status: Not started**

Work sequence:
- [ ] **M3.1 Servant Information:** separate directory, summary/metrics, servant record, qualification editor, account linking, merge workflow, and delete workflow. Move related state to focused hooks/components.
- [ ] **M3.2 Availability Workspace:** separate entry/bulk-entry, overview, recurring rules, serving preferences, removal approvals, and deadline workflows. Avoid one workspace component owning every form state.
- [ ] **M3.3 Monthly Smart Scheduler presentation:** separate controls, calendar/preview, workload review, special-service composition, and AI explanation UI while retaining the existing generator/optimizer contract.
- [ ] **M3.4 Schedule management presentation:** separate cohesive management panels and dialogs where it improves independent testing and change ownership.
- [ ] Move feature-owned asynchronous reads into feature hooks/services when doing so clarifies loading, cancellation, error, and refresh behavior.
- [ ] Replace avoidable `any` types with explicit domain/DTO contracts in touched code. Do not broaden scope into a whole-repository typing rewrite.
- [ ] Keep local UI state local; keep shared state only where it genuinely needs cross-component coordination.

Acceptance criteria:
- [ ] Components represent cohesive visual or workflow responsibilities.
- [ ] Hooks own workflow state/lifecycle where multiple UI components need it.
- [ ] Data access and business rules remain in services/domain modules rather than being duplicated in JSX.
- [ ] Component props and shared contracts are typed and reasonably narrow.
- [ ] Existing authorization, data-refresh, error, and empty-state behavior is preserved.
- [ ] Targeted unit/architecture tests and frontend build pass.

### M4 — Application composition and root orchestration

**Status: Not started**

Work sequence:
- [ ] Extract session/authentication gating and lifecycle coordination from `App.tsx`.
- [ ] Extract application navigation and tab selection policy.
- [ ] Extract theme persistence and document theme-color handling.
- [ ] Extract dashboard orchestration/refresh coordination without duplicating the reducer or loaders.
- [ ] Isolate notification and PWA lifecycle integration where this reduces root coupling.
- [ ] Keep `App.tsx` focused on composing app-level providers, shell, routes/workspaces, and shared overlays.

Acceptance criteria:
- [ ] The root component no longer owns unrelated feature workflow implementation.
- [ ] Session changes reliably clear prior-user data and invalidate stale requests.
- [ ] Lazy loading, preloading, PWA install, offline messaging, and theme persistence continue to work.
- [ ] Feature boundaries remain acyclic.
- [ ] Tests cover session lifecycle, navigation, dashboard hydration/refresh, and error states.
- [ ] Frontend build and affected regressions pass.

### M5 — Scheduling domain and Smart Scheduler modularization

**Status: Not started**

Work sequence:
- [ ] Review the optimizer's current function boundaries and dependency graph before moving code.
- [ ] Separate optimizer stages into focused pure modules where justified: input normalization, candidate preparation, eligibility, hard constraints, workload scoring, assignment selection, and final validation.
- [ ] Keep workload and eligibility calculations shared rather than reimplementing them in UI components.
- [ ] Separate monthly plan orchestration from the presentation layer.
- [ ] Keep AI explanation/recommendation code optional and separate from deterministic schedule generation.
- [ ] Preserve stable contracts between the UI, optimizer, schedule persistence, and database RPC layer.

Non-negotiable scheduling behavior:
- Existing assignments remain preserved/locked; generation fills vacant roles.
- Missing availability data means eligible; failed/unreliable reads mean stop generation.
- Balance workload according to practical availability and recent workload.
- Do not assign a servant on consecutive calendar days.
- Do not allow more than four consecutive services for one servant in a day.
- Retain church/location qualifications, same-day/location conflict checks, and existing assignment eligibility rules.
- Keep normal manual scheduling separate from monthly Smart Scheduler generation.
- Keep the approved grouped-swap UX whole-bundle accept/decline and the supported array-based API unchanged.

Acceptance criteria:
- [ ] Scheduling rules have one authoritative implementation for each domain concern.
- [ ] Pure optimizer modules have focused unit tests and deterministic outputs for fixed inputs.
- [ ] Existing hard constraints and approved decisions have regression tests.
- [ ] AI unavailability cannot block deterministic scheduling.
- [ ] Schedule preview and persistence contracts remain compatible.
- [ ] No database migration or RPC change is bundled into a structural refactor unless separately approved.

### M6 — Architecture hardening and close-out

**Status: Not started**

Work items:
- [ ] Re-run the full feature dependency graph and cycle checks.
- [ ] Re-run CSS ownership, parser/lint, token, and duplicate-selector checks.
- [ ] Run all applicable Deno tests, frontend type-check/build, and workflow validations.
- [ ] Perform browser QA for primary roles and critical screens in mobile/desktop, light/dark modes.
- [ ] Compare source-size/component-size/CSS metrics against M0 baseline.
- [ ] Record which large files remain and why further splitting would not improve cohesion.
- [ ] Update the implementation handbook if a durable architecture rule has changed.
- [ ] Replace the baseline measurements in a new dated status section; retain the M0 numbers for historical comparison.

Acceptance criteria:
- [ ] All relevant CI checks are green.
- [ ] No new forbidden dependency edges or cycles.
- [ ] CSS ownership and visual regressions are checked.
- [ ] The final codebase has documented module boundaries and no known high-severity modularity blocker left untriaged.
- [ ] The roadmap lists completed PRs, merge commits, validation results, and deferred follow-up.

## 6. Pull request execution protocol

Each milestone can use more than one PR. Every PR must include:

- Roadmap milestone ID (for example, `M2.1`) in the title or description.
- Exact base/head branch and commit.
- Files/modules affected and why those boundaries are correct.
- Behavior-preservation statement.
- Relevant tests and actual results.
- UI screenshots or visual evidence for CSS/layout changes.
- Known limitations and follow-up work.

When work starts:
- Change the relevant milestone status to **In progress**.
- Record branch, PR number/URL, owner if known, and date.
- Do not mark checkboxes complete until merged code and tests confirm the item.

When a PR merges:
- Record the merge commit SHA and date.
- Record passing workflow names/run IDs where available.
- Mark only the acceptance items actually satisfied.
- Set a milestone to **Partially complete** when some criteria remain.
- Set it to **Complete** only when all criteria are met.

If a milestone is blocked:
- Mark **Blocked**.
- Record the specific blocker, required decision/dependency, and the next unblocking action.
- Do not quietly skip the milestone; re-sequence only with an explanation in the change log.

## 7. Progress tracker

This section is the quick status view. Detailed tasks and criteria remain in Section 5.

| ID | Milestone | Status | PR / merge evidence | Last updated |
|---|---|---|---|---|
| M0 | Baseline architecture and modularity review | **Complete** | Static review at `b75061ca604e11241e156d2b1e3d1c742d5f8b93` | 26 Nov 2026 |
| M1 | Dependency, CSS, and visual regression guardrails | **Complete** | [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158) — squash merge `aeab105046f23aa9df2fceaffe5fce1349205f5c` | 26 Nov 2026 |
| M2 | CSS architecture modularization | **In progress** | [M2.1 PR #161](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/161), [PR #163](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/163), [PR #166](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/166), [PR #168](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/168), [PR #170](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/170), [PR #172](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/172), [PR #174](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/174), [PR #177](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/177), [PR #180](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/180), [PR #184](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/184), [PR #188](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/188), [PR #190](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/190), and [PR #192](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/192), [PR #194](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/194), [PR #196](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/196), [PR #198](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/198), [PR #202](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/202), [PR #206](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/206), [PR #212](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/212), [PR #215](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/215), and [PR #222](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/222), and [PR #224](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/224), [PR #237](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/237), [PR #239](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/239), [PR #242](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/242), [PR #244](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/244), [PR #247](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/247), and [PR #250](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/250), [PR #252](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/252), and [PR #261](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/261), [PR #262](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/262), [PR #264](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/264), [PR #265](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/265), [PR #266](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/266), [PR #267](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/267), [PR #268](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/268), [PR #269](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/269), [PR #270](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/270), and [PR #271](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/271), [PR #272](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/272), [PR #273](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/273), and [PR #274](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/274) — controls, daily-card foundations, bulk selector, service categories, Bulk Assignment Center, generation guidance, template toolbar, bulk apply footer, Daily Overview header/role grid/cell presentation, matrix sizing/responsive/theme refinements, Swap dialog, personal schedule summary, role-cell typography, personal upcoming-assignment refinements, recurring-template form controls, Assignment Overview foundation, workspace tabs, Bulk Assignment row actions, and church-wide bulk actions; PRs #272–#274 are subsequent reconciliation/cleanup, not extractions | 27 Nov 2026 |
| M3 | Feature component and state decomposition | Not started | — | 26 Nov 2026 |
| M4 | Application composition and root orchestration | Not started | — | 26 Nov 2026 |
| M5 | Scheduling domain and Smart Scheduler modularization | Not started | — | 26 Nov 2026 |
| M6 | Architecture hardening and close-out | Not started | — | 26 Nov 2026 |

### Current next action

**M1 is complete.** M2.1 remains **in progress** with **40 merged CSS extractions**. The current `develop` integration baseline is `f79734de9427b15eeb9f389d982a08c73837c839`. PRs #272, #273, and #274 are now merged:
- PR #272 reconciles the roadmap after PRs #270–#271 (documentation only).
- PR #273 removes superseded dark-theme calendar-switch and church-action hover declarations.
- PR #274 removes the obsolete Daily Overview grid/table selector family and updates the ownership regression coverage.

These are cleanup/documentation changes, not additional extractions; the M2.1 extraction count remains 40.

**Pre-PR #275 source audit snapshot (27 Nov 2026):** At `develop` HEAD `f79734de9427b15eeb9f389d982a08c73837c839`, `ScheduleWorkspace.css` measured 55,874 characters / 1,216 lines, with 267 `!important` occurrences and 39 media-query blocks. The Schedule component imported 44 feature-owned stylesheets and the ownership test aggregation read all 44. These are source/inventory metrics, not evidence of final computed appearance.

**Current source audit snapshot after PR #277 (27 Nov 2026):** At `develop` HEAD `2e6f896f975c857131d0cf7064c45b5c5b87945a`, `ScheduleWorkspace.css` measures 55,330 characters / 1,207 lines, with 261 `!important` occurrences and 39 media-query blocks. The Schedule component imports 44 feature-owned stylesheets and the ownership test aggregation reads all 44. These source counts record cleanup deltas; they do not establish final computed appearance.

**Selector ownership and cascade audit:** Daily Overview's current card-based markup and Schedule role/workload surfaces are retained; the retired table/grid family is removed. Bulk Assignment now has dedicated owners for matrix sizing, sticky Actions positioning, responsive overflow, theme/cell presentation, church-group responsive behavior, and row actions. Church-wide bulk actions and workspace tabs also have dedicated owners. Remaining repeated selectors must still be assessed against active JSX, specificity, import order, media context, and final property coverage; repetition alone is not a defect.

**Completed cleanup slice:** PR #275 is merged into `develop` as `88ff81e6bb78b112194056f5df49a7ee227ca11c`. It removed two superseded `:root[data-theme="dark"] .schedule-error` declarations and one superseded `.bulk-selected-count` declaration while retaining each selector's final canonical values. A regression test guards the one-rule invariant and final palettes. All five PR workflows passed on head `0553b4c65c3055ab5ed010ef257aa2c2d7faf17f` before merge. This was cleanup, not an additional CSS extraction; the M2.1 extraction count remains 40.

**Next M2.1 audit sequence:** (1) complete the remaining selector-to-markup and cascade inventory; (2) review shared panel/theme rules against consuming JSX and import order; (3) run the full M2.1 ownership, responsive, light/dark, and build acceptance suite; (4) complete authenticated live-app/pixel-diff acceptance only when a dedicated non-Production test identity and approved environment are available. Keep M2.1 open until applicable acceptance evidence is complete. No Production deployment, Production DB changes, migrations, AI Worker deployment, or Vercel configuration changes are authorized by this work.

## 8. Change log

| Date (Asia/Jakarta) | Update | Evidence |
|---|---|---|
| 27 Nov 2026 | Merged documentation-only M2.1 PR #272 to reconcile the roadmap after PRs #270–#271 and record the current extraction/audit baseline. | [PR #272](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/272); merge commit `fe02e352f6fec5d249df9b275b3bdf5deed715e4` |
| 27 Nov 2026 | Squash-merged M2.1 PR #273 after all five recorded workflows passed. Removed superseded dark-theme calendar-switch and church-action hover declarations; no new extraction. | [PR #273](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/273); merge commit `af328d08debd87d73bf89b4ec4c6ea3f473349c3` |
| 27 Nov 2026 | Squash-merged M2.1 PR #274 after all five recorded workflows passed. Removed obsolete Daily Overview grid/table CSS and updated card-based ownership regression coverage; no new extraction. | [PR #274](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/274); merge commit `f79734de9427b15eeb9f389d982a08c73837c839` |
| 27 Nov 2026 | Squash-merged M2.1 PR #262 as `cd74378b6c2541e7607edd6e14e049a44aade5f8`. The thirty-sixth extraction moves Assignment Overview foundation styles into `ScheduleManagementPanels-AssignmentOverview.css`; mobile and later dark-theme refinements remain in `ScheduleWorkspace.css`. Import order and ownership tests preserve the existing cascade. All five required workflows passed on PR head `f088a1126ab50797079c797ea552331fc5d41db3`. No runtime behavior, database, migrations, or Production deployment changes. | [PR #262](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/262); merge commit `cd74378b6c2541e7607edd6e14e049a44aade5f8` |
| 26 Nov 2026 | Merged documentation-only PR #251 to reconcile the roadmap after PR #250 and record the thirty-second extraction baseline. No application code or deployment changes. | [PR #251](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/251); merge commit `a0dac5ad9d40384b6c0eb202fad234f1e14d054d` |
| 26 Nov 2026 | Squash-merged M2.1 PR #252 after all required workflows passed on final head `cb92259b3a8e7372cf40419fe4f23c7164a48674`: full Phase 1 validation, Staging QA, Production branch validation, Monthly Smart Scheduler, and Modularity visual guardrails/browser smoke. The thirty-third bounded extraction moves recurring-template input/select styling, focus states, validation layout, dark-theme control treatments, and mobile helper/button refinements into `ScheduleWorkspace-NewTemplateFormControls.css`, loaded after `ScheduleWorkspace.css` to preserve cascade precedence. The isolated Staging AI Worker job was skipped; no deployment occurred. No scheduling behavior, database, migrations, or Production deployment changes. | [PR #252](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/252); merge commit `75b99bac2d98adfdb5bcf72ed636098722a89b77` |
| 26 Nov 2026 | Squash-merged M2.1 PR #250 after all required validation workflows passed on head `3c29ccb4f7770a1ed5e68172dd031632d7349785`: Phase 1 full Deno/frontend/SQL Staging, Staging QA, Production branch validation, Monthly Smart Scheduler, and Modularity visual guardrails/browser smoke. The thirty-second bounded extraction moves the foundational `.generate-footer` flex layout, labels, controls, and 700px mobile stacking into `ScheduleWorkspace-RecurringGenerationFooter.css`; later spacing and dark-theme control refinements remain in `ScheduleWorkspace.css`. The isolated Staging AI Worker deployment job was skipped; no deployment occurred. No scheduling behavior, database, migrations, or Production deployment changes. | [PR #250](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/250); merge commit `425c0734728dec0cd976b5ed6991a646f5ed1ed4` |
| 26 Nov 2026 | Squash-merged M2.1 PR #239 after all required validation passed on final head `67bc489ae8921d5a9dae9fdeca5a13274e5f7d3f`: full Deno, SQL Staging, SQL regression source, frontend/build, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-eighth bounded extraction moves Monthly Schedule church-date header surfaces, date typography, service-count text, and existing 600px responsive refinements into `ScheduleWorkspace-MonthlyChurchDateHeader.css`. The monthly group container and shared daily calendar header remain in the main Schedule cascade. No schedule data or assignment behavior changed. | [PR #239](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/239); merge commit `cb7d2fd098e96573e1be146bea9b38c38a692524` |
| 26 Nov 2026 | Squash-merged M2.1 PR #242 after all required checks passed on final head `5b916fe15d1010eb3f769c5d6e8f9172dcf100e3`: full Phase 1 Deno/SQL Staging/frontend validation, stylesheet ownership and decomposition, frontend/build, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-ninth bounded extraction moves template-picker heading, clear/add action, dark-theme, and responsive refinements into `ScheduleWorkspace-TemplatePickerResponsive.css`, preserving original cascade order and the 520px/760px behavior. No scheduling behavior or data changed. | [PR #242](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/242); merge commit `fa2c2f3d83f917c9195cdc291c041ffff64ae268` |
| 26 Nov 2026 | Merged documentation-only PR #191, recording PR #190 and updating the roadmap integration baseline and sticky Actions-column next action. No application code or deployment changes. | [PR #191](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/191); merge commit `a957aa949a523044a3ba60db1aea406536207ab6` |
| 26 Nov 2026 | Squash-merged M2.1 PR #192 after all focused checks and the full Phase 1 validation workflow passed. The isolated Staging AI Worker job was skipped; no deployment occurred. Sticky positioning/z-index now lives in `ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css`; light/dark surface styling remains in the main cascade. | [PR #192](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/192); merge commit `d0d253e5d9a09e4e831b4c3bc963b4d0d825f6f8` |
| 26 Nov 2026 | Squash-merged M2.1 PR #190 after all required checks passed on the corrected head (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). Two existing ownership/architecture assertions were updated to read matrix sizing from its new stylesheet. The isolated Staging AI Worker job was skipped; no deployment occurred. | [PR #190](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/190); merge commit `c0215b9394e5ce5af933c74bc8011e9a50f3b129` |
| 26 Nov 2026 | Merged documentation-only PR #189, recording PR #188 and updating the roadmap integration baseline and Bulk Assignment matrix next action. No application code or deployment changes. | [PR #189](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/189); merge commit `4243835394f07d344c24b14fd49868ca30958515` |
| 26 Nov 2026 | Squash-merged M2.1 PR #188 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. Daily Overview assignee-cell foundations, missing-assignment presentation, and app-shell church/service tint refinements now live in `ScheduleWorkspace-DailyOverviewCellPresentation.css`, imported before the main workspace stylesheet. Later root dark-theme and mobile refinements remain in `ScheduleWorkspace.css`. | [PR #188](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/188); merge commit `daf383f6f9725a73ce851ee1186afb02fa78f94e` |
| 26 Nov 2026 | Merged documentation-only PR #186, recording PR #184 and updating the roadmap integration baseline and Daily Overview role-cell next action. No application code or deployment changes. | [PR #186](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/186); merge commit `f636fc3ed0222bfd5a92bd2c969adcafc82c16b0` |
| 26 Nov 2026 | Closed unmerged Daily Overview responsive extraction branches after concurrent Daily Overview work advanced `develop`: PR #181 and corrected rerun PR #183 were superseded by PR #180/#182, and PR #185 was superseded by PR #184. No code from those stale branches was merged. The initial PR #181 ownership run had 55 passing tests and one false-positive negative assertion; the assertion was narrowed before the branch became stale. The remaining assignee-cell presentation and tint rules were reapplied against the latest integration head in PR #188. | [PR #181](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/181), [PR #183](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/183), [PR #185](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/185), [PR #188](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/188) |
| 26 Nov 2026 | Squash-merged M2.1 PR #177 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The Bulk Assignment Center apply footer foundation and mobile stacking now live in `ScheduleWorkspace-BulkApplyFooter.css`; its later dark-theme refinement remains in the main stylesheet. | [PR #177](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/177); merge commit `c036c6dcfc9df62313b88b05db6ee1a86aafe9aa` |
| 26 Nov 2026 | Merged documentation-only PR #175, recording PR #174 and updating the roadmap integration baseline. No application code or deployment changes. | [PR #175](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/175); merge commit `884f4fe6529e45ee29cc0c94389aa242632af05a` |
| 26 Nov 2026 | Squash-merged M2.1 PR #174 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The desktop template picker toolbar now lives in `ScheduleWorkspace-TemplatePicker.css`, imported in its original cascade position before the main workspace stylesheet. Responsive/mobile and dark-theme refinements remain in `ScheduleWorkspace.css`. | [PR #174](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/174); merge commit `9509740d22f4ef2c505fdc79882ec74e101a876f` |
| 26 Nov 2026 | Merged documentation-only PR #173, recording PR #172 and updating the roadmap integration baseline. No application code or deployment changes. | [PR #173](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/173); merge commit `4dc6467a7a0630a09825faabd82f7660d925c151` |
| 26 Nov 2026 | Created roadmap; completed static baseline review; measured CSS/source structure; established M0–M6 milestones. No application code changed. | Baseline `develop` commit `b75061ca604e11241e156d2b1e3d1c742d5f8b93` |
| 26 Nov 2026 | Started M1.1 on `feature/m1-architecture-css-guardrails`: expanded import graph coverage, added CSS structure/ownership guardrails and advisory CSS diagnostics, and wired both into the existing regression workflow. | Based on `develop` `8f1654f9cbd6391c2cff61bff2dc07f2b72fb143`; [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158) |
| 26 Nov 2026 | Split all 50 CSS ownership tests into six thematic suites. Added a local Playwright visual fixture for four feature areas, eight viewport widths, two themes, 64 layout checks, and 16 screenshot artifacts. All screenshots reviewed; no layout-check failures. | [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158); artifact [gms-modularity-visual-evidence](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45746529164/artifacts/15083048321) |
| 26 Nov 2026 | Verified all five M1 workflows on head `b2a0a76a4d838c0a317ec0dd39fc621341931dfd`: Modularity visual guardrails (64 layout checks, 16 screenshots), Staging QA, Monthly Smart Scheduler, Production branch validation, and full Phase 1 validation all passed. | Workflow runs `45746955531`, `45746955519`, `45746955520`, `45746955535`, `45746955543` |
| 26 Nov 2026 | Squash-merged PR #158 into `develop`; M1 completed. Began M2.1 Schedule Workspace CSS decomposition. No Production deployment, database migration, or runtime business-rule change is authorized by this milestone. | Merge commit `aeab105046f23aa9df2fceaffe5fce1349205f5c` |
| 26 Nov 2026 | Opened M2.1 PR #161 to extract Schedule filter/disclosure controls into a dedicated stylesheet, preserving cascade order and updating style ownership tests. CI and browser checks are pending. | [PR #161](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/161), head `289ead5b51a07f1a6589acdea86d8c33dcd0c62e` |
| 26 Nov 2026 | Merged PR #160 to correct the milestone overview (M1 Complete, M2 In progress), then merged PR #161. The Schedule filter/disclosure CSS extraction passed all applicable CI and browser checks; the remaining M2.1 work stays open. | `880d48e45bc9002303af12f8ee81ccb05034f5ce`; `93f06912a06b7f1e46c262f027fd35a858c84c7a` |
| 26 Nov 2026 | Merged PR #162 to reconcile the roadmap overview and change log; M1 is now correctly shown as Complete and M2 as In progress. | `9019e8874fcc05b5ab1aee5381a9f1647849e11a` |
| 26 Nov 2026 | Opened PR #163 for the next M2.1 slice: foundational daily service card/role styles and dark-theme foundations moved into a dedicated stylesheet; responsive refinements remain for later verification. CI/browser checks pending. | [PR #163](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/163), head `a0a49ce563be69c1efdd79e1d19d66196f9cc669` |


---

| 26 Nov 2026 | Opened M2.1 PR #212 to extract the existing 760px mobile Daily Overview assignee-cell label/value typography into `ScheduleWorkspace-DailyOverviewRoleCellTypography.css`. Exact font sizes, line heights, nowrap/wrapping declarations, and cascade order are preserved; cell surfaces, borders, and theme colors remain in the main stylesheet. Schedule style aggregation and focused ownership/import-order/breakpoint/CSS-balance assertions were added. CI pending. | [PR #212](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/212); branch `feature/m2-1-daily-role-cell-typography-css-v4` |
| 26 Nov 2026 | Squash-merged M2.1 PR #212 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The 760px mobile Daily Overview assignee label/value typography now lives in `ScheduleWorkspace-DailyOverviewRoleCellTypography.css`; cell surfaces and theme colors remain in the main stylesheet. | [PR #212](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/212); merge commit `87af92db0003c1487f91606b2f0181b6450de365` |
| 26 Nov 2026 | Closed PR #213 without merging because PR #215 was created against the latest `develop` base and includes the same personal upcoming-assignment extraction with the shared church-wide bulk-action rules kept in the main stylesheet. No code from PR #213 was merged separately. | [PR #213](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/213) (closed, not merged) |
| 26 Nov 2026 | Closed PR #214 without merging because reopening it did not trigger the required GitHub Actions validation. The same implementation branch was resubmitted as fresh PR #216, then superseded by PR #215's cleaner extraction and ownership assertions. No code from PR #214 was merged. | [PR #214](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/214) (closed, not merged) |

| 26 Nov 2026 | Closed historical PR #159 without merging. Its 16-module source-order decomposition was based on an obsolete `aeab105` baseline and is superseded by the active bounded, cascade-mapped M2.1 extraction process. The 64-commit branch was not merged; any useful remaining component extraction must be reapplied as a focused PR against current `develop`. | [PR #159](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/159) (closed, not merged) |

## 9. Related project rules and references

- [Implementation and Release Rules](./IMPLEMENTATION_AND_RELEASE_RULES.md) — authoritative Production, Git, migration, CI, product behavior, and deployment guardrails.
- [Production–Staging Parity Reference](./release/PRODUCTION_STAGING_PARITY_REFERENCE_2026-11-26.md) — dated live environment baseline and drift-only release procedure.
- [Feature dependency graph test](../tests/architecture/featureDependencyGraph_test.ts) — feature dependency and acyclic import guardrails.
- [CSS style ownership test](../tests/styles/styleOwnership_test.ts) — current CSS ownership and source-level regression assertions.

**Rule:** Future modularity work must refer to this roadmap and update its milestone status/evidence as part of the same PR that changes implementation. This document must remain current as milestones progress.

| 26 Nov 2026 | Squash-merged M2.1 PR #163 after all required checks passed (frontend, frontend build, build, Deno, Deno tests, SQL staging, SQL regression source, and browser visual smoke). The isolated staging AI Worker job was skipped by workflow conditions; no deployment occurred. Foundational daily service card/role styles and foundational dark-theme rules are now in `ScheduleWorkspace-DailyServiceCards.css`; responsive and later visual refinements remain in the main stylesheet for a separate pass. | [PR #163](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/163); merge commit `2c440df9bd8d814039e7849d4de1049a216338fe` |


| 26 Nov 2026 | Squash-merged M2.1 PR #166 after all required checks passed (frontend, frontend build, build, Deno, Deno tests, SQL staging, SQL regression source, and browser visual smoke). The isolated staging AI Worker job was skipped by workflow conditions; no deployment occurred. The bulk servant selector wrapper/display foundation and existing dark-theme rules are now in `ScheduleWorkspace-BulkAssignmentSelect.css`; bulk matrix/table refinements and responsive/later overrides remain for separate cascade-mapped work. | [PR #166](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/166); merge commit `487d826f112b71fc47b96777325efb75e6989495` |

| 26 Nov 2026 | Squash-merged M2.1 PR #168 after all required checks passed (frontend, frontend build, build, Deno, Deno tests, SQL staging, SQL regression source, and browser visual smoke). The isolated staging AI Worker job was skipped by workflow conditions; no deployment occurred. Foundational VSS/regular/AOG category variants, `.service-category-label`, and foundational dark-theme category rules are now in `ScheduleWorkspace-DailyServiceCardCategories.css`. Later special-service refinements and church-identity accents remain in the main stylesheet at their original cascade positions. | [PR #168](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/168); merge commit `ee0b7ece5f11b9b91b3f9eca7426ec8e9c818670` |

| 26 Nov 2026 | Squash-merged M2.1 PR #170 after all required checks passed (Deno, frontend, frontend build, build, Deno tests, SQL staging, SQL regression source, and browser visual smoke). The isolated staging AI Worker job was skipped by workflow conditions; no deployment occurred. The foundational Bulk Assignment Center presentation block, including mobile foundation, now lives in `ScheduleWorkspace-BulkAssignmentCenter.css`; dark-theme, tablet/responsive, matrix sizing, church-group, and later overrides remain in the main stylesheet to preserve cascade order. | [PR #170](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/170); merge commit `b82aa5183ec5dda725d5e1deb58d6963891eb71b` |

| 26 Nov 2026 | Merged documentation-only PR #171, recording PR #170 and updating the roadmap integration baseline. No application code or deployment changes. | [PR #171](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/171); merge commit `16ca7f2a9245c96cd4200e712c9b8eca8657a64b` |
| 26 Nov 2026 | Opened M2.1 PR #172 to move the desktop recurring-generation guidance layout into `ScheduleWorkspace-GenerationGuidance.css`. The new stylesheet is imported immediately before `ScheduleWorkspace.css` to preserve the original top-of-file cascade position; the mobile stacked layout and later dark-theme refinements remain unchanged. Schedule style-surface aggregation and a dedicated ownership/balance test were added. CI pending. | [PR #172](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/172); branch `feature/m2-1-generation-guidance-css` |

| 26 Nov 2026 | Squash-merged M2.1 PR #172 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The desktop recurring-generation guidance layout is now in `ScheduleWorkspace-GenerationGuidance.css`, loaded immediately before the main workspace stylesheet to preserve cascade order. | [PR #172](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/172); merge commit `ada6c36f2b936483fbe8933628067cb4d583d1b0` |

| 26 Nov 2026 | Opened M2.1 PR #174 to move the desktop template picker toolbar into `ScheduleWorkspace-TemplatePicker.css`. The stylesheet is loaded after `ScheduleWorkspace-GenerationGuidance.css` and before the main workspace stylesheet to preserve original cascade order; later responsive and dark-theme refinements remain in place. Schedule style-surface aggregation and focused ownership/balance assertions were added. CI pending. | [PR #174](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/174); branch `feature/m2-1-template-picker-toolbar-css` |

| 26 Nov 2026 | Opened M2.1 PR #177 to move the Bulk Assignment Center apply footer base layout and mobile stacking rules into `ScheduleWorkspace-BulkApplyFooter.css`. The new stylesheet is imported immediately before `ScheduleWorkspace.css`; the dark-theme text-color refinement remains in the main stylesheet after the foundation. Schedule style-surface aggregation and focused ownership/balance assertions were added. CI pending. | [PR #177](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/177); branch `feature/m2-1-bulk-apply-footer-css` |

| 26 Nov 2026 | Opened PR #178 for the Daily Overview mobile header extraction. Its CI passed, but PR #177/#179 advanced `develop` and introduced merge conflicts before merge. Closed #178 without merging and reapplied the same bounded patch on the latest integration head to avoid a wholesale or conflict-resolution merge. | [PR #178](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/178) (closed, not merged) |
| 26 Nov 2026 | Squash-merged M2.1 PR #180 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The mobile Daily Overview header layout now lives in `ScheduleWorkspace-DailyOverviewHeader.css`, loaded after `ScheduleWorkspace.css` to preserve its original cascade position. | [PR #180](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/180); merge commit `8ecc2b48598efde1b8db4dc77ee24c5d40e2afd1` |

| 26 Nov 2026 | Merged documentation-only PR #182, recording PR #180, the updated integration baseline, and the Daily Overview role-grid cascade mapping priority. No runtime or deployment changes. | [PR #182](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/182); merge commit `7073139816246db367c6e58ce6db881f86c42f94` |
| 26 Nov 2026 | Squash-merged M2.1 PR #184 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The mobile Daily Overview role-grid structure (`display: contents`, one-column service-row shell, identity placement, and two-/three-role inner grids) now lives in `ScheduleWorkspace-DailyOverviewRoleGrid.css`, loaded after the main workspace stylesheet. Assignee-cell presentation and all missing/optional/dark-theme/tint rules remain in `ScheduleWorkspace.css`. | [PR #184](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/184); merge commit `6717a5ea59d098b867ab4f5229c27f7d7848b321` |

| 26 Nov 2026 | Opened M2.1 PR #188 to move Daily Overview assignee-cell foundations, missing-assignment presentation, and app-shell church/service tint refinements into `ScheduleWorkspace-DailyOverviewCellPresentation.css`. The stylesheet is loaded before the main workspace CSS to preserve the original override-before-base order; later root dark-theme and mobile refinements remain in `ScheduleWorkspace.css`. Schedule style-surface aggregation and focused ownership, import-order, cascade-retention, and balance assertions were added. CI pending. | [PR #188](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/188); branch `feature/m2-1-daily-overview-cell-presentation-v2` |

| 26 Nov 2026 | Opened M2.1 PR #190 to move Bulk Assignment matrix minimum width, fixed table layout, column proportions, and inner assignment-cell sizing into `ScheduleWorkspace-BulkAssignmentMatrixSizing.css`. The stylesheet loads after the main workspace and Daily Overview post-workspace styles. More-specific church-group width, sticky Actions-column positioning/backgrounds, responsive toolbar/overflow, and dark-theme matrix colors remain in the main stylesheet. Schedule style-surface aggregation and focused ownership/import-order/cascade assertions were added. The first ownership run reported 58 passing tests and one outdated assertion that still expected the 1010px minimum width in `ScheduleWorkspace.css`; that assertion now checks the dedicated matrix-sizing stylesheet instead. The subsequent full Deno run exposed a second architecture test that read the fixed column-width declarations directly from the main stylesheet; it now reads the dedicated matrix-sizing stylesheet. The latest commit requires a fresh full CI run before merge. | [PR #190](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/190); branch `feature/m2-1-bulk-matrix-column-sizing-css` |

| 26 Nov 2026 | Opened M2.1 PR #192 to move Bulk Assignment row-action and final Actions-column sticky positioning/z-index rules into `ScheduleWorkspace-BulkAssignmentMatrixStickyActions.css`. The new stylesheet is loaded before `ScheduleWorkspace.css`; light/dark cell surfaces and shadows remain in the main stylesheet to preserve theme precedence. Schedule style-surface aggregation and focused ownership/import-order/cascade assertions were added. All focused checks and full Phase 1 validation passed; isolated Staging AI Worker job skipped; no deployment. Squash merge `d0d253e5d9a09e4e831b4c3bc963b4d0d825f6f8`. | [PR #192](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/192); branch `feature/m2-1-bulk-matrix-sticky-actions-css` |

| 26 Nov 2026 | Squash-merged M2.1 PR #194 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The grouped Bulk Assignment matrix mobile overflow rule now lives in `ScheduleWorkspace-BulkAssignmentMatrixResponsive.css`; the 850px church-group minimum width and table sizing remain unchanged. | [PR #194](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/194); merge commit `dba9b8278bb85bbac66d234e8a3dfbcff1f235b9` |
| 26 Nov 2026 | Opened M2.1 PR #196 to move the ordered dark-theme Bulk Assignment matrix heading overrides into `ScheduleWorkspace-BulkAssignmentMatrixTheme.css`, loaded after the main workspace and matrix sizing styles. Light-theme surfaces and dark sticky-cell backgrounds remain in the main cascade; the sticky Actions column remains separate. Review confirmed the matrix header itself is not sticky, so no new sticky behavior is introduced. CI pending. | [PR #196](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/196); branch `feature/m2-1-bulk-matrix-dark-theme-css` |
| 26 Nov 2026 | Squash-merged M2.1 PR #196 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. Ordered dark-theme Bulk Assignment matrix heading overrides now live in `ScheduleWorkspace-BulkAssignmentMatrixTheme.css`; light-theme surfaces and dark sticky-cell backgrounds remain in the main cascade. The sticky Actions column remains pinned; no sticky-header behavior was added. | [PR #196](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/196); merge commit `19c2b6ff22566978f66c8b161039e8322997e63a` |
| 26 Nov 2026 | Opened M2.1 PR #198 to move the swap dialog header layout and mobile alignment rules into `ScheduleWorkspace-SwapDialogHeader.css`, preserving the existing structure and responsive breakpoint. Other swap-dialog form, validation, exchange-preview, and theme rules remain in the main stylesheet for separate mapping. CI pending. | [PR #198](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/198); branch `feature/m2-1-swap-dialog-header-css` |
| 26 Nov 2026 | Squash-merged M2.1 PR #198 after all required checks passed (Deno, frontend, frontend build, build, SQL staging, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. Swap dialog header layout, content flex sizing, close-button dimensions, and the existing 760px alignment rule now live in `ScheduleWorkspace-SwapDialogHeader.css`; broader dialog form and theme styles remain in the main cascade. | [PR #198](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/198); merge commit `01daf7af648138c8e36740ebeefc3fbefa1c9ead` |

| 26 Nov 2026 | Opened M2.1 PR #202 to extract the final contiguous Direct Swap dialog responsive/presentation block into `ScheduleWorkspace-SwapDialog.css`. The stylesheet loads after the existing swap dialog header stylesheet. Schedule style aggregation and focused ownership, responsive breakpoint, dark-theme, import-order, and CSS-balance assertions were added. Initial Deno validation found the existing swap modal responsive test still read only the main stylesheet; that test was updated to read the combined main and extracted dialog styles. Updated CI pending. | [PR #202](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/202); replacement branch `feature/m2-1-swap-dialog-polish-css-v2` |

| 26 Nov 2026 | Closed PR #201 without merging because PR #202 superseded its isolated Swap flow-field extraction and included the same rules in the broader Direct Swap dialog stylesheet. PR #201's Deno failure was caused by a stale assertion that searched only `ScheduleWorkspace.css`; PR #202 updated the responsive test to read the combined stylesheet surface and passed the full Deno suite. No code from PR #201 was merged separately. | [PR #201](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/201) (closed, not merged) |
| 26 Nov 2026 | Squash-merged M2.1 PR #202 after all required checks passed on the corrected head. The initial Deno run exposed an outdated responsive test that read only the main Schedule stylesheet; the test was updated to read the combined main and extracted dialog styles, and the full validation rerun passed. The grouped Direct Swap dialog's responsive destination fields, exchange preview, validation message, and dark-theme presentation now live in `ScheduleWorkspace-SwapDialog.css`; no dialog behavior or assignment rules changed. The isolated Staging AI Worker job was skipped; no deployment occurred. | [PR #202](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/202); merge commit `53d03d6ba5b795fe2d9871449cd5fbee9499b332` |

| 26 Nov 2026 | Opened M2.1 PR #206 to extract the contiguous servant-facing personal schedule summary foundation into `ScheduleWorkspace-PersonalScheduleSummary.css`. The stylesheet is imported immediately before `ScheduleWorkspace.css` to preserve the original foundation-before-override cascade. Schedule style aggregation and focused ownership, responsive breakpoint, dark-theme retention, component-structure, import-order, and CSS-balance assertions were added. No personal schedule behavior or assignment logic changed. CI pending. | [PR #206](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/206); branch `feature/m2-1-personal-schedule-summary-css-v2` |

| 26 Nov 2026 | Squash-merged M2.1 PR #206 after all required checks and the full Phase 1 validation passed. The servant-facing personal schedule summary foundation now lives in `ScheduleWorkspace-PersonalScheduleSummary.css`, imported before the main workspace stylesheet; later dark-theme and responsive refinements remain in the main cascade. No personal schedule behavior or assignment logic changed. The isolated Staging AI Worker job was skipped; no deployment occurred. | [PR #206](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/206); merge commit `b02348c300a4b1a8c6705acfdd63469ddbd221df` |

| 26 Nov 2026 | Merged documentation-only PR #208, recording PR #206. Reconciled the roadmap integration baseline to the latest `develop` commit and clarified the next personal upcoming-assignment review: its foundational rules are interleaved with church-wide bulk actions and later category/theme overrides, so the next extraction will be scoped only after cascade mapping. No application code or deployment changes. | [PR #208](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/208); merge commit `9cbdbcb38ea8160d02010f746e69c64394605031` |

| 26 Nov 2026 | Closed duplicate PR #216 without merging. It added the new stylesheet/import and ownership tests but did not remove the original personal upcoming-assignment declarations from `ScheduleWorkspace.css`; PR #215 is the selected implementation because it extracts those rules while retaining the shared church-wide bulk-action declarations. | [PR #216](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/216) (closed, not merged) |
| 26 Nov 2026 | Opened M2.1 PR #215 to extract the personal upcoming-assignment panel/list foundation into `ScheduleWorkspace-PersonalUpcomingAssignments.css`. Shared church-wide bulk-action rules remain in the main stylesheet; later category, dark-theme, and mobile typography refinements remain in their original cascade positions. Schedule style aggregation and focused ownership, responsive breakpoint, dark-theme retention, component structure, import-order, and CSS-balance assertions were added. No assignment behavior changed. CI pending. | [PR #215](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/215); branch `feature/m2-1-personal-upcoming-assignments-css-v2` |
| 26 Nov 2026 | Squash-merged M2.1 PR #215 after all applicable checks passed (Deno, frontend, frontend build, build, SQL regression source, and browser visual smoke). The isolated Staging AI Worker job was skipped; no deployment occurred. The personal upcoming-assignment foundation now lives in `ScheduleWorkspace-PersonalUpcomingAssignments.css`; shared church-wide bulk-action rules and later category/theme refinements remain in the main cascade. | [PR #215](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/215); merge commit `41dabc350bb0a85c34d698d3d9def55a93b3b565` |
| 26 Nov 2026 | Merged documentation-only PR #217, recording the PR #215 implementation merge, twenty completed M2.1 CSS extractions, and the next personal upcoming-assignment category/theme review. This follow-up reconciles the roadmap baseline to the documentation merge commit. | [PR #217](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/217); merge commit `d2cf032a907c405ec4534954d5e8c1e44cd25f17` |


| 26 Nov 2026 | Opened M2.1 PR #222 as the refreshed current-base replacement for superseded PR #221. The personal upcoming-assignment church-identity rails, service-category surfaces, category-specific accents, and dark-theme category refinements were isolated in `ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css`; generic panel dark-theme and later typography/mobile refinements remain in the main cascade. Schedule style aggregation and focused ownership, retained-theme/typography, import-order, and CSS-balance assertions were added. | [PR #222](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/222); branch `feature/m2-1-upcoming-assignment-accents-css-v2` |
| 26 Nov 2026 | Squash-merged M2.1 PR #222 after all required checks passed on final head `77863a3480b2c6607de4df686b0b29cc2fab718a`: full Deno, SQL Staging, SQL regression source, frontend/build, Monthly Smart Scheduler, Staging QA, Production branch validation, modularity visual guardrails, and browser visual smoke. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-first bounded extraction moves personal upcoming-assignment church identity rails, category surfaces/accent borders, and dark-theme category treatments into `ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css`; generic panel dark-theme and typography/mobile refinements remain in `ScheduleWorkspace.css`. | [PR #222](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/222); merge commit `ffe1eb1597a2f41a8068cbf20ff8dd9bb9f9fb0c` |
| 26 Nov 2026 | Merged documentation-only PR #223, recording the PR #222 merge, twenty-one completed M2.1 CSS extractions, and the next personal upcoming-assignment typography/responsive slice. No application code or deployment changes. | [PR #223](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/223); merge commit `393f3bdf44beff248c3b841f6ad69af40a9bc153` |
| 26 Nov 2026 | Opened M2.1 PR #224 to extract personal upcoming-assignment desktop typography and the existing 520px/600px responsive refinements into `ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css`. The new stylesheet loads after the personal upcoming accent stylesheet; generic dark-theme surfaces and unrelated Schedule responsive rules remain in `ScheduleWorkspace.css`. Schedule style aggregation, ownership assertions, import-order checks, and CSS-balance coverage were extended. | [PR #224](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/224); branch `feature/m2-1-personal-upcoming-typography-css-v2` |
| 26 Nov 2026 | Squash-merged M2.1 PR #224 after all required checks passed on final head `9bf687628cd111573a8e688c8f436b4510e20226`: full Deno, SQL Staging, SQL regression source, frontend/build, Monthly Smart Scheduler, Staging QA, Production branch validation, modularity visual guardrails, and browser visual smoke. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-second bounded extraction moves personal upcoming-assignment desktop typography and 520px/600px responsive refinements into `ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css`; generic dark-theme surfaces and unrelated Schedule rules remain in the main stylesheet. | [PR #224](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/224); merge commit `318f32575fa499fd6aa61f2dbeb7233c2b11109a` |

| 26 Nov 2026 | Merged documentation-only PR #225, recording PR #224 and reconciling the roadmap baseline. No application code or deployment changes. | [PR #225](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/225); merge commit `12012e03588c2d124cc2d7d6143f8d418cf3910c` |
| 26 Nov 2026 | Squash-merged M2.1 PR #227 after all required checks passed on final head `f7c922fed21b9c1821090a77dffb3daac87b78b7`: full Deno, SQL Staging, frontend, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-third bounded extraction moves personal upcoming-assignment dark-theme panel/card surfaces and text overrides into `ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css`, preserving the original override order and loading before category accents. Shared `My Next` and `My Days` theme rules remain in the main cascade. | [PR #227](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/227); merge commit `9b0dcc04190c4a1a911eb2f335272f39a3877dac` |
| 26 Nov 2026 | Opened M2.1 PR #233 to extract My Days summary-card layout refinements, dark-theme text contrast, and existing 600px mobile spacing/typography into `ScheduleWorkspace-PersonalMyDaysCardResponsive.css`. Shared light/dark card surfaces and the base summary shell remain in their existing owners. Schedule style aggregation, ownership/import-order checks, and mobile architecture assertions were extended. CI pending. | [PR #233](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/233); branch `feature/m2-1-personal-my-days-responsive-css-v2` |
| 26 Nov 2026 | Merged documentation-only PR #223, recording PR #222 completion and the twenty-first M2.1 extraction. | [PR #223](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/223); merge commit `393f3bdf44beff248c3b841f6ad69af40a9bc153` |
| 26 Nov 2026 | Merged documentation-only PR #225, recording PR #224 completion and the twenty-second M2.1 extraction. | [PR #225](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/225); merge commit `12012e03588c2d124cc2d7d6143f8d418cf3910c` |
| 26 Nov 2026 | Merged documentation-only PR #228, recording PR #227 completion and the twenty-third M2.1 extraction. | [PR #228](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/228); merge commit `4455fa2f05b085f570917dd1cc5a13cec3bb7cc0` |
| 26 Nov 2026 | Merged documentation-only PR #231, recording PR #230 completion and the twenty-fourth M2.1 extraction. | [PR #231](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/231); merge commit `00e1461f15aecdee8bbe3a0af641f0b59039f775` |
| 26 Nov 2026 | Merged documentation-only PR #232 to reconcile the completed M2.1 extraction count at twenty-four and remove a duplicated next-action reminder. | [PR #232](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/232); merge commit `d34beb0a0d39657d6dd089ddceccf479f350cf38` |
| 26 Nov 2026 | PRs #226 and #229 were closed without merging after PR #230 independently completed the same `My Next` service-card extraction. No duplicate stylesheet or competing cascade was merged; the implementation is represented by PR #230. | [PR #226](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/226), [PR #229](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/229), [PR #230](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/230) |
| 26 Nov 2026 | Opened M2.1 PR #233 to extract My Days responsive layout, dark-theme text contrast, and 600px mobile spacing/typography into `ScheduleWorkspace-PersonalMyDaysCardResponsive.css`; shared card surfaces remain in their existing owners. | [PR #233](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/233); branch `feature/m2-1-personal-my-days-responsive-css-v2` |
| 26 Nov 2026 | Opened M2.1 PR #235 to extract the outer My Next panel hierarchy, heading/date typography, detail/empty states, church-identity top rail, dark-theme text contrast, and existing 600px mobile refinements into `ScheduleWorkspace-PersonalMyNextPanel.css`. Shared card surfaces, base summary-card shell, and My Next service-row cards remain in their existing owners. Schedule style aggregation, ownership/import-order checks, and focused architecture assertions were extended. CI pending. | [PR #235](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/235); branch `feature/m2-1-personal-my-next-panel-css-v2` |
| 26 Nov 2026 | Merged documentation-only PR #234, recording PR #233 completion and the twenty-fifth M2.1 extraction. | [PR #234](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/234); merge commit `ab25ca0c7c9735050ff04aa17a0f6fd5dd13dbaa` |
| 26 Nov 2026 | Opened M2.1 PR #235 to extract the outer My Next panel hierarchy, heading/date typography, detail/empty states, church-identity top rail, dark-theme text contrast, and existing 600px mobile refinements into `ScheduleWorkspace-PersonalMyNextPanel.css`. Shared card surfaces, base summary-card shell, and service-row cards remain in their existing owners. Schedule style aggregation, ownership/import-order checks, and focused architecture assertions were extended. | [PR #235](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/235); branch `feature/m2-1-personal-my-next-panel-css-v2` |
| 26 Nov 2026 | Merged documentation-only PR #236, recording PR #235 completion and the twenty-sixth M2.1 extraction. | [PR #236](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/236); merge commit `f408f160ebf988769c2e66a4d5228b9ec2c9fdde` |
| 26 Nov 2026 | Opened M2.1 PR #237 to extract Daily Service card heading typography, subtitle hierarchy, status-label sizing, church-band decoration, and category-aware dark-theme text colors into `ScheduleWorkspace-DailyServiceCardTypography.css`. The base card layout, role chips, category surfaces, and shared card foundation remain in their existing owners. Schedule style aggregation, ownership/import-order checks, and breakpoint coverage were extended. CI pending. | [PR #237](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/237); branch `feature/m2-1-daily-service-card-heading-typography-v2` |
| 26 Nov 2026 | Merged documentation-only PR #236, recording PR #235 completion and the twenty-sixth M2.1 extraction. | [PR #236](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/236); merge commit `f408f160ebf988769c2e66a4d5228b9ec2c9fdde` |
| 26 Nov 2026 | Opened M2.1 PR #237 to extract Daily Service card heading typography, subtitle hierarchy, status-label sizing, church-band decoration, and category-aware dark-theme text colors into `ScheduleWorkspace-DailyServiceCardTypography.css`. The base card layout, role chips, category surfaces, and shared card foundation remain in their existing owners. | [PR #237](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/237); branch `feature/m2-1-daily-service-card-heading-typography-v2` |
| 26 Nov 2026 | Opened M2.1 PR #239 to extract Monthly Schedule church-date header surfaces, date typography, service-count text, and existing 600px responsive refinements into `ScheduleWorkspace-MonthlyChurchDateHeader.css`. The `.monthly-church-date` group container and shared daily calendar header remain in the main Schedule cascade. Schedule style aggregation and focused architecture/ownership tests were extended. CI pending. | [PR #239](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/239); branch `feature/m2-1-monthly-church-date-header-css-v2` |
| 26 Nov 2026 | Squash-merged M2.1 PR #237 after all required checks passed on final head `b97014defe42a56927195259788176ae42c155a7`: full Deno, SQL Staging, SQL regression source, frontend/build, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. The first Staging QA Deno run found a stale assertion for the status-label semicolon; the assertion was corrected and the final full suite passed. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-seventh bounded extraction moves Daily Service card heading typography, category-aware dark text, and responsive title/subtitle rules into `ScheduleWorkspace-DailyServiceCardTypography.css`; card layout and category surfaces remain in their existing owners. | [PR #237](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/237); merge commit `4c01d0e6b596de9088362a60595ef7f7b6e09f1b` |
| 26 Nov 2026 | Squash-merged M2.1 PR #235 after all required checks passed on final head `0f6a16db7b0debfbed0e6069586d7d03d825c908`: full Deno, SQL Staging, SQL regression source, frontend/build, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. The first Staging QA Deno run found a stale ownership assertion; the assertion was corrected and the final full suite passed. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-sixth bounded extraction moves the outer My Next panel hierarchy and church identity rail into `ScheduleWorkspace-PersonalMyNextPanel.css`; shared card surfaces and service-row cards remain in their existing owners. | [PR #235](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/235); merge commit `feb0aa7da1187fc0b272d1ae3ce80e9c442b0fa9` |
| 26 Nov 2026 | Squash-merged M2.1 PR #233 after all required checks passed on final head `c0502264145e4a5f7c3893182ed074c0f1945833`: full Deno, SQL Staging, frontend/build, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-fifth bounded extraction moves My Days layout refinements, dark-theme text contrast, and 600px responsive typography/spacing into `ScheduleWorkspace-PersonalMyDaysCardResponsive.css`; shared card surfaces remain in their existing owners. | [PR #233](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/233); merge commit `f6648880a3dbb849a499da9d7f43bbde6f27e767` |
| 26 Nov 2026 | Squash-merged M2.1 PR #230 after all required checks passed on final head `976e899609560188ee6ac70a09229ffa8ceaa735`: full Deno, SQL Staging, frontend, Production branch validation, Staging QA, Monthly Smart Scheduler, modularity visual guardrails, and browser visual smoke. Two stale architecture assertions were corrected to follow the new stylesheet ownership; the final full validation passed. The isolated Staging AI Worker job was skipped; no deployment occurred. The twenty-fourth bounded extraction moves servant-facing `My Next` day-group and service-card presentation, category accents, dark-theme service styling, and 520px/600px responsive typography into `ScheduleWorkspace-MyNextServiceCards.css`. Outer panel and `My Days` summary styling remain in the main cascade. | [PR #230](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/230); merge commit `bbf59924f15058db639dd868b8f242eb96012926` |
| 26 Nov 2026 | Opened M2.1 PR #244 for the thirtieth bounded CSS responsibility review: extract recurring-template location groups, option grid/checkboxes, template rows, and removal affordances into `ScheduleWorkspace-TemplatePickerOptions.css`. Later spacing, responsive, church-accent, and dark-theme overrides remain in their original main-cascade positions. Ownership coverage verifies JSX correspondence, moved declarations, retained overrides, and import order. Final validation passed on code head `c71c7923184762e30cceab338dafc9cb0d5d2e84`: full Phase 1 validation (Deno test suite, rollback-only SQL Staging regressions, and frontend TypeScript/Vite build), Staging QA, Production branch validation, Monthly Smart Scheduler, and Modularity visual guardrails. The follow-up roadmap-only commit does not change application code; no deployment occurred. PR #244 was squash-merged into `develop`; the thirtieth extraction is complete. No runtime, database, migration, or deployment changes. | [PR #244](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/244); branch `refactor/m2-1-template-picker-options` |
| 26 Nov 2026 | Squash-merged M2.1 PR #247 after all applicable checks passed on final head `97c61132787d28625674d3bd8fd408959b8e1d1c`: full Phase 1 validation (Deno, rollback-only SQL Staging regressions, and frontend build), Staging QA including SQL regression source, Production branch validation, Monthly Smart Scheduler, Modularity visual guardrails, and browser visual smoke. The thirty-first bounded extraction moves the recurring-template creation form's foundational grid, labels, controls, helper base layout, and 800px/520px responsive grid into `ScheduleWorkspace-NewTemplateForm.css`; focus, validation, dark-theme, and later mobile helper refinements remain in `ScheduleWorkspace.css`. No scheduling behavior, database, migrations, or deployment changes. | [PR #247](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/247); merge commit `21760afecaed5c1659ea7cc923966126ed40e12d` |
| 27 Nov 2026 | Opened M2.1 PR #261 to isolate the Bulk Assignment church-group mobile header cascade. The two existing 760px summary/header responsive blocks move unchanged into `ScheduleWorkspace-BulkAssignmentGroupResponsive.css`, loaded immediately before `ScheduleWorkspace.css` to preserve their original override precedence. Both competing blocks remain in original order; no consolidation or visual redesign is included. Schedule style aggregation, focused ownership assertions, import-order checks, and CSS-balance coverage were extended. At opening, validation was pending; the PR subsequently merged as recorded below. Production remained untouched. | [PR #261](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/261); branch `refactor/m2-1-bulk-assignment-group-responsive` |

| 27 Nov 2026 | Squash-merged M2.1 PR #261 after all required workflows passed on head `25bac612821c6a432ea65fae32c7a1977743fb40`: full Phase 1 (Deno, frontend build, rollback-only Staging SQL), Staging QA, Monthly Smart Scheduler, Production branch validation, Modularity visual guardrails, and browser visual smoke. This is the thirty-fifth completed extraction. The two 760px Bulk Assignment church-group summary/header responsive blocks were moved unchanged into `ScheduleWorkspace-BulkAssignmentGroupResponsive.css`, preserving their order and import precedence. Merge commit `813c2f923a3e3904cc9c2cfc944178d6cebd44a6`. No Production deployment, database change, or migration. | [PR #261](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/261) |

| 27 Nov 2026 | PR #262 extends the roadmap reconciliation with the proposed thirty-sixth M2.1 extraction: Assignment Overview base card, heading, stats, locations, operational summary, alerts, and workload-detail foundation moved to `ScheduleManagementPanels-AssignmentOverview.css`. The new module loads before `ScheduleWorkspace.css`; mobile and later theme refinements remain in the main stylesheet to preserve cascade precedence. PR validation pending; no Production deployment or database changes. | [PR #262](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/262) |


**Latest reconciliation — 27 Nov 2026:** PRs #265 (roadmap reconciliation), #266 (dark-theme cascade cleanup), and #267 (obsolete Daily Overview table CSS cleanup) are merged into `develop`. PR #267 removed 532 lines across six files (23 additions), including three unused Daily Overview table stylesheets and stale ownership assertions; it was cleanup, not an extraction. PR #269 is now merged as `c6c532dab5063f70d6fc510b7d9ea7d3429204bf` and adds the thirty-eighth M2.1 extraction: Schedule workspace navigation tab base, selected/focus states, hidden-panel behavior, 760px refinements, dark-theme treatments, and final desktop/mobile grid overrides moved to `ScheduleWorkspace-Tabs.css`. Its focused ownership test verifies active markup, moved declarations, import order, and CSS balance. All five reported PR workflows passed on head `bcb29b4b10c51ef5d97b4d35d8c05fd4603159e0`. The tab stylesheet is imported after `ScheduleWorkspace.css` to preserve the late cascade. No scheduling behavior, database, migration, AI Worker, or Production deployment changes occurred.

After PR #269, `ScheduleWorkspace.css` measures 66,473 characters / 1,442 lines with 291 `!important` occurrences and 43 media-query blocks (measured from merge commit `c6c532dab5063f70d6fc510b7d9ea7d3429204bf`). The tab-specific stylesheet contains approximately 1,766 characters of moved rules; declaration values were preserved. These source counts are not a claim that all remaining overrides are defects. No Production deployment, Production database change, migration, or AI Worker deployment occurred.

**Remaining selector audit focus:** church-wide bulk controls have base, picker, tablet/mobile grid, and narrow-screen refinements; Bulk Assignment row actions have an early base/min-width rule and a later alignment/wrapping override. Workspace tabs are no longer an unowned responsibility: they have a dedicated stylesheet and focused ownership/import-order/CSS-balance coverage. The next safe action is to trace the remaining selectors against active JSX and exact import/source order before choosing another cohesive extraction; do not consolidate repeated selectors by count alone.


| 27 Nov 2026 | Squash-merged M2.1 PR #269 after all five reported workflows passed on head `bcb29b4b10c51ef5d97b4d35d8c05fd4603159e0`: Phase 1 full test set, Staging QA, Modularity visual guardrails, Production branch validation, and Monthly Smart Scheduler validation. The thirty-eighth bounded extraction moves Schedule workspace navigation tab base, selected/focus states, hidden-panel behavior, 760px refinements, dark-theme treatments, and final four-column desktop / two-column mobile grid overrides into `ScheduleWorkspace-Tabs.css`; the stylesheet loads after `ScheduleWorkspace.css` to preserve cascade precedence. Merge commit `c6c532dab5063f70d6fc510b7d9ea7d3429204bf`. No Production deployment, database change, migration, or AI Worker deployment. | [PR #269](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System) |

**Latest reconciliation — 27 Nov 2026 (after PR #271):** PR #270 is merged and records the thirty-ninth bounded extraction: Bulk Assignment per-service row-action layout, button presentation, hover/danger states, and responsive refinements now live in `ScheduleWorkspace-BulkAssignmentRowActions.css`; sticky Actions-column positioning and the separate shared `.bulk-swap-action` theme treatment remain in their prior owners. PR #271 is merged as `6bff5a7cf749f608b9d117dc2e8828731c0942a2` and records the fortieth bounded extraction: church-wide publish/unpublish/delete controls, location picker, safety note, and responsive layouts now live in `ScheduleWorkspace-ChurchBulkActions.css`. Its semantic-token aggregation test was corrected to include both the main workspace stylesheet and the new church-bulk owner. All five required PR workflows passed on final PR head `f99935c31492aba6a6c3d293ce96b2bbe1fb39f1`; no post-merge workflow run was visible at the time of this reconciliation, so post-merge CI is not claimed. PR #267 remains cleanup rather than an extraction.

At current `develop` HEAD `6bff5a7cf749f608b9d117dc2e8828731c0942a2`, `ScheduleWorkspace.css` measures 63,237 characters / 1,330 lines, with 291 `!important` occurrences and 39 media-query blocks. The latest 2,386-character reduction from the PR #270 baseline (65,623 characters) reflects the church-wide action extraction; counts are source metrics, not a measure of visual correctness. A structural scan found 148 dark-theme rule blocks and 18 selector groups repeated within the main stylesheet, including schedule-error, calendar-switch, bulk church-group, and daily-service-card selectors. This is an audit queue, not a defect list: each group must be checked for changed declarations, specificity, import order, and intended responsive/theme layering before any consolidation.

**Next M2.1 audit sequence:** (1) finish the selector-to-markup inventory and cascade audit; (2) trace shared panel/theme rules against consuming JSX and stylesheet import order; (3) run the full M2.1 ownership, responsive, light/dark, and build acceptance suite; (4) complete authenticated live-app/pixel-diff acceptance only after a dedicated non-Production test identity and approved environment are available. Keep M2.1 open. No Production deployment, Production DB changes, migrations, AI Worker deployment, or Vercel configuration changes occurred.

| 27 Nov 2026 | Squash-merged M2.1 PR #270 after all five required workflows passed on final head `760573ca90143d3bdaa3751ef991a9492c448796`. The thirty-ninth bounded extraction moves Bulk Assignment per-service row-action layout, button presentation, hover/danger states, and responsive refinements into `ScheduleWorkspace-BulkAssignmentRowActions.css`; sticky Actions-column positioning remains in its existing owner. Merge commit `d98ca04ea6676cf5279c95448e76e8b026d4d66a`. No runtime behavior, database, migration, AI Worker, or Production deployment changes. | [PR #270](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/270) |
| 27 Nov 2026 | Squash-merged M2.1 PR #271 after all five required workflows passed on final head `f99935c31492aba6a6c3d293ce96b2bbe1fb39f1`. The fortieth bounded extraction moves church-wide publish/unpublish/delete controls, location picker, safety note, and responsive layouts into `ScheduleWorkspace-ChurchBulkActions.css`; shared dark-theme surface treatment remains in the main cascade. Merge commit `6bff5a7cf749f608b9d117dc2e8828731c0942a2`. No runtime behavior, database, migration, AI Worker, or Production deployment changes. | [PR #271](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/271) |

**Selector ownership audit update — 27 Nov 2026:** A repository-wide scan of all 30 TSX files found no active class-token references for the legacy Daily Overview grid/table selector family (including `.daily-locations`, `.generate-controls`, `.daily-service-top`, `.daily-roles`, `.daily-role-row`, `.schedule-grid`, `.schedule-location-group`, `.church-schedule-group`, and the former workload-preview presentation classes). The active markup in `ScheduleDisplayComponents.tsx` is card-based: `.daily-card`, `.daily-head`, `.daily-date`, `.daily-service-card`, `.daily-service-role-grid`, `.daily-service-role`, and `.schedule-card` / `.role-box`. `ScheduleManagementPanels.tsx` still renders `.workload-status`, so its styles were deliberately retained. Some combined dark-theme rules mixed retired selectors with active branches; the cleanup keeps active `.daily-head`, `.daily-date`, `.daily-card`, `.schedule-card`, `.role-box`, `.daily-subtitle`, and `.service-title` branches.

PR #273 and PR #274 are both merged into `develop`: #273 (`af328d08debd87d73bf89b4ec4c6ea3f473349c3`) removes superseded dark-theme calendar-switch and church-action hover declarations; #274 (`f79734de9427b15eeb9f389d982a08c73837c839`) removes the obsolete Daily Overview grid/table selector family, updates the stale architecture ownership marker to `.daily-card`, and adds regression coverage for active card markup and theme branches. Both were cleanup changes, not new extractions; the M2.1 extraction count remains 40.


| 27 Nov 2026 | Squash-merged M2.1 cleanup PR #275 after all five workflows passed on final head `0553b4c65c3055ab5ed010ef257aa2c2d7faf17f`: Production branch validation, Monthly Smart Scheduler validation, Staging QA, Modularity visual guardrails, and Phase 1 full test set. The cleanup removes superseded dark-theme `.schedule-error` and `.bulk-selected-count` declarations while retaining canonical palette values and adds focused regression assertions. Merge commit `88ff81e6bb78b112194056f5df49a7ee227ca11c`. This is cleanup, not a new extraction; M2.1 remains at 40 merged extractions. No Production deployment, database change, migration, AI Worker deployment, or Vercel configuration change. | [PR #275](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/275) |


| 27 Nov 2026 | Squash-merged M2.1 roadmap reconciliation PR #276 as `aef9b5a8c58a9116518db1e18cc832e841e87a10`; the update records PRs #272–#275 and the then-current stylesheet metrics. Both required workflows passed on the final PR head. | [PR #276](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/276) |
| 27 Nov 2026 | Squash-merged M2.1 dark-theme cleanup PR #277 as `2e6f896f975c857131d0cf7064c45b5c5b87945a` after all five required workflows passed. Removed two superseded `.coverage-pill.complete` / `.coverage-pill.pending` dark-theme declarations, preserved the canonical palettes, and added focused regression assertions. This is cleanup, not a new extraction; M2.1 remains at 40 merged extractions. | [PR #277](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/277) |

**Latest reconciliation — 27 Nov 2026 (after PR #278):** PR #278 is squash-merged as `6765eca425c087ab4781786bc6c528666e988eba`. It removes two superseded dark-theme `.schedule-workspace-panel` surface rules while preserving the canonical transparent shell and adds a regression test asserting one canonical rule. All five required workflows passed on final head `a95b39a699d507b5ae724c01b490a03b67514d57`: Staging QA, Monthly Smart Scheduler, Production branch validation, Modularity visual guardrails, and Phase 1 validation with the full test set. This is cascade cleanup, not a new extraction; M2.1 remains at 40 merged extractions. No Production deployment, database change, migration, AI Worker deployment, or Vercel configuration change occurred.

At `develop` after PR #280, `ScheduleWorkspace.css` measures 54,780 characters / 1,188 lines, with 254 `!important` occurrences and 39 media-query blocks. These are source metrics, not a measure of visual correctness.

**Next M2.1 audit sequence:** (1) continue selector-to-markup and cascade audit, distinguishing truly obsolete rules from dynamic class usage and responsive/theme layering; (2) run the full M2.1 ownership, responsive, light/dark, and build acceptance suite; (3) complete authenticated live-app/pixel-diff acceptance only after a dedicated non-Production test identity and approved environment are available. Keep M2.1 open. No Production deployment, Production DB changes, migrations, AI Worker deployment, or Vercel configuration changes are authorized or performed.

| 27 Nov 2026 | Squash-merged M2.1 cleanup PR #278 after all five required workflows passed on final head `a95b39a699d507b5ae724c01b490a03b67514d57`. Removed two superseded dark-theme `.schedule-workspace-panel` surface rules, preserved the canonical transparent shell, and added a regression assertion for the single canonical rule. Merge commit `6765eca425c087ab4781786bc6c528666e988eba`. Cleanup only; the M2.1 extraction count remains 40. | [PR #278](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/278) |


**Latest reconciliation — 27 Nov 2026 (after PR #280):** PR #280 is squash-merged as `a54918d3ed558d17018962331e653ffd615f363a`. It removes two superseded dark-theme `.daily-subtitle` declarations, preserves the final canonical `#bdcbe0` subtitle color and independent `.role-box small` rule, and adds regression coverage. All 10 executable checks passed; the isolated staging AI Worker deployment was skipped as expected. Cleanup only; M2.1 remains at 40 merged extractions. No Production deployment, database change, migration, AI Worker deployment, or Vercel configuration change occurred.

| 27 Nov 2026 | Squash-merged M2.1 dark-theme cleanup PR #280 after all executable checks passed on head `bbffde902f2a19cdf95fb8e721d79f60a275e4e9`; isolated staging AI Worker deployment was skipped. Removed two superseded `.daily-subtitle` declarations, preserved canonical subtitle and role-label styling, and added regression coverage. Merge commit `a54918d3ed558d17018962331e653ffd615f363a`. Cleanup only; the M2.1 extraction count remains 40. | [PR #280](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/280) |

**Latest reconciliation — 27 Nov 2026 (after PR #282):** PR #281 (documentation reconciliation) and PR #282 (special-service card cascade cleanup) are merged into `develop`. PR #282 removes the superseded early light- and dark-theme `.daily-service-card.category-special` surface declarations while preserving the independent special-service label palette and canonical later monthly category palettes. Its regression test asserts exactly one canonical light and dark card palette, retained label styling, and balanced CSS. All five required workflows passed on final head `38b2055ca717473f6836db77abf1c229bdb97602`, including Phase 1 validation with the full test set. Merge commit: `6e846c2484eda5c0decca5ba6d5b893f2cd725d6`. PR #281 is documentation-only and merged as `d4e5408528806b049380a7c54a325349e2fef190`. These are reconciliation/cleanup changes, not additional extractions; M2.1 remains at 40 merged extractions. No Production deployment, database change, migration, AI Worker deployment, or Vercel configuration change occurred.

At `develop` after PR #286, `ScheduleWorkspace.css` measures 54,096 characters / 1,183 lines, with 254 `!important` occurrences and 39 media-query blocks. PR #284 reduced the stylesheet by 335 characters and three lines by removing superseded special-service toggle declarations; PR #286 removed another 91 characters and two lines of fully superseded optional-role palette declarations. These source metrics are not a measure of visual correctness.

**Next M2.1 audit sequence:** (1) continue selector-to-markup and cascade audit, including active class usage, specificity, import order, responsive and theme layering; (2) review the remaining shared panel/theme rules property-by-property rather than removing repeated selectors wholesale; (3) run the full M2.1 ownership, responsive, light/dark, and build acceptance suite; (4) complete authenticated live-app/pixel-diff acceptance only after a dedicated non-Production test identity and approved environment are available. Keep M2.1 open. No Production deployment, Production DB changes, migrations, AI Worker deployment, or Vercel configuration changes are authorized or performed.

| 27 Nov 2026 | Squash-merged M2.1 roadmap reconciliation PR #281 as `d4e5408528806b049380a7c54a325349e2fef190`; documentation-only update after PR #280. | [PR #281](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/281) |
| 27 Nov 2026 | Squash-merged M2.1 special-service card cascade cleanup PR #282 after all five required workflows passed on head `38b2055ca717473f6836db77abf1c229bdb97602`, including full Phase 1 validation. Removed superseded early light/dark card surface rules; retained canonical category palettes and independent label styling; added regression coverage. Merge commit `6e846c2484eda5c0decca5ba6d5b893f2cd725d6`. Cleanup only; M2.1 remains at 40 merged extractions. | [PR #282](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/282) |

**Latest reconciliation — 27 Nov 2026 (after PR #284):** PR #283 is merged as `e8cb4902f88199b16bf5c10f9ac99eacaa362520` and reconciles the integration SHA and the #281/#282 history. PR #284 removes superseded early `.special-service-toggle` layout/surface/small-text declarations while preserving the still-effective top margin, light/dark text colors, and checkbox accent color. Its focused regression test protects those semantic declarations and the later canonical control layout. All four triggered validation workflows completed successfully on final PR head `28d5f49126022cf8ac9a2b376ce61d2f21a02f14`; frontend, Deno, SQL/staging regression, build, and browser visual smoke checks passed. The isolated staging AI Worker deployment was skipped. Merge commit: `8869c1cc939c5da0e6f728a6353c7d065fe6dec6`. PR #283 was documentation-only; PR #284 is cascade cleanup, not a new extraction. M2.1 remains at 40 merged extractions. No Production deployment, database change, migration, AI Worker deployment, or Vercel configuration change occurred.

| 27 Nov 2026 | Squash-merged M2.1 roadmap reconciliation PR #283 as `e8cb4902f88199b16bf5c10f9ac99eacaa362520`; documentation-only update recording #281 and #282 and the post-#282 source metrics. | [PR #283](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/283) |
| 27 Nov 2026 | Squash-merged M2.1 special-service toggle cascade cleanup PR #284 after all four triggered validation workflows and executable checks passed. Removed superseded base layout/surface/small-text declarations while retaining top margin, light/dark text colors, and checkbox accent color; added focused regression coverage. Merge commit `8869c1cc939c5da0e6f728a6353c7d065fe6dec6`. Cleanup only; M2.1 remains at 40 merged extractions. | [PR #284](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/284) |

**Latest reconciliation — 27 Nov 2026 (after PR #286):** PR #285 is merged as `266945e69360c56d75ec493c9fa8c66e4085c34c` and records the #283/#284 history and refreshed metrics. PR #286 is squash-merged as `ea21e46ac3ed9914e579b611e52b6572181bb4bd`. It removes two early `.role-box.optional` light-theme declarations fully superseded by later same-specificity rules, preserving the canonical `#f8f7fc` background, `#475569` / 650 label styling, and existing dark-theme treatment. Focused Deno assertions verify one canonical rule for each light-theme selector and balanced CSS. All five required workflows passed on final PR head `b5c975edf719187f58c7bc53370e774d17ee1ac9`: Staging QA, Modularity visual guardrails, Monthly Smart Scheduler, Production branch validation, and Phase 1 full test set. Browser visual smoke, frontend build, Deno, SQL/staging regression, and build checks passed; isolated staging AI Worker deployment was skipped. PR #285 was documentation-only. PR #286 is cascade cleanup, not a new extraction; M2.1 remains at 40 merged extractions. No Production deployment, database change, migration, AI Worker deployment, or Vercel configuration change occurred.

| 27 Nov 2026 | Squash-merged M2.1 roadmap reconciliation PR #285 as `266945e69360c56d75ec493c9fa8c66e4085c34c`; documentation-only update recording PRs #283 and #284 and their source metrics. | [PR #285](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/285) |
| 27 Nov 2026 | Squash-merged M2.1 optional-role palette cascade cleanup PR #286 after all five required workflows passed. Removed two superseded early light-theme declarations, retained canonical light and dark palette rules, and added focused regression coverage. Merge commit `ea21e46ac3ed9914e579b611e52b6572181bb4bd`. Cleanup only; M2.1 remains at 40 merged extractions. | [PR #286](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/286) |

**Latest reconciliation — 27 Nov 2026 (after PR #299):** The bulk church-group mobile cascade cleanup originally reviewed in main-based PR #298 was reimplemented against the current `develop` ownership boundaries. PR #298 was closed unmerged; its implementation was not retargeted or merged. PR #299 removes the superseded descendant flex action-container and button rules, the obsolete SVG flex sizing, and overridden summary layout declarations from `ScheduleWorkspace-BulkAssignmentGroupResponsive.css`; the canonical direct-child two-column action grid, button sizing, chevron placement, and surviving summary alignment remain. A focused regression test was added to the split Schedule style-ownership suite. The extracted stylesheet decreased from 4,052 characters / 119 lines to 2,865 characters / 85 lines (1,187 characters / 34 lines removed). `ScheduleWorkspace.css` remains 54,096 characters / 1,183 lines; the 40-extraction count is unchanged. All 10 executable PR checks passed; the isolated Staging AI Worker job was skipped as expected. No runtime behavior, database, migration, AI Worker deployment, Vercel configuration, or Production changes occurred.

**Branch reconciliation note:** The `main`-only cleanup PRs #288–#297 are not being bulk-ported. Each candidate must be re-evaluated against the extracted `develop` stylesheet owner, JSX usage, selector specificity, import order, and split regression tests. The intentional main/develop history divergence remains unchanged; no wholesale branch merge is planned.

| 27 Nov 2026 | Squash-merged M2.1 cascade cleanup PR #299 into `develop` after all 10 executable checks passed; the isolated Staging AI Worker deployment was skipped. Reimplemented the superseded bulk church-group mobile declarations cleanup in the extracted responsive stylesheet and added focused ownership regression coverage. Merge commit `f2211554b6b349f4c47b96d0bc253365d86c1a0b`. Cleanup only; M2.1 remains at 40 merged extractions. | [PR #299](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/299) |


**Latest reconciliation — 27 Nov 2026 (after PR #303):** PR #301 and PR #303 independently reimplemented the next two main-branch CSS cleanup candidates against the extracted `develop` architecture. PR #301 removes the redundant <=520px search-field span from `ScheduleWorkspace-Controls.css`; the two-column <=760px rule remains the sole owner of that span. PR #303 removes the generic <=520px bulk-group action layout from `ScheduleWorkspace.css`; the more-specific church-group mobile grid and button rules remain in `ScheduleWorkspace-BulkAssignmentGroupResponsive.css`. Both add focused regression assertions to the split Schedule style-ownership suite. All five PR workflows passed for each PR. These are cascade cleanups, not new extractions; M2.1 remains at 40 merged extractions. No runtime behavior, database, migration, AI Worker, Vercel configuration, or Production changes occurred.

| 27 Nov 2026 | Squash-merged M2.1 cleanup PR #301 after all five workflows passed. Independently reimplemented main PR #296 by removing the redundant narrow search-field span from `ScheduleWorkspace-Controls.css` and adding split ownership regression coverage. CSS reduced by 41 characters. Merge commit `9e3155ef2f62e7d0111d9b71c70f5db681cb4316`. | [PR #301](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/301) |
| 27 Nov 2026 | Squash-merged M2.1 cleanup PR #303 after all five workflows passed. Independently reimplemented main PR #297 by removing the generic narrow bulk-group action rules while retaining the canonical specific mobile grid in the extracted responsive stylesheet; added JSX/ownership regression coverage. CSS reduced by 254 characters / 11 lines. Merge commit `eb7739919bfc44ccddebf381bf7098c91cbaf7fd`. | [PR #303](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/303) |


**Latest reconciliation — 27 Nov 2026 (after PR #307):** PR #306 and PR #307 independently reimplemented the safe, develop-specific portions of main CSS cleanup PRs #288–#293. PR #306 removes duplicate dark Assignment Overview tile styling, obsolete monthly church-tab palettes, superseded location text/surface selectors, and redundant selected-tab background/border declarations while retaining the independent inset indicator. PR #307 trims only the two dark-surface selector memberships that are actually superseded in the current develop cascade; it deliberately retains the still-active bulk preview, workload detail, template picker, bulk church-group, preview-list, and swap-source surfaces. Both include focused style-ownership regression tests and passed all five validation workflows. These are cascade cleanups, not extractions; M2.1 remains at 40 merged extractions. PR #293 was only partially reimplemented because develop's extracted cascade differs from main. Main PR #294 was reimplemented in PR #308 against the extracted theme owner; main PR #295 requires no port because develop already has the final canonical rules.

| 27 Nov 2026 | Squash-merged M2.1 dark-theme cleanup PR #306 after correcting a selector-boundary assertion and passing all five workflows. Independently reimplemented main PRs #288–#292 against the current develop cascade. Removed 739 CSS characters and added five regression tests. Merge commit `0d9557f4743d9dcf66dbea1f4d7462163e39bd84`. | [PR #306](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/306) |
| 27 Nov 2026 | Squash-merged M2.1 dark-surface selector cleanup PR #307 after all five workflows passed. Selectively removed two superseded selector memberships from main PR #293's cleanup, preserving selectors whose later canonical replacements are absent on develop. Removed 95 CSS characters and added one focused regression test. Merge commit `78d57c5c113d2a715b8232261be56869d1a1c4cd`. | [PR #307](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/307) |


| 27 Nov 2026 | Squash-merged M2.1 cleanup PR #308 after correcting newline-escape assertions and passing all five workflows. Independently reimplemented main PR #294 against the extracted `ScheduleWorkspace-PersonalUpcomingAssignmentsDarkTheme.css` owner, removing the duplicate no-color upcoming-item surface while preserving text colors, fallback palette, and later church/category accents. CSS reduced by 111 characters; one focused ownership regression test added. Merge commit `c7a4c1da72d78f92f910f6578d2fbea0d474e09d`. | [PR #308](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/308) |


**Main CSS cleanup audit closure — 27 Nov 2026:** All main PRs #288–#297 have now been individually reviewed against the current develop architecture. Develop reimplementations are merged for #288–#292 (#306), the verified subset of #293 (#307), #294 (#308), #296 (#301), and #297 (#303). #295 was correctly classified as no-port-needed because develop already contains only the final canonical rules. This closes the main-only CSS cleanup candidate list without importing main history. The remaining M2.1 exit work is the comprehensive final cascade/ownership review, full responsive light/dark visual acceptance, and authenticated live-app acceptance when the approved non-Production test identity/environment is available. The extraction count remains 40; these PRs are cascade cleanup, not new extractions.

## 8. Latest reconciliation — 28 November 2026 (after PR #323)

**Current develop integration SHA:** 62bea7633c4237ce6f53a90b9014cc04577e9d8e  
**Production main remains:** 8ac0e305baa56092cffb436ba8d052cc76e96658  
**M2.1 extraction count:** 40 (unchanged; the PRs below are cascade/ownership cleanup and validation, not new extractions).

### Completed Schedule cascade and ownership work

| PR | Result | Merge commit | Scope |
|---|---|---|---|
| [#313](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/313) | Merged | aaab1ad1e3cfb02912bcef9ac8f1222079f1d565 | Consolidated duplicate Personal Upcoming dark-theme declarations and removed empty media-query blocks. |
| [#314](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/314) | Merged | 6d1616e017dc3b745212bebbf05c779d520ab5a8 | Corrected Schedule workspace tabs to four desktop columns and two narrow-screen columns. |
| [#315](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/315) | Merged | 0e228ecc5f3178c9c9c9d49ebf6c2d5eca44617a | Consolidated the monthly church date header's light, dark, and mobile cascade. |
| [#316](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/316) | Merged | 91d32a576b256d18d86be272f85ad31703f5d3b4 | Removed flex-only Church-wide action refinements superseded by the responsive grid. |
| [#317](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/317) | Merged | dcea86cd86d8410fb44fa207cc31fe657537c4e8 | Removed superseded Personal Upcoming assignment typography declarations while preserving the canonical 17px desktop and 16px narrow-screen name sizes. |
| [#318](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/318) | Merged | 5ccda65653d481091bda693f07016972eb5cd001 | Removed redundant My Days mobile grid and number declarations. |
| [#319](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/319) | Merged | f654b08d6521dfd3dc4419414ff24fe937ec6cc6 | Consolidated the My Next card's church identity rail into one 5px declaration and aligned the architecture assertion with the final value. |
| [#320](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/320) | Merged | 576cf00bdedff0d319e63de7bc3864a7697fff4c | Removed superseded Personal Schedule summary mobile two-column/label/number rules while preserving the active single-column summary and vertical alignment. |
| [#322](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/322) | Merged | 3eed058c8757252f99b90df27079a22a75de2941 | Moved Bulk Assignment row-action dark states out of the shared global theme and into the Schedule-owned stylesheet; all four palette states were preserved. |
| [#323](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/323) | Merged | 62bea7633c4237ce6f53a90b9014cc04577e9d8e | Expanded the visual fixture to include Bulk Assignment and Personal Schedule, and corrected the Select column width discovered during screenshot review. |

PR #321 was closed unmerged because it was based on the pre-#320 develop commit; the same change was cleanly reimplemented and validated against the latest base in PR #322.

### Responsive visual acceptance evidence

PR #323 expands tests/browser/modularityVisualSmoke.cjs to six representative screens:
- Schedule overview
- Schedule Bulk Assignment (matrix, Church-wide actions, monthly church date header, row actions)
- Personal Schedule (My Days, My Next, upcoming assignments)
- Availability
- Servant Information
- Requests & Inbox

The fixture uses the repository's real stylesheets and representative component markup. It runs across eight viewport sizes (320, 360, 375, 390, 430, 768, 1024, and 1440 pixels) in light and dark themes: **96 layout checks**. It captures **24 screenshots** at 390x844 and 1440x900 across the six screens and two themes.

Screenshot review found that the Bulk Assignment Select column was too narrow for its header at the grouped matrix's 850px minimum width. The column was widened to 6.5%, with service/date/role/action columns rebalanced to total 100%. The existing horizontal-scroll container and sticky Actions behavior remain in place. Regression assertions now protect the width and responsive behavior.

All five required workflows passed on the final PR #323 head 8830ed63891b11b835449f5efdeec2685ffeb951: Phase 1 full test set, Staging QA, Monthly Smart Scheduler, Production branch validation, and Modularity visual guardrails. The visual workflow uploaded 24 screenshots as the gms-modularity-visual-evidence artifact (run 46116568515).

**Acceptance boundary:** This is automated, unauthenticated CSS/DOM visual acceptance. It does not prove authenticated end-to-end application behavior or pixel parity against a live deployed app. Authenticated live-app/pixel-diff acceptance remains deferred until a dedicated non-Production test identity and approved environment are available. M2.1 remains in progress until that dependency is resolved and the remaining cross-feature ownership review is closed.

No Production deployment, Production database operation, migration, AI Worker deployment, Vercel configuration change, or live environment mutation occurred during this work.


## 9. Latest cross-feature ownership audit — 28 November 2026 (PRs #325–#326)

**Current develop integration SHA:** `a4e8c241afd08a1a052f8c2dff657bd23a289302`  
**Production main remains:** `8ac0e305baa56092cffb436ba8d052cc76e96658`

| PR | Result | Merge commit | Audit outcome |
|---|---|---|---|
| [#325](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/325) | Merged | `9236aa76099ba0f3ccadaae2d1ce7ef98996f6c9` | Removed no-op `grid-column:auto` and `grid-row:auto` positioning from the single-column Personal Schedule My Days card. Preserved vertical alignment, spacing, label typography, number hierarchy, and theme styling. Added a focused ownership regression test. |
| [#326](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/326) | Merged | `a4e8c241afd08a1a052f8c2dff657bd23a289302` | Moved Availability-only `.bulk-servant-list` base/label styling out of global shared CSS, removed unrendered duplicate Schedule rules (including stale 760px/430px overrides), and corrected Availability/Schedule ownership assertions. No declaration values or active Availability responsive/theme refinements changed. |

All five required workflows passed on the final PR #326 head: Phase 1 full test suite (including 112 stylesheet ownership checks), Staging QA, Monthly Smart Scheduler, Production branch validation, and Modularity visual guardrails. An initial CI run exposed stale Schedule ownership assertions; the tests were corrected to match the rendered markup and the final full validation passed. No isolated AI Worker deployment occurred.

### Cross-feature ownership findings

- The shared theme and component foundation continues to own genuinely reusable primitives and palettes, including shared status chips and people-list surfaces.
- `.bulk-servant-list` was not shared by Schedule and Availability as the old tests claimed. Its markup is rendered by Availability only; Schedule had stale CSS without corresponding rendered markup. Both the global and Schedule copies are now removed, and Availability owns the list presentation.
- Personal Schedule retained its active one-column summary and vertical alignment; only default grid auto-placement declarations were removed.

### Remaining M2.1 acceptance boundary

Continue the remaining selector-to-markup and cascade review conservatively. Automated, unauthenticated visual acceptance remains distinct from authenticated live-app/pixel-diff acceptance. Keep M2.1 in progress until a dedicated non-Production test identity and approved environment are available for authenticated acceptance.

No Production deployment, Production database operation, migration, AI Worker deployment, or Vercel configuration change occurred.

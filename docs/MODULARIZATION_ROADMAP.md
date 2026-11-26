# GMS Sound Scheduling System — Modularity Roadmap and Milestone Log

**Document owner:** GMS Sound Scheduling System engineering process  
**Established:** 26 November 2026 (Asia/Jakarta)  
**Target integration branch:** `develop`  
**Current baseline commit:** `aeab105046f23aa9df2fceaffe5fce1349205f5c`  
**M0 historical baseline:** `b75061ca604e11241e156d2b1e3d1c742d5f8b93`  
**Status:** M1 complete; M2.1 in progress.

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
| M1 | Strengthen modularity and visual regression guardrails | High | In progress | Automated dependency, CSS, and visual validation |
| M2 | CSS architecture modularization | Highest implementation priority | Not started | Smaller, owned, scoped feature styles; consistent tokens and cascade |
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
**Merged:** 26 November 2026  
**Merge commit:** `aeab105046f23aa9df2fceaffe5fce1349205f5c`  
**PR:** [#158 — Strengthen architecture and CSS guardrails](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158)

Purpose: establish adequate automated checks before changing high-risk CSS and shared components.

**M1.1 implementation note — 26 November 2026**

This first implementation slice strengthens static architecture and CSS regression checks without changing application runtime code or visual styling. The import scanner now covers static/type imports, side-effect imports, re-exports, literal dynamic imports, and TypeScript path mappings. The CSS guard scans every stylesheet under `src`, checks structural delimiter/string/comment integrity and disallows cross-feature CSS imports, and emits advisory counts for repeated selector groups, `!important`, and hard-coded hex color values. Existing Vite build CI continues to parse the actual CSS grammar.

**M1.2 implementation note — 26 November 2026**

The 50 existing CSS ownership tests are now separated into six topical suites under `tests/styles/styleOwnership/`, with shared helpers and the original `styleOwnership_test.ts` retained as the compatibility entry point. The split preserves all 50 test cases and existing assertions.

A Playwright browser smoke fixture now loads the real repository stylesheets for Schedule, Availability, Servant Information, Requests/Inbox, the global foundation, and the application shell. Representative feature DOM structures are rendered in both themes at eight widths (320, 360, 375, 390, 430, 768, 1024, and 1440 pixels). The matrix checks horizontal overflow, content bounds, and desktop/mobile navigation visibility (64 layout checks). It also captures screenshots at 390×844 and 1440×900 in both themes as 16 CI review artifacts retained for seven days. The fixture is local and deterministic: it does not authenticate, call Supabase, use staging/Production data, or deploy a Preview.

**Remaining limitation:** these are stylesheet/representative-DOM browser checks, not authenticated end-to-end tests of the live React workspaces; screenshots are review artifacts rather than committed pixel-diff baselines. A live authenticated visual suite or pixel baseline comparison remains deferred until a dedicated non-Production test identity and approved test environment are available. All M1 implementation work items and acceptance checks passed before merge: five required workflows green on PR head `b2a0a76a4d838c0a317ec0dd39fc621341931dfd`, 64 browser layout checks with zero failures, and 16 screenshot artifacts reviewed. PR #158 was squash-merged into `develop` as `aeab105046f23aa9df2fceaffe5fce1349205f5c`; `main` was not changed.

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

**M2.1 implementation note — 26 November 2026**

Started `feature/m2.1-schedule-workspace-css` from the post-M1 `develop` commit `aeab105046f23aa9df2fceaffe5fce1349205f5c`. The current Schedule stylesheet is 3,408 lines and 146,791 characters and mixes workspace controls, daily/monthly calendar, assignment matrix, recurring templates, personal schedules, theme overrides, responsive corrections, and swap dialogs. The first extraction is deliberately cascade-preserving: the original 3,408-line source has been moved into 16 ordered transitional modules, with `ScheduleWorkspace.css` retained as the component's import manifest. The modules are contiguous source sections and reconstruct the original Git blob byte-for-byte. Duplicate selectors, `!important`, colors, and visual values have not been normalized. The local browser fixture and Deno ownership tests resolve the manifest in the same order as the Vite build. These are safe source-order boundaries, not yet the final component-scoped stylesheet layout; M2.1 remains in progress until the Schedule workspace, management panels, display components, and dialogs have fully explicit style ownership and responsive/theme rules are co-located.

**M2.1 branch:** `feature/m2.1-schedule-workspace-css`. **PR #159** is open against `develop`. The 16-module transitional manifest and six component-owned extraction groups are implemented. The latest code head `1b43bdfb50b28221de152b11aec3ad9c635e607c` passed all five workflows, including exact CSS Git-blob reconstruction; browser evidence: 64 layout checks, 16 screenshots, 22 CSS files, zero failures. The subsequent documentation-only head `632674683b1d61971be569258568eadae870a3e3` also passed all five workflows. M2.1 remains in progress; matrix table body/sticky columns, remaining responsive/theme ownership, and authenticated live-app visual baselines remain outstanding.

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
| M1 | Dependency, CSS, and visual regression guardrails | **Complete** | [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158), merged as `aeab105046f23aa9df2fceaffe5fce1349205f5c` | 26 Nov 2026 |
| M2 | CSS architecture modularization | **In progress** | [PR #159](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/159) — `feature/m2.1-schedule-workspace-css` | 26 Nov 2026 |
| M3 | Feature component and state decomposition | Not started | — | 26 Nov 2026 |
| M4 | Application composition and root orchestration | Not started | — | 26 Nov 2026 |
| M5 | Scheduling domain and Smart Scheduler modularization | Not started | — | 26 Nov 2026 |
| M6 | Architecture hardening and close-out | Not started | — | 26 Nov 2026 |

### Current next action

**M2.1 — Schedule Workspace CSS** remains in progress in [PR #159](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/159) on `feature/m2.1-schedule-workspace-css`. Six component-owned extraction groups cover dialogs, management pagination, per-church group actions, calendar grouping, matrix status/pending states, and matrix toolbar/header with responsive and dark-theme variants. Code head `1b43bdfb50b28221de152b11aec3ad9c635e607c` passed all five workflows; exact CSS blob reconstruction passed, and browser guardrails reported 64 layout checks, 16 screenshots, 22 CSS files loaded, zero failures. Documentation-only head `632674683b1d61971be569258568eadae870a3e3` also passed all five workflows. **Next:** move the remaining matrix body and sticky-column rules as one cohesive component-owned group, splitting mixed selector lists at selector level and preserving source order. Continue to defer authenticated live-app pixel-diff baselines until a dedicated non-Production test identity/environment exists.

## 8. Change log

| Date (Asia/Jakarta) | Update | Evidence |
|---|---|---|
| 26 Nov 2026 | Created roadmap; completed static baseline review; measured CSS/source structure; established M0–M6 milestones. No application code changed. | Baseline `develop` commit `b75061ca604e11241e156d2b1e3d1c742d5f8b93` |
| 26 Nov 2026 | Started M1.1 on `feature/m1-architecture-css-guardrails`: expanded import graph coverage, added CSS structure/ownership guardrails and advisory CSS diagnostics, and wired both into the existing regression workflow. | Based on `develop` `8f1654f9cbd6391c2cff61bff2dc07f2b72fb143`; [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158) |
| 26 Nov 2026 | Split all 50 CSS ownership tests into six thematic suites. Added a local Playwright visual fixture for four feature areas, eight viewport widths, two themes, 64 layout checks, and 16 screenshot artifacts. All screenshots reviewed; no layout-check failures. | [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158); artifact [gms-modularity-visual-evidence](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45746529164/artifacts/15083048321) |
| 26 Nov 2026 | Verified all five M1 workflows on PR head `b2a0a76a4d838c0a317ec0dd39fc621341931dfd`: Modularity visual guardrails, Staging QA, Monthly Smart Scheduler, Production branch validation, and full Phase 1 validation all passed. The browser job reported 64 layout checks, 16 screenshots, and zero failures. | Workflow runs `45746955531`, `45746955519`, `45746955520`, `45746955535`, `45746955543` |
| 26 Nov 2026 | Squash-merged PR #158 into `develop`; M1 is Complete. `develop` is now `aeab105046f23aa9df2fceaffe5fce1349205f5c`; `main` remains unchanged at `8014df20d3f0641869151f446734254bcd062487`. Created the M2.1 working branch from updated `develop`. | [PR #158](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/158); merge `aeab105046f23aa9df2fceaffe5fce1349205f5c` |
| 26 Nov 2026 | Started M2.1 after re-reading the CSS plan and inspecting Schedule component ownership. Recorded the 3,408-line / 146,791-character Schedule stylesheet baseline; no runtime CSS behavior or selectors changed in the baseline/documentation step. | Branch `feature/m2.1-schedule-workspace-css`; `ScheduleWorkspace.css` at M1 merge base |

| 26 Nov 2026 | Implemented the first M2.1 Schedule CSS extraction: replaced the 3,408-line stylesheet with a 16-import manifest and created 16 contiguous modules in original cascade order. Updated Deno ownership, Schedule architecture, swap-responsive tests, and Playwright CSS loading to expand the manifest; added exact Git blob reconstruction and aggregate selector-diagnostic regression checks. All five workflows passed on head `9edd38a18ceab38864db047f37ef4c73ec5e0722`: full Phase 1, Staging QA, Monthly Smart Scheduler, Production branch validation, and visual guardrails. Browser smoke reported 64 checks, 16 screenshots, zero failures. Schedule diagnostics: 768 `!important`, 797 hard-coded hex values, 211 repeated selector groups. Isolated AI Worker deployment was skipped. No Vercel Preview or Production deployment occurred. | [PR #159](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/159); workflow runs `45761519591`, `45761519650`, `45761519646`, `45761519609`, `45761519603` |

---

## 9. Related project rules and references

- [Implementation and Release Rules](./IMPLEMENTATION_AND_RELEASE_RULES.md) — authoritative Production, Git, migration, CI, product behavior, and deployment guardrails.
- [Production–Staging Parity Reference](./release/PRODUCTION_STAGING_PARITY_REFERENCE_2026-11-26.md) — dated live environment baseline and drift-only release procedure.
- [Feature dependency graph test](../tests/architecture/featureDependencyGraph_test.ts) — feature dependency and acyclic import guardrails.
- [CSS style ownership test](../tests/styles/styleOwnership_test.ts) — current CSS ownership and source-level regression assertions.

**Rule:** Future modularity work must refer to this roadmap and update its milestone status/evidence as part of the same PR that changes implementation. This document must remain current as milestones progress.

| 26 Nov 2026 | Refined the Schedule CSS manifest from 13 to 16 ordered modules. Split bulk assignment, assignment overview, workspace/matrix controls, typography, and swap dialogs into clearer visual ownership files; each split was verified to reconstruct its prior source segment exactly. Full CI revalidation is pending on the new head. | PR #159; implementation commit `b6845e782c61bd2246ec53863154b064dcab8db7` |
| 26 Nov 2026 | Corrected the Schedule CSS reconstruction regression diagnostic to name all 16 ordered modules after the manifest refinement. No runtime styles or application behavior changed. Revalidation was queued on head `072967b042ecac2b9d34bc35a064d7019955de52`; merge and deployment remain gated. | PR #159; commit `072967b042ecac2b9d34bc35a064d7019955de52` |
| 26 Nov 2026 | Added a source-checked crosswalk for all 16 transitional Schedule CSS modules, identifying mixed component ownership and unsafe whole-file moves. The plan now explicitly requires selector-to-JSX mapping and rendered-component evidence before rule relocation. No runtime code or styles changed. | PR #159; CSS plan update `44039cdd7c728dd147a7ee49bf22158e61ce647c` |
| 26 Nov 2026 | Registered the Schedule component-ownership anchor test in the full Phase 1 workflow and validated it with all CI gates green on implementation head `ba52fcf5f04fe97c42e6f73e3d03eebdd7b834c6`. Visual guardrails reported 64 layout checks across eight viewports and light/dark themes, 16 screenshots, zero failures; evidence artifact `15091211675` is available for seven days. A first-pass selector-to-JSX scan found 1,016 selector heads, 65 multi-component intersections and 236 selectors not matched to static class literals in the four owner files; these are audit leads only, not deletion or move approvals. | PR #159; workflow run `45763494729`; CSS plan updated with audit limitations |
| 26 Nov 2026 | Added Deno source-level ownership anchors for representative Schedule CSS classes across Workspace, Management, Display, and Dialogs, including the known shared assignment-feedback class. Registered the test in the full Phase 1 workflow. The test is an ownership guard, not visual-parity evidence. Full revalidation is pending. | PR #159; test `tests/schedule/scheduleCssComponentOwnership_test.ts`; workflow `.github/workflows/phase-1-push-security-validation.yml` |
| 26 Nov 2026 | Revalidated the current M2.1 head `ba52fcf5f04fe97c42e6f73e3d03eebdd7b834c6`: full Phase 1 (frontend, Deno and rollback-only staging SQL), browser visual guardrails, Staging QA, Monthly Smart Scheduler and Production-branch validation all passed. Playwright screenshot artifact `gms-modularity-visual-evidence` was uploaded. This remains representative-DOM/source CI evidence, not authenticated live-app pixel-diff parity. M2.1 stays in progress pending true component-owned CSS extraction and remaining acceptance criteria. | PR #159; runs `45763494677`, `45763494729`, `45763494648`, `45763494717`, `45763494679` |


### M2.1 latest validation update — 26 November 2026

This entry supersedes the earlier pending/older-head validation notes above. Latest PR #159 implementation head: `c3d9b871457cc1565acc608725b1f16d62a6d1b1`.

- Phase 1 full validation: **passed** — [run 45765016699](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016699). Frontend TypeScript/Vite build, complete Deno test set (including Schedule CSS ownership and selector inventory), and rollback-only Staging SQL regressions passed.
- Modularity visual guardrails: **passed** — [run 45765016750](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016750). Browser smoke matrix and screenshot artifact upload completed successfully.
- Staging QA: **passed** — [run 45765016648](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016648).
- Monthly Smart Scheduler validation: **passed** — [run 45765016586](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016586).
- Production branch validation: **passed** — [run 45765016636](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765016636).

The dynamic class-prefix and JSX expression-boundary scanner corrections are included in this head; the Schedule CSS ownership test passed in the full Phase 1 Deno job. The PR remains open and unmerged. Current target/base is `develop` at `aeab105046f23aa9df2fceaffe5fce1349205f5c`; `main` remains `8014df20d3f0641869151f446734254bcd062487`. No Production deployment, Vercel Preview deployment, database change, or Production configuration change was performed.

**Status remains M2.1 in progress.** The 16-file source-order manifest is transitional. Component-owned stylesheet extraction, co-location of light/dark/responsive rule groups, and authenticated live-app visual parity (blocked on a dedicated non-Production test identity/environment) remain outstanding. Passing CI validates the current structural/test state; it does not close the milestone.


### M2.1 component-owned extraction 01 — Schedule dialogs — 26 November 2026

The first rule group has moved from the transitional manifest into a stylesheet owned by its React component:

- Moved `schedule-workspace/16-swap-dialogs.css` to `src/features/schedule/components/ScheduleDialogs.css`.
- Added the stylesheet import to `ScheduleDialogs.tsx`, which is lazy-loaded by the application when schedule dialogs are needed.
- Removed the dialog stylesheet from the `ScheduleWorkspace.css` manifest. The manifest now contains 15 ordered transitional modules.
- Updated `readScheduleStyles()` so source-level selector/ownership checks include the component-owned dialog stylesheet after the manifest modules.
- Updated the Playwright fixture to append `ScheduleDialogs.css` after the Schedule manifest styles, matching the intended override order for the representative DOM.
- Updated CSS architecture tests to assert the 15-module manifest order and separately assert that `ScheduleDialogs.tsx` imports its own stylesheet.

**Validation on extraction head** `caa7de46a706e971970401a27b01e13ffb3d7ac5`:

- Phase 1 full validation: **passed** — [45765715359](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715359).
- Modularity visual guardrails: **passed** — [45765715264](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715264).
- Staging QA: **passed** — [45765715322](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715322).
- Monthly Smart Scheduler: **passed** — [45765715278](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715278).
- Production branch validation: **passed** — [45765715269](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45765715269).

The initial test run correctly caught the stale 16-module manifest assertion and an invalid regex in the new component-import assertion; both were corrected before the passing head above. No application business logic or schedule behavior changed. This is one isolated ownership move, not completion of M2.1. Remaining work includes mapping and extracting the next unambiguous rule groups, co-locating responsive and theme variants, and validating cascade/visual behavior. Authenticated live-app pixel-diff evidence remains deferred until a dedicated non-Production identity/environment exists.


| 26 Nov 2026 | M2.1 component-owned extraction 02: moved the isolated `.bulk-pagination` desktop and mobile rule group from mixed transitional module 10 into `ScheduleManagementPanels.css`, imported by `ScheduleManagementPanels.tsx`. Updated exact-source reconstruction ordering, browser smoke CSS collection, and a component ownership regression test. All five workflows passed on final head `6e6d0b3dab4e65319a9a8874959adaa8da9a8238`. | PR #159; runs `45767370518`, `45767370574`, `45767370557`, `45767370498`, `45767370544` |

| 26 Nov 2026 | Expanded the Schedule selector-to-JSX inventory to recursively scan all eight TSX components under the Schedule component tree and distinguish global utility intersections from component-to-component overlaps. Latest scan: 234 CSS class selectors, 195 mapped, 7 multi-component intersections, 4 global-utility intersections, and 36 Schedule-family selectors needing manual review. Phase 1 Deno validation passed on head `6e6d0b3dab4e65319a9a8874959adaa8da9a8238`. | PR #159; Phase 1 run `45767370518` |

| 26 Nov 2026 | Final revalidation after the component-owned pagination extraction and expanded selector inventory. All five required workflows passed on `6e6d0b3dab4e65319a9a8874959adaa8da9a8238`: Phase 1 full suite, modularity visual guardrails, Staging QA, Monthly Smart Scheduler, and Production-branch validation. Browser evidence: 64 layout checks, 16 screenshots, zero failures, 18 CSS files loaded; artifact [15091949667](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45767370574/artifacts/15091949667). CSS source reconstruction passed byte-for-byte. PR #159 remains open and unmerged; `develop` and `main` remain unchanged. | PR #159; runs `45767370518`, `45767370574`, `45767370557`, `45767370498`, `45767370544` |
| 26 Nov 2026 | M2.1 component-owned extraction 03: moved ScheduleWorkspace calendar grouping base, responsive and dark-theme rules from transitional module 10 into `ScheduleWorkspaceComponent.css`, imported by `ScheduleWorkspace.tsx`. Confirmed both calendar-switch instances are rendered by ScheduleWorkspace; updated Deno source reconstruction, Playwright CSS fixture order and ownership regression tests. Exact legacy CSS blob reconstruction and all five CI workflows are required on this head. | PR #159; validation pending |

| 26 Nov 2026 | Final revalidation after ScheduleWorkspace calendar grouping extraction and reconstruction-anchor correction. All five required workflows passed on `2394f5e00cd4fd712aa478f1a24f0e0b9e2a17c0`: Phase 1, Modularity visual guardrails, Staging QA, Monthly Smart Scheduler and Production branch validation. Browser evidence: 64 layout checks, 16 screenshots, zero failures, 20 CSS files loaded; artifact [15093475728](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45768542211/artifacts/15093475728). Byte-for-byte legacy CSS reconstruction passed. PR #159 remains open and unmerged; `develop` and `main` remain unchanged. | PR #159; runs `45768542184`, `45768542211`, `45768542138`, `45768542134`, `45768542143` |

| 26 Nov 2026 | M2.1 component-owned extraction 04: moved bulk assignment draft/published status label styles and dark-theme variants from transitional modules 08 and 11 into `ScheduleManagementMatrixStatus.css`, imported by `ScheduleManagementPanels.tsx`. Updated source-order reconstruction, browser fixture ordering, and ownership regression tests. Full validation pending. | PR #159 |

| 26 Nov 2026 | Final revalidation after bulk matrix status extraction. All five required workflows passed on `bc1d410a89f4e62f4107dfafe149a08555194e9f`: Phase 1, Modularity visual guardrails, Staging QA, Monthly Smart Scheduler and Production branch validation. Browser evidence: 64 layout checks, 16 screenshots, zero failures, 21 CSS files loaded; artifact [15092753512](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769257456/artifacts/15092753512). Byte-for-byte legacy CSS reconstruction passed. PR #159 remains open and unmerged; no deployment occurred. | PR #159; runs `45769257454`, `45769257456`, `45769257450`, `45769257492`, `45769257503` |

| 26 Nov 2026 | M2.1 component-owned extraction 05: moved `.bulk-matrix-pending` unsaved-edit indicator base and dark-theme rules from transitional modules 10 and 11 into the existing `ScheduleManagementMatrixStatus.css` component stylesheet. Updated guarded source reconstruction and ownership tests. Full validation pending. | PR #159 |

| 26 Nov 2026 | Final revalidation after Management pending-matrix status extraction and reconstruction-helper correction. All five required workflows passed on `49f138450626e797651c714fc0b1229914842656`: Phase 1, Modularity visual guardrails, Staging QA, Monthly Smart Scheduler and Production branch validation. Browser evidence: 64 layout checks, 16 screenshots, zero failures, 21 CSS files loaded; artifact [15093621770](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45769731311/artifacts/15093621770). Byte-for-byte CSS reconstruction passed. The earlier TypeScript helper error was corrected without weakening tests. PR #159 remains open and unmerged; no deployment occurred. | PR #159; runs `45769731276`, `45769731311`, `45769731333`, `45769731336`, `45769731296` |

| 26 Nov 2026 | Completed a source-level ownership crosswalk for the remaining Bulk Assignment Matrix. Identified matrix rules across transitional modules 06, 07, 08, 09, 11, 14 and 15, confirmed the rendered table/toolbar boundary in ScheduleManagementPanels, and documented mixed selector groups requiring selector-level splitting. No code or styles changed in this audit step. | PR #159; CSS plan updated with matrix crosswalk |

| 26 Nov 2026 | M2.1 component-owned extraction 06: moved the Bulk Assignment Matrix toolbar, heading-copy and tablet responsive rules from transitional modules 06 and 08, plus its dark-theme heading-copy rule from module 11, into `ScheduleManagementMatrix.css` owned by ScheduleManagementPanels. Added guarded source reconstruction, browser fixture ordering and ownership tests. Full validation pending. | PR #159 |

| 26 Nov 2026 | Matrix header ownership correction: the first test caught a remaining 700px toolbar alignment rule inside module 06. Moved it into `ScheduleManagementMatrix.css` and added a guarded reconstruction insertion inside the original mobile media block. Validation is pending on the corrected head. | PR #159 |

| 26 Nov 2026 | Final revalidation after Bulk Assignment Matrix toolbar/header extraction and responsive media reconstruction correction. All five required workflows passed on `1b43bdfb50b28221de152b11aec3ad9c635e607c`: Phase 1, Modularity visual guardrails, Staging QA, Monthly Smart Scheduler and Production branch validation. Browser evidence: 64 layout checks, 16 screenshots, zero failures, 22 CSS files loaded; artifact [15093878651](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/actions/runs/45770975155/artifacts/15093878651). Byte-for-byte CSS reconstruction passed. PR #159 remains open and unmerged; no deployment occurred. | PR #159; runs `45770975094`, `45770975155`, `45770975157`, `45770975110`, `45770975119` |


### Documentation revalidation — M2.1 matrix header — 26 November 2026

Updated the roadmap and CSS plan to record the successful responsive media-wrapper reconstruction correction and five-workflow evidence. The documentation-only commit `632674683b1d61971be569258568eadae870a3e3` passed all five workflows: full Phase 1, Modularity visual guardrails, Staging QA, Monthly Smart Scheduler, and Production branch validation. No application source or CSS changed in this documentation update. PR #159 remains open and unmerged; `develop` and `main` remain unchanged, and no Preview/Production deployment occurred.

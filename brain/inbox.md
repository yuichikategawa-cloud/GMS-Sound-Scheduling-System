# Agent Inbox

Use this as an append-only intake log for questions, requests, observations, and items that need the user's attention.

Do not delete entries. Add a date, source, status, and next step to each new item.

## Open items

## 2026-12-24 — Admin service-specific eligibility for automatic scheduling

- **Source:** User feature request and clarification in the 2026-12-24 conversation.
- **Request:** Add administrator-managed, per-servant, per-church, per-role allowed-service rules. Example: Vincent Luvian may serve as FOH at GMS Alam Sutera for Services 1, 2, 6, and 7 only.
- **Confirmed behavior:** Automatic schedule generation and automatic team grouping must respect the configured allowed services. A manual administrator assignment may override the restriction for that one assignment only; it must not change the saved rule or future automatic eligibility.
- **Previous status (superseded):** Open — requirements clarified; implementation plan presented; explicit implementation-plan approval remained outstanding.
- **2026-12-24 status update:** The user explicitly approved implementation. Work is active on `feat/service-specific-role-eligibility-2026-12-24`, branched from `develop` at `86393431c3d79ef6154242ecdd6bb9a9f58c1c91`.
- **Current status:** Implementation and test coverage in progress. The new migration is not installed in Staging; no Preview deployment, merge, Production migration, or Production deployment is authorized by this request.
- **Next step:** Finish code review and exact-head CI, then request approval at the appropriate Staging, Preview, and merge gates.

- **2026-12-24 progress update:** Draft PR #347 is open against `develop`. A frontend TypeScript role-indexing error found by the first exact-head run was corrected in commit `13e8bd14cfe99e83f9ec8fe98ff5352e007ce67c`. The first run's Deno and rollback-only Staging SQL checks passed; five exact-head workflows have restarted and are pending.
- **Current status:** Awaiting exact-head CI on the corrected commit. No Staging migration, Preview deployment, merge, or Production action has been performed.


## 2026-12-24 — Service-specific eligibility implementation review completed

- **Source:** GitHub PR #347, exact-head CI, and read-only Staging/Production compatibility checks.
- **Status:** Implementation and review complete on `feat/service-specific-role-eligibility-2026-12-24`; Draft PR #347 targets `develop` at base `86393431c3d79ef6154242ecdd6bb9a9f58c1c91`.
- Exact PR head `8d7bc05c5c829f9be9bbbcea628ab0ea807f2c3d` passed all five required workflows: Phase 1 full validation, Staging QA, Production branch validation, Monthly Smart Scheduler validation, and Modularity visual guardrails.
- Read-only compatibility checks found all seven dynamic migration anchors exactly once in both Staging and Production. The service eligibility table and RPC remain absent in both databases.
- The admin editor now fails closed when eligibility data is unavailable, monthly manual override candidates are labelled as assignment-scoped, and the SQL regression includes RLS/grant/RPC security assertions.
- **Next step:** owner review, then separate approval for the Staging migration. Preview and merge remain separate gates.
- **Not performed:** no Staging/Production migration, Preview deployment, PR merge, or Production deployment.


## 2026-12-24 — Preview QA: service eligibility card width and migration dependency

- **Source:** User-provided Preview screenshot.
- **Reported UI issue:** The expanded service-specific eligibility card occupied only one column of the servant detail grid instead of spanning the available width. The same screenshot showed `Rules not verified` with a missing-table schema-cache message.
- **Resolution:** The card's owning CSS rule now spans the full servant-detail grid. The browser visual fixture asserts its rendered width across the existing responsive viewport and light/dark theme matrix. All five required workflows passed on code/test head `2b46a573d8968a356d6cacff410510082466704e`, and the refreshed Preview for that exact SHA is READY.
- **Current status:** The full-width layout fix is deployed to Preview; owner visual confirmation is still needed. `Rules not verified` is expected because the feature migration has not been applied to Staging. Editing and saving remain safely disabled.
- **Next step:** Obtain explicit approval for the Staging-only feature migration before applying it. After migration, refresh/reload and verify the eligibility editor and scheduler integration end-to-end.
- **Not performed:** no Staging/Production migration, PR merge, or Production deployment.


## 2026-12-24 — Staging migration completed; Preview functional QA next

- **Source:** user approval and verified Supabase Staging migration/SQL results.
- **Status:** The service-specific eligibility migration is applied to `gms-sound-scheduling-staging`; migration history is aligned to repository version `20261224134234`. The focused rollback-only monthly scheduling regression passed with service-specific assertions enabled.
- **Security:** RLS and authenticated-read-only table grants verified; public invoker/private definer RPC split and authenticated-only execute grants verified; Production objects remain absent.
- **Next step:** Owner reloads the Preview, confirms the missing-table/schema-cache error is gone, and verifies the service eligibility editor can load and save a sample rule. Then request separate approval to merge PR #347.
- **Not performed:** PR merge, Production migration, Production deployment.


## 2026-12-24 — Service eligibility visual parity applied

- **Source:** User's reference image and explicit request to apply it.
- **Change:** The service eligibility card now follows the neighboring panels' semantic navy/light surface styling, stronger border, and 8px vertical spacing. Nested church and role surfaces use the same theme tokens; text remains legible in light and dark themes. All controls and scheduling behavior are unchanged.
- **Verification:** Playwright visual assertions and all five required workflows passed on code/test SHA `dca344fd9bbea26557d4a8027c546592475b5a52`.
- **Current status:** Feature branch PR #347 remains Draft and unmerged. The existing feature Preview deployment approval is being used only to refresh the Staging Preview, not Production.


## 2026-12-25 — Recurring-only eligibility migration applied to Staging

- **Source:** user's explicit Staging migration approval and verified Supabase action.
- **Migration:** `supabase/migrations/20261225020117_gms_recurring_only_service_eligibility.sql` applied successfully to `gms-sound-scheduling-staging`; recorded ledger version `20261225020117`.
- **Verified behavior:** saved service rules accept active recurring template names only. The monthly apply guard enforces the allow-list for template-backed, non-special services, but skips special/off-template schedule instances so they remain auto-assignable. Other hard assignment constraints remain active.
- **Regression:** the full rollback-only monthly plan SQL test ran successfully on Staging with the new assertions active. No synthetic test servants, templates, or schedules remained afterwards; the existing eligibility rule row count was unchanged.
- **Advisor follow-up:** RLS-initplan performance warning on the eligibility table read policy; separate remediation not included in the approved migration. Auth leaked-password protection also remains disabled.
- **Next step:** Preview refresh and functional QA are still separate from this migration approval. PR #347 remains Draft and unmerged; Production remains untouched.


## 2026-12-25 — Service-specific eligibility Production database rollout

- Source: user approval to apply both Production migrations; exact main-based release PR #348; Supabase Production/Staging ledgers and post-migration SQL verification.
- Code status: PR #348 merged into main at aafbced8c4e614407514bb78d6002f13ef5ccc49. Post-merge Production branch validation and Phase 1 CI passed on that exact commit.
- Database status: both service-eligibility migrations applied and verified in Production; Staging and Production both record canonical versions 20261224134234 and 20261225020117. Full crosswalk and execution-time ledger reconciliation are in brain/production_migration_ledger.md.
- Data API security: owner confirmed gms_internal and net are excluded from exposed schemas. The new eligibility table has RLS; only authenticated read is granted; authenticated direct write and anon read are denied. Private setter/public wrapper grants and monthly scheduling guards passed verification.
- Production deployment: not performed. It remains a separate approval gate for one intentional deployment tied to the exact main commit above.
- Current status: Production database rollout complete; Production application deployment pending owner authorization.
- Next step: obtain separate explicit Production deployment approval, then deploy exactly once for aafbced8c4e614407514bb78d6002f13ef5ccc49 and perform focused post-deployment smoke verification.


## 2026-12-25 — Service-specific eligibility Production deployment completed

- **Source:** explicit owner approval for one Production deployment, exact-commit GitHub checks, and Vercel deployment/build/post-deployment verification.
- **Deployment:** `dpl_HURytgSPkhba5ZKCfr8rHU2Dp83D` is `READY` on Production for `aafbced8c4e614407514bb78d6002f13ef5ccc49`. Production aliases are assigned; exact SHA deployment count is one.
- **Smoke checks:** Production alias app shell, web manifest, JS bundle, CSS bundle, Monthly Smart Scheduler chunk, and Servant Information Panel chunk returned HTTP 200. Vercel reported no runtime errors in the sampled 15-minute window.
- **Build note:** Vite emitted a non-blocking 501.95 kB main chunk warning; npm also emitted environment-config and esbuild install-script warnings. Build completed successfully.
- **Current status:** application deployment complete. A fresh human-authenticated Production login and key workflow check remains useful; the agent did not use or request user credentials.
- **Next step:** owner may sign in through the Production domain and confirm Admin dashboard/schedule loading and servant access. Do not create a second deployment for this release.


## 2026-12-25 — Production authenticated verification completed

- **Source:** owner confirmed after manual testing that Production login and workflow checks are okay.
- **Status:** the Production application deployment and owner-reported interactive verification are complete.
- **Next step:** none for this release. Do not create another deployment for the same release.


## 2026-12-30 — Servant Schedule visual redesign

- **Status:** UI implementation is in progress on `feat/servant-schedule-visual-redesign`.
- **Changed scope:** shared design tokens; personal summary, My Next, My Days carousel, upcoming assignments and dark-theme styles; accessible assignment count; focused style ownership expectation; design specification at `docs/design/SERVANT_SCHEDULE_DESIGN_SYSTEM.md`.
- **Next:** inspect exact diff, run focused Schedule/style ownership tests and frontend build, run exact-head required CI, and perform browser visual checks if an authorized browser/Preview is available.
- **External references:** the supplied X video URLs were not accessible to the web reader, so they have not been treated as inspected evidence. Use the accessible reference sites and the user's written principles; do not claim video-specific observations.
- **Approval gates:** do not merge to `develop` or deploy Preview/Production without separate explicit approval.



## 2026-12-30 — Servant Schedule redesign verification findings

- **Exact tested head:** `3bc66ed21826857d7c9648ad377ffbc8f6a7615f` (superseded by follow-up test updates; current head must be refreshed before relying on these results).
- **Passed:** frontend build/type-check, Monthly Smart Scheduler validation, Production branch validation, and Staging SQL regression source check.
- **Failed:** Staging QA style ownership tests (13 assertions tied to prior CSS literal values/selector formatting); Modularity browser smoke (10 mobile checks still require the legacy 48px My Days metric). Browser smoke covered 8 viewport widths from 320px to 1440px in light and dark themes and generated 24 screenshots.
- **Correction in progress:** update only obsolete test expectations to the new tokenized hierarchy and ensure the visual guardrail validates the approved shared metric token. Re-run exact-head CI before reporting readiness.
- **Not verified:** no successful browser visual smoke yet; no authenticated Preview visual QA. Do not merge or deploy Preview/Production.



## 2026-12-30 — Servant Schedule reference audit completed

- **Source:** user-provided website/library links, GitHub repositories, written usability principles, and uploaded dashboard screen recording; independent verification performed against accessible current pages.
- **Documentation:** full inventory and review results recorded in `docs/design/SERVANT_SCHEDULE_REFERENCE_AUDIT.md`; design spec now links the audit; key adopt/adapt/reject decisions added to `brain/decisions.md`.
- **Reviewed:** uploaded 9.47-second dashboard recording; current pages and representative catalogues/docs for Godly-related galleries, Neat Icons, Shotreel, Motion in Design, Modulify and its templates, WeDoFlow, Landdding, Wonderlist, The Internet Designs, CTA Gallery, AffectUI and its GitHub repository, NumberFlow, Grainient, Bencho, HorizonX, Transitions.dev and its repository, Arc UI, BoardUI, and `una/unslop-ui`.
- **Important limits:** the original X pages were not directly readable; the uploaded recording was inspected independently. One remembered X URL and the exact URL of another earlier X reference are unresolved. The legacy `godly.website` address could not be opened; current `godly.design` and `recent.design` destinations are recorded separately. “GitHub UI examples” was mentioned without a complete recoverable URL list; only the identifiable affectUI and una/unslop-ui repositories are marked reviewed.
- **Decision:** adopt hierarchy, spacing/type/token consistency, quiet data/status presentation, accessible interaction patterns, and systematic anti-noise review. Adapt relevant library patterns only. Reject new dependencies, wholesale templates, decorative shaders, and gratuitous motion.
- **Current status:** reference audit documentation complete. This does not certify implementation/CI/visual QA as complete. PR #361 remains Draft; no merge, Preview, or Production deployment has occurred or is authorized.



## 2026-12-30 — Latest CI review and typography-scope correction

- **Exact CI head reviewed:** `75e81b14ac9941e6c501a13af12b9ace4f26fc4e`.
- **Passing:** frontend build, monthly Smart Scheduler validation, Production branch validation, and Staging SQL regression source checks.
- **Failures found:** style-ownership test syntax error caused by over-escaped dark-theme selector strings; global typography architecture test caught changed pre-existing type token values; browser visual smoke still expected the superseded 48px mobile metric. Screenshot artifact inspected in light/dark at desktop and 390px mobile. Schedule summary is legible, but global token changes were broader than the requested feature.
- **Correction:** restored original global type token values and introduced feature-scoped `--type-schedule-metric-prominent: 28px`; My Days CSS now uses only this scoped token. Browser guardrail checks 28px at every viewport and retains the one-column mobile layout check. Repair style-test selector quoting and update ownership tests to the scoped token.
- **Next:** rerun exact-head CI, inspect any remaining style-ownership assertions, and examine the new screenshot artifact. Do not merge or deploy Preview/Production.


## 2026-12-30 — Schedule redesign final verification update

- **Verified head:** `9241194f7b4379a57385584880fbc8f18df2c52f` on `feat/servant-schedule-visual-redesign`; PR #361 remains open and Draft, base `develop`.
- **Decision:** retain the shared GMS type scale and existing global light/dark color values. Add only the feature-scoped `--type-schedule-metric-prominent: 28px` plus shared 4/8pt spacing, radius, elevation and focus tokens. Personal upcoming assignment titles use `--type-card-title` (18px desktop, 17px compact), supporting metadata uses `--type-body-small`, and My Next uses shared 18/16px heading and 21px date tokens. The 4px church rail remains a single restrained identity cue.
- **Architecture:** use shared `.type-heading` utility for display headings; no feature-local font-family declarations. Schedule CSS retains semantic token ownership and responsive 760px stacking. Assignment/scheduling business logic is unchanged.
- **CI:** exact-head workflows all passed — Production branch build; Staging QA (Deno tests, frontend, SQL source checks); Modularity visual guardrails/browser smoke; Phase 1 full validation (Deno, frontend, SQL staging); and Monthly Smart Scheduler validation. The isolated staging AI Worker deployment step was skipped by workflow configuration; no Preview or Production deployment was performed.
- **Visual QA:** inspected exact-head 1440x900 and 390x844 Schedule screenshots in light and dark themes. The automated browser suite also passed its 8 viewport widths (320, 360, 375, 390, 430, 768, 1024, 1440) across both themes, with 24 screenshots. Summary metric, card hierarchy, assignment titles, labels and touch actions remain readable.
- **Separate observation:** the shared fixed mobile bottom navigation visually overlays scrolling content on both Schedule and Availability screens. This is app-shell behaviour, not a Schedule-specific CSS defect; recorded as a separate cross-app follow-up rather than expanded in this feature PR.
- **Approval boundary:** PR remains Draft; no merge, Preview deployment, Production deployment, database change, migration, new dependency, or schedule logic change. Merge and Preview remain separate explicit approval gates.


<!-- Reconciliation of PR #353: the following original dated records are preserved verbatim as historical snapshots; status and pending gates reflect their original dates, not current state. Later records and verified current repository state take precedence. -->
## 2026-12-25 — Availability UI Production release completed

- **Source:** owner-approved PR #352 merge and separate approval for one Production deployment.
- **Release:** `main` commit `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`; Vercel deployment `dpl_6T7p7uC4E7GwLWsXdgW38b5xnPpy`, READY.
- **Feature:** visible bulk availability preview rows and independent recurring-restriction pagination.
- **CI:** all four required main-based candidate workflows passed on exact candidate head; post-merge Production branch validation and Phase 1 validation also passed on exact merge commit.
- **Database:** no migrations or database changes.
- **Preview policy:** `develop` remains the single standing Staging-backed Preview branch. No temporary release-branch Preview deployment or duplicated Staging variables were required.
- **Post-deployment:** root, manifest, and app/Availability/pagination/major lazy-loaded JS/CSS assets returned HTTP 200; Vercel runtime-error scan clean in the sampled window.
- **Human follow-up:** the owner may perform a focused Production UI check of bulk availability preview and recurring restriction pagination. No authenticated session was used by the agent.
- **Status:** deployment complete. Do not create a second Production deployment for this release.

## 2026-12-25 — Production monthly preview performance investigation

- **User-confirmed environment:** Production. Do not profile only the `develop` Preview and present that as the Production result; Staging/Production data differs.
- **Current production app SHA:** `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- **Finding:** the Generate button runs synchronous browser-side slot generation + baseline optimizer + shared-team grouping/application + optional second optimizer pass. It does not call AI or the database. Post-preview rendering also calculates manual candidate dropdowns.
- **Data snapshot:** 129 schedules, 204 assignments, 45 servants (43 active), 20 active templates, 3 locations, 285 explicit availability rows, 28 recurring rules, 0 active preferences and 0 pending requests (read-only Production aggregate query, 2026-12-25).
- **Unproven bottleneck candidates:** repeated constrained-first candidate rescans; repeated commitment/availability/preference scans; repeated workload scoring; a second optimizer pass after team seeding; manual-candidate option precomputation after preview; all-schedule/all-assignment dashboard load as future scale risk. These are hypotheses until timed.
- **Next step:** measure stage-by-stage wall-clock time and input sizes on Production-sized inputs before changing code. Keep metrics aggregate/count-based; avoid logging servant names or personal availability details.
- **No code/rule/data/config/deployment changes were made.**
- **Approval boundary:** implementation is not approved. Present the timing evidence and a rule-preserving implementation plan for explicit owner approval before changing the optimizer or UI.

## 2026-12-25 — Capture one Production monthly preview performance trace

- **Owner action required for exact runtime evidence:** on the authenticated Production app, open Edge/Chrome DevTools → Performance; set CPU throttling to `No throttling`; turn screenshots off; start recording only after the page is idle; click Generate monthly preview once using the same month/location/Assistant/team-pattern settings as the slow run; stop recording immediately after the preview is visible; export the trace JSON and attach it to this conversation.
- Include the selected month, locations, Assistant on/off and any team-pattern overrides in the message. Do not save/apply the generated plan just for profiling.
- The trace should identify the actual main-thread long task, candidate optimizer cost versus post-preview React render/candidate-options cost, garbage collection, and any layout/render overhead. DevTools capture is preferred before adding persistent instrumentation or deploying diagnostic code to Production.
- **Current status:** source and aggregate-data analysis complete; actual per-stage wall-clock durations not yet measured. Do not begin optimization or change rules based only on the source-level estimates above.

## 2026-12-25 — Production monthly preview trace analysed; availability index is first candidate

- **Trace result:** Production Generate click blocks the renderer for 23.411 seconds.
- **Measured profile hotspots:** approximately 10.149 seconds (43.3%) in availability status lookup/full-array filter; approximately 7.336 seconds (31.3%) in the optimizer's repeated constrained-first pending-position scan; approximately 1.443 seconds (6.2%) directly in getBlockReasons(); GC approximately 0.140 seconds (0.6%).
- **Important correction:** the Production availability array is approximately 3,099 rows on the captured date: 285 explicit rows plus 2,814 virtual rows materialized from 28 recurring rules over the two-year horizon. Earlier notes that counted only explicit rows + rule count understated the actual optimizer input.
- **Root cause candidate confirmed by profile/source mapping:** every status lookup filters the entire availability array even though it asks for one servant/date. The optimizer repeats those status lookups across remaining vacant positions and active servants.
- **Next preferred implementation candidate (not authorized or started):** add a per-optimizer-run servant/date index for availability, preserving all existing precedence and exceptions; verify identical optimizer output in deterministic regression fixtures. Only after that, consider reusable commitment indexes/affected-position recomputation.
- **Not first priority:** manual replacement dropdown precomputation is not prominent in this captured profile; Web Worker/progress UI improves responsiveness but should follow measured CPU reduction.
- **Approval boundary:** no code/rules/data/config/deployment changes have been made. Obtain explicit owner approval before creating an implementation branch/PR. Preserve every agreed scheduling rule.

## 2026-12-25 — First monthly-preview availability-index optimization implemented

- **Source:** owner-approved implementation scope, Draft PR #354, exact-head CI results.
- **Change:** nested availability index by servant/date now replaces repeated full availability-array filtering in monthly optimizer and candidate paths. Linear resolver remains the test/reference path. Shared team and manual candidate paths reuse one index per operation.
- **Regression coverage:** new availability-index equivalence tests compare indexed and linear results for recurring service scopes, explicit date precedence, exact-service date exceptions, Prefer Not, unknown/missing entries, and key ordering/isolation.
- **Verification:** all four exact-head workflows passed at `1b1b1ea5f2783ee8f598a3357214bffe502a8ec6`: Monthly Smart Scheduler validation (51823585216), Staging QA validation (51823585191), Production branch validation (51823585183), Phase 1 validation (51823585223).
- **Current status:** implementation and automated CI complete. Draft PR #354 is open against `develop`, base SHA `267cb2e1acc337996683be4067528fbe9833b748`. Merge not approved/performed; no Preview deploy or Production change/deployment.
- **Next step:** owner code review and explicit approval to merge into `develop`. Preview deployment remains separately gated.

## 2026-12-25 — Availability index merged; post-merge CI and Preview approval remain

- **Source:** owner merge approval and verified GitHub PR #354 merge.
- **Merged:** PR #354 squash-merged into `develop` as `efd71f98045b046c682e78979a4b825d3f0dbd4e`. The original feature head `1b1b1ea5f2783ee8f598a3357214bffe502a8ec6` passed all four pre-merge workflows.
- **Branch state:** `develop` points to the merge commit; `main` remains unchanged; completed feature branch no longer appears in the live branch listing.
- **Post-merge checks:** Staging QA, Production branch validation, Vercel protected Preview OIDC smoke test and Phase 1 push validation were launched for the merge commit. Their then-current status was pending/in progress.
- **Not performed:** no Preview deployment or Production change/deployment. Preview needs separate explicit owner approval.
- **Next step:** verify push-triggered CI for exact develop SHA; then request the separate Preview deployment authorization before deploying or refreshing Preview.

## 2026-12-25 — Post-merge develop CI complete for availability index

- **Source:** GitHub Actions runs on exact develop commit `efd71f98045b046c682e78979a4b825d3f0dbd4e`.
- **Result:** all push workflows passed: Staging QA (51824373235), Production branch validation (51824373265), protected Preview OIDC smoke test (51824373314), and Phase 1 full validation (51824373289). Exact-SHA frontend, Deno, SQL staging, source regression, Deno test and build checks passed.
- **Boundary:** protected Preview OIDC is a CI smoke test, not an application Preview deployment. No Preview or Production deployment was performed.
- **Next step:** get separate explicit approval for Preview deployment, deploy the exact validated `develop` SHA, and carry out authenticated QA plus a repeat Performance trace to measure the actual improvement.

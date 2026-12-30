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

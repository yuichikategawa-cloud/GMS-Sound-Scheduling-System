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


## 2026-12-24 — Special/one-off services excluded from recurring eligibility restrictions

- **Source:** User clarification.
- **Requirement:** The service-eligibility picker lists only active recurring service templates. Monthly Smart Scheduling may still auto-assign qualified servants to special/one-off services, but those instances do not inherit recurring FOH/Monitor/Assistant allow-lists. Other qualification, availability, and conflict checks remain active.
- **Implementation:** Picker now uses active templates only; legacy special-only names are filtered from the effective rule matrix when template data is verified; monthly slot objects carry `is_special`; optimizer and team grouping skip the recurring allow-list for special and off-template slots. Soft-limit behavior is unchanged.
- **Database:** Follow-up migration `20261224193000_gms_recurring_only_service_eligibility.sql` is authored but NOT applied. It validates saved rules against active templates and aligns the database plan-apply guard with the optimizer. Its live Staging anchors match exactly once.
- **Verification:** All five required workflows passed on `a1b8c770c21b784cb9424768cc46c7090744026c`, including 75-step Phase 1 Deno, rollback-only Staging SQL, and browser visual guardrails.
- **Next step:** Obtain separate approval for the follow-up Staging migration, then refresh Preview and verify the UI/assignment behavior. PR #347 remains Draft and unmerged.

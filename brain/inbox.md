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

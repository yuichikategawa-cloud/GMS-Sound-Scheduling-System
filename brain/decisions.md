# Decisions Log

Append new decisions with a date. Do not erase or silently rewrite earlier decisions. When a decision changes, preserve the prior entry and mark it as superseded.

## 2026-12-07 — AI agent coverage

- **Decision:** Build coordinated AI agents for all three areas: scheduling operations, monitoring/administration, and servant support.
- **Source:** User confirmed "All three" in this conversation.

## 2026-12-07 — Initial agent authority (superseded)

- **Previous decision:** Read-only. Agents may inspect, analyse, answer, and recommend; they may not change operational GMS data or configuration.
- **Source:** User initially selected option 1.
- **Status:** Superseded on 2026-12-07 by the more detailed development-authority decision below. Preserve this entry as history; do not apply it as the current permission model.

## 2026-12-07 — Supervised development authority and branch lifecycle

- **Decision:** AI agents may write and modify application code and the existing database in isolated feature branches and develop, within an approved feature/task scope.
- **Branch model:** main is Production-ready; develop is development-ready and used for Preview testing/deployment.
- **Feature branches:** At most one active AI feature branch at a time, tied to an approved feature or task.
- **Branch cap:** Maximum five active work branches. Count only branches with work currently in progress. Exclude the permanent main and develop branches and old inactive branches.
- **Urgent exception:** If an additional branch is urgently needed, stop and report the reason, proposed branch name, current active-work-branch count, and alternatives; wait for user approval before creating it.
- **Merge gate:** User approval is required before every merge, including merge into develop or main.
- **Deployment gates:** Explicit user approval is required before Preview deployment and before any Production release. Production changes remain protected.
- **Branch lifecycle:** Once the feature is approved for integration and the merge into develop has been approved and completed, remove that completed feature branch. This is the only narrow exception to the general never-delete rule.
- **Database boundary:** Use the existing GMS database/backend. No additional database or project. Never modify Production database without explicit approval.
- **Source:** User instruction in the interview, 2026-12-07.
- **Implementation:** brain/AGENTS.md and brain/me.md.

## 2026-12-07 — Planning-first feature approval and implementation quality

- **Decision:** Use option B. Before coding a requested feature or material UI/CSS change, agents must clarify the requirement, justify the need, inspect the application and check for existing or partial functionality, then present an implementation plan.
- **Approval gate:** Wait for the user's explicit approval of the plan before creating the feature branch or writing implementation code.
- **Clarification limit:** Ask no more than 10 clarification questions per feature request, one at a time; avoid questions that can be answered from the repository or existing records.
- **CSS and technical debt:** Fix root causes rather than relying on override stacking, specificity escalation, unnecessary !important, or other band-aid styling that leaves the underlying issue and creates technical debt.
- **Design consistency:** New pages and features should follow existing application standards, including typography/font family, card design, pagination, spacing, forms, and responsive behavior. Clarify before choosing when existing patterns are ambiguous or inconsistent.
- **Source:** User instruction in the interview, 2026-12-07.
- **Implementation:** brain/AGENTS.md, brain/me.md, and brain/facts.md.

## 2026-12-07 — Isolated documentation setup

- **Decision:** Create the brain workspace on agents/brain-bootstrap-2026-12-07, branched from develop.
- **Boundary:** No Production change, deployment, migration, merge, or database write is part of this setup.

## 2026-12-07 — Deployment efficiency and code review traceability

- **Decision:** Treat repetitive deployment preparation as a process-improvement priority. Build a repeatable, evidence-based readiness workflow that reuses checks while their evidence remains valid for the exact commit and environment, and reruns checks when relevant code, configuration, environment, or risk changes.
- **Decision:** Make code reviews easier to follow by attaching review comments to the relevant changed code lines (such as inline PR comments) and linking those exact locations/comments from the code-review or deployment-readiness report.
- **Clarification:** Do not add source-code comments solely as review markers; use inline review annotations or line-linked report references. Add permanent source comments only when they explain code behavior or intent.
- **Source:** User instruction in the interview, 2026-12-07.

## 2026-12-07 — Continuous execution without unnecessary prompts

- **Decision:** Once a task or feature plan has been authorized, agents should complete the consecutive steps already covered by that authorization without repeatedly asking the user to say "continue" or confirming every routine substep.
- **Progress updates:** Provide concise milestone updates during longer work. These updates are informational, not requests for permission.
- **Pause conditions:** Stop only at genuine approval gates, irreversible/destructive actions, material scope changes, critical ambiguity/blockers, access/authentication requirements, or tasks requiring human action.
- **Reason:** The user finds repeated "continue" prompts frustrating when the workflow is still in progress and no new decision is needed.
- **Source:** User instruction in the interview, 2026-12-07.
- **Implementation:** brain/AGENTS.md section "Continuous task execution and user interruptions".

## 2026-12-07 — Consolidated deployment-readiness reporting

- **Decision:** Default to one consolidated deployment-readiness report, not repeated small updates or reports.
- **Required contents:** Exact commit and target environment; checks passed; evidence reused and why it remains valid; new checks and results; code-review findings linked to relevant file/line/inline comments; outstanding issues and risks; required human actions and approvals; final READY or NOT READY recommendation.
- **Maximum split:** If one report would be too long or complex, use no more than three reports: (1) readiness and evidence; (2) review, risks, and blockers; (3) final human actions/approvals and readiness recommendation.
- **Progress communication:** Keep execution moving between milestones. Reports do not create additional approval gates.
- **Source:** User instruction in the interview, 2026-12-07.
- **Implementation:** brain/AGENTS.md Work discipline section and brain/me.md.

## 2026-12-07 — Combined develop-to-Production walkthrough

- **Decision:** Use the user's preferred complete path: approved feature work → develop → Preview deployment → authenticated testing → Production release candidate → approved promotion to main → Production deployment → post-release verification.
- **Release-history safeguard:** GMS main/develop intentionally diverge and Production has environment-specific files and migration history. Follow docs/release/RELEASE_PROCESS.md: identify the exact tested develop SHA, create the candidate from the current main baseline, and selectively port approved/tested changes using a release manifest. Do not wholesale merge develop into main or replace the main tree.
- **Approval gates:** Keep feature plan approval, develop merge approval, Preview deployment approval, main promotion approval, Production migration approval, and Production deployment approval distinct.
- **Walkthrough evidence:** Existing Draft PR #340 is being used as a validation-only walkthrough example. It remains Draft and must not be merged as part of this exercise. Human authenticated QA, Production backup/recovery confirmation, and final migration/recovery review remain outstanding.
- **Source:** User's workflow selection and read-only GitHub/Vercel/repository-document review, 2026-12-07.
- **Implementation:** brain/AGENTS.md release workflow and brain/facts.md.


## 2026-12-24 — Service-specific eligibility and assignment-scoped admin override

- **Confirmed requirement:** Service eligibility must be configurable per servant, church location, and sound role, and must be enforced by automatic monthly schedule generation and automatic serving-team grouping.
- **Confirmed override behavior:** An administrator may manually assign a servant to a service outside that servant's saved service eligibility when staffing requires it.
- **Override scope:** The exception applies only to the explicitly selected manual assignment. It must not modify, broaden, or erase the saved eligibility configuration. Future automatic schedule generation must continue enforcing the saved restriction.
- **Usability requirement:** The admin interface should clearly identify that the manual assignment is outside the saved service eligibility, so it is an intentional override rather than an invisible bypass.
- **Previous implementation status (superseded):** Requirements clarified; implementation plan presented on 2026-12-24. Application/database implementation had not yet been approved or started.
- **2026-12-24 status update:** The user approved implementation. Work is active on `feat/service-specific-role-eligibility-2026-12-24`; Staging migration, Preview deployment, and merge remain separate approval gates.
- **Source:** User clarification and explicit implementation approval in the 2026-12-24 conversation.


## 2026-12-24 — Approval and application of service eligibility migration to Staging

- **Decision:** The user explicitly approved applying `20261224134234_gms_servant_location_role_service_eligibility.sql` to the GMS Staging Supabase project.
- **Execution:** Applied only to `gms-sound-scheduling-staging` (`uurgomjrsvzfmcpsnitu`), verified RLS/grants/RPC security and the monthly-plan override enforcement, and passed the feature-enabled rollback-only Staging SQL regression.
- **History alignment:** The Staging migration history row was reconciled to the exact repository timestamp `20261224134234` to avoid future migration replay/drift.
- **Boundary:** This approval did not authorize merging PR #347, applying the migration to Production, or deploying Production. Those remain separate explicit approval gates.
- **Source:** User's explicit approval and verified Supabase Staging/Production operations, 2026-12-24.


## 2026-12-25 — Recurring-only eligibility migration applied to Staging

- **Decision/authorization:** the user explicitly approved applying only the follow-up recurring-only eligibility migration to Staging.
- **Applied migration:** `20261225020117_gms_recurring_only_service_eligibility.sql`, recorded under the same version in `supabase_migrations.schema_migrations`.
- **Behavior:** active recurring templates are the only services eligible for saved role allow-lists. Special and one-off services remain automatically assignable without inheriting those recurring allow-lists; all other role, availability, and conflict checks remain active. Monthly soft-limit semantics were unchanged.
- **Verification:** post-migration function markers are present; the rollback-only Staging SQL regression passed with its feature assertions active; test fixtures were rolled back; current eligibility row count and access grants are unchanged.
- **Boundaries:** no Preview deploy/refresh, PR merge, Production migration, or Production deployment was performed. Each remains a separate approval gate.
- **Follow-up note:** Supabase flagged an RLS-initplan performance warning on the existing eligibility table authenticated-read policy. Remediate separately; it was not changed by this migration.
- **Source:** user approval and Supabase Staging verification, 2026-12-25.


## 2026-12-25 — Durable Production migration ledger and canonical version alignment

- Decision: keep a durable, append-only Production migration ledger in brain/production_migration_ledger.md, and update it after each approved Production migration.
- Required record: repository migration filename and canonical version, source commit and file SHA, Staging and Production ledger versions/names, actual execution result, schema/security verification, and any migration-history reconciliation.
- Verification rule: after using a migration tool, inspect the remote migration ledger. Do not infer that the repository version was recorded from a successful SQL application result.
- Version mismatch rule: if a tool records an execution-time version rather than the canonical repository filename version, preserve that actual version in the audit record, verify the exact SQL is recorded, and reconcile only the exact matching ledger row with guarded uniqueness checks. Never rerun the schema migration solely to correct migration history. Stop on ambiguity or a pre-existing canonical version.
- Approval boundary: approval to apply Production migrations does not approve a Production application deployment. The exact deployment commit and one intentional deployment still require separate explicit approval.
- Source: user's explicit request to keep the Production migration ledger in the brain; verified Production migration execution and Supabase ledger reconciliation, 2026-12-25.

## 2026-12-25 — Use develop as the single standing Preview branch

- **Owner decision:** use `develop` as the one permanent Preview/QA branch, connected to Staging-only Preview environment variables.
- Temporary `release/*` branches are release snapshots for exact-SHA CI and review, not standing Preview branches.
- Do not copy the four Staging Preview variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, `VITE_GMS_AI_WORKER_URL`) to each temporary release branch.
- Reuse the existing verified `develop` Preview for feature-level functional QA; the exact main-based release candidate must independently pass its own candidate CI.
- Keep manual Preview deployments intentional and Git auto deployments disabled.
- **Source:** explicit owner approval in conversation, and release PR #352 / manifest, 2026-12-25.

## 2026-12-25 — One intentional Production deployment for Availability UI release

- **Decision/authorization:** owner explicitly approved one Production deployment tied to `main` commit `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- **Result:** one Vercel Production deployment `dpl_6T7p7uC4E7GwLWsXdgW38b5xnPpy` reached READY and received the Production aliases.
- This approval and execution did not authorize a database migration, environment/configuration change, or repeat deployment.
- **Source:** owner approval, PR #352 and Vercel deployment verification, 2026-12-25.

## 2026-12-25 — Preserve monthly scheduling semantics during performance work

- **Owner instruction:** The monthly preview is slow on Production. Explore performance improvements without compromising agreed scheduling rules. Ask the owner when behavior or trade-offs are not explicit; do not make assumptions.
- **Guardrail:** performance optimization must not silently change hard eligibility/conflict constraints, required-versus-optional role behavior, constrained-first position ordering, candidate tie-breakers, workload scoring weights, Prefer Not handling/acknowledgement, monthly soft-limit warning semantics, serving-team defaults/exceptions, special-service allow-list exemption, assignment-scoped admin override, or preservation/freeze behavior.
- **Preferred order:** (1) measure stage durations and input sizes; (2) optimize repeated data access using verified equivalence; (3) consider dependency-aware recalculation only with unchanged allocation results; (4) consider Web Worker/progress UI to preserve browser responsiveness.
- **Do not implement yet:** source inspection has identified likely repeated scans, but no timing evidence proves which hotspot dominates. No implementation or algorithm change is authorized by this record.
- **Validation requirement:** compare old and proposed allocation results on deterministic fixtures covering all current hard constraints, soft scoring, team grouping, existing assignments and special/override cases. Treat any unexplained output difference as a regression requiring owner review.
- **Source:** explicit owner instruction, Production performance investigation and source-level analysis, 2026-12-25.

## 2026-12-25 — Approve first measured monthly-preview optimization

- **Decision:** the user approved only the first measured optimization: create and reuse an availability index keyed by servant ID and service date.
- **Required invariant:** preserve the existing linear resolver's output exactly for the same source records and service scope. Preserve source ordering, recurring all/only/except scope behavior, explicit date precedence, exact-service exceptions, Prefer Not, and unknown/missing availability behavior.
- **Implementation limit:** do not change candidate ordering, role priority, workload weights, hard blockers, daily/consecutive-day/overlap/cross-church constraints, team grouping defaults/exceptions, special-service allow-list exemption, manual override scope, or preservation of existing/published/pending-request assignments.
- **Verification:** keep the linear lookup as reference; add deterministic equivalence tests; run monthly scheduler, Staging QA, Production branch validation, and Phase 1 exact-head CI. Any unexplained output difference is a regression.
- **Status:** implementation is on Draft PR #354 at exact head `1b1b1ea5f2783ee8f598a3357214bffe502a8ec6`, targeting `develop` base `267cb2e1acc337996683be4067528fbe9833b748`; all four exact-head workflows passed. This approval does not authorize PR merge, Preview deployment, or Production deployment.
- **Next decision gate:** owner review and explicit merge approval. Preview deployment and Production release remain separate gates.
- **Source:** user's explicit implementation approval and PR #354 exact-head CI, 2026-12-25.

## 2026-12-25 — Merge of monthly availability index approved and completed

- **Decision/action:** the user approved merging PR #354 into `develop`; the PR was squash-merged at `efd71f98045b046c682e78979a4b825d3f0dbd4e`.
- **Scope preserved:** only the approved availability lookup index and its tests/CI wiring were merged. No scheduling priorities, scoring weights, hard constraints, team rules, manual override scope or assignment preservation behavior were changed.
- **Separate gates remain:** this merge approval does not authorize Preview deployment or Production promotion/deployment. Do not refresh/deploy Preview without explicit approval.
- **Source:** user's merge approval and verified GitHub PR/branch state, 2026-12-25.

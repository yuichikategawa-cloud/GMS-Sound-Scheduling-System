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


## 2026-12-30 — GMS motion and typography system

- **Decision:** Adopt Motion (pinned to `motion@15.0.3`) as GMS's React animation engine and NumberFlow (pinned to `@number-flow/react@0.6.2`) for meaningful numeric changes.
- **Motion usage:** Load DOM animation features lazily via `LazyMotion` and `motion/react-m`; configure `MotionConfig reducedMotion="user"`. Use Motion for small stateful panel/layout transitions and use the shared easing `cubic-bezier(0.22, 1, 0.36, 1)`. Keep the standard panel transition near 180ms. CSS interaction feedback should remain in the 140ms range.
- **Accessibility and safety:** Honor OS/user reduced-motion preferences, avoid continuous decorative motion, and never delay or alter scheduling calculations, assignment validation, Save, Publish, database mutations, or other important actions to complete an animation.
- **Numeric motion:** Use NumberFlow for meaningful dashboard counts and percentages (for example, upcoming serving days, coverage, and assignment overview counts). Do not animate arbitrary numbers or values that are not changing.
- **Deferred library choices:** dnd-kit is deferred until a defined drag-and-drop workflow is approved; affectUI is relevant only if GMS adds a dedicated agent-activity/trace UI; Magic UI and Animate UI are not introduced as a second component system (no React 19 upgrade); Liquid Glass React is not used for core UI because the aesthetic and partial browser support add little value; Bézier Easing is not a dependency because native CSS/Motion easing is sufficient; React Bits is deferred as decorative and its licensing must be reviewed before commercial use.
- **Typography system:** DM Sans is the global body/control/navigation font; Manrope is used for primary h1/h2 headings; the Auth welcome signature typeface remains a deliberate decorative exception. Shared type tokens define app title (23/19px), page title (20/18px), panel title (18/16px), body/secondary body (14/13px), button (12px), compact (11px), and micro (10px). Individual features may use semantic sizes for card titles, metrics, role labels and dense tables, but must not introduce another font family or arbitrary page-title scale.
- **Implementation status:** First adoption and typography consistency work is on `feat/gms-motion-and-typography-2026-12-30`, based on `64fb90a9e31e2ae1eac006e2ef048991947c3650`. Tests, Draft PR review, Preview and visual QA remain separate milestones. No Preview deployment, merge or Production change is authorized by this decision.
- **Source:** User's explicit approval and repository audit, 2026-12-30 (Asia/Jakarta).


## 2026-12-29 — Date correction and implementation approval boundary

- **Correction:** the headings dated `2026-12-30` immediately above were entered one day ahead of the system date. Their intended record date is `2026-12-29`; preserve the original append-only entries and treat this note as the date correction.
- **Approval boundary reaffirmed:** implementation and source validation are approved; Preview deployment, PR merge into `develop`, and any Production action remain separate approval gates.
- **Source:** repository activity and system date, 2026-12-29 (Asia/Jakarta).


## 2026-12-30 — Servant Schedule visual design system

- **Decision:** Redesign the servant-facing Schedule summary and upcoming-assignment surfaces around a strict 4/8pt spacing scale (4/8/12/16/24/32/48px), shared semantic surface/radius/elevation tokens, DM Sans body and Manrope heading ownership, and restrained Lucide iconography.
- **UX rules:** Prefer explicit labels, clear action mapping, immediate feedback, visible disabled states with reasons, meaningful grouping, and reduced decorative noise. Preserve existing month navigation and all scheduling/request behavior.
- **Scope:** servant-facing Schedule page; responsive desktop and mobile. No scheduling logic, assignment algorithms, persistence, database, migrations, security, dependency, or Production changes.
- **Implementation branch:** `feat/servant-schedule-visual-redesign`, based on `develop` at task start. Implementation/CI does not authorize merge or Preview deployment; each remains a separate owner approval gate.
- **Specification:** `docs/design/SERVANT_SCHEDULE_DESIGN_SYSTEM.md`.
- **Source:** user's explicit approval and design requirements, repository audit, 2026-12-30 (Asia/Jakarta).



## 2026-12-30 — Servant Schedule reference audit

- **Decision:** Use the uploaded “Unslopping a vibecoded dashboard” recording, BoardUI, Arc UI, The Internet Designs, and the `una/unslop-ui` checklist as high-priority evidence for hierarchy, data density, primitives, and visual-noise review. Use AffectUI only for relevant status/approval patterns, and Bencho/Transitions.dev/NumberFlow only for restrained, purposeful interaction references.
- **Adapt:** Take structure and interaction patterns, not wholesale source code or third-party design systems. Keep the current GMS font ownership, Lucide icon family, semantic tokens, existing motion stack, and 4/8pt rhythm.
- **Reject:** decorative shader backgrounds, gradients/glows without meaning, marketing-style urgency, gratuitous animation, competing icon families, wholesale templates, and new dependencies without a specific measured benefit.
- **Scope:** reference audit only; no scheduling behavior or production changes. No dependency was installed and no third-party code or paid asset was copied.
- **Documentation:** `docs/design/SERVANT_SCHEDULE_REFERENCE_AUDIT.md` (full source inventory, link corrections, review limits, and decisions); linked from `docs/design/SERVANT_SCHEDULE_DESIGN_SYSTEM.md`.
- **Unresolved evidence:** X pages did not expose readable post content to the web reader. The uploaded recording was inspected directly; one retained X URL and the exact URL for another previously shared X reference remain unverified. The legacy `godly.website` destination is ambiguous; do not treat it as the same URL as `godly.design`.



## 2026-12-30 — Preserve global typography during Schedule refinement

- **Correction:** Restored the established global typography values (app title 23/19px, page title 20/18px, card compact 17px, role compact 15px, metric 21/25px, button 12px, compact 11px). The Schedule summary's 28px number now uses the dedicated `--type-schedule-metric-prominent` token.
- **Reason:** A servant-facing Schedule refinement must not silently resize navigation, page headings, buttons, role labels, or other application features. Maintain the existing type hierarchy globally and scope the one intentional metric emphasis to Schedule.
- **Verification:** Update shared typography and style-ownership expectations, plus the browser smoke check, to assert the scoped 28px Schedule metric at desktop and mobile sizes.


## 2026-12-30 — Schedule redesign final verification update

- **Verified head:** `9241194f7b4379a57385584880fbc8f18df2c52f` on `feat/servant-schedule-visual-redesign`; PR #361 remains open and Draft, base `develop`.
- **Decision:** retain the shared GMS type scale and existing global light/dark color values. Add only the feature-scoped `--type-schedule-metric-prominent: 28px` plus shared 4/8pt spacing, radius, elevation and focus tokens. Personal upcoming assignment titles use `--type-card-title` (18px desktop, 17px compact), supporting metadata uses `--type-body-small`, and My Next uses shared 18/16px heading and 21px date tokens. The 4px church rail remains a single restrained identity cue.
- **Architecture:** use shared `.type-heading` utility for display headings; no feature-local font-family declarations. Schedule CSS retains semantic token ownership and responsive 760px stacking. Assignment/scheduling business logic is unchanged.
- **CI:** exact-head workflows all passed — Production branch build; Staging QA (Deno tests, frontend, SQL source checks); Modularity visual guardrails/browser smoke; Phase 1 full validation (Deno, frontend, SQL staging); and Monthly Smart Scheduler validation. The isolated staging AI Worker deployment step was skipped by workflow configuration; no Preview or Production deployment was performed.
- **Visual QA:** inspected exact-head 1440x900 and 390x844 Schedule screenshots in light and dark themes. The automated browser suite also passed its 8 viewport widths (320, 360, 375, 390, 430, 768, 1024, 1440) across both themes, with 24 screenshots. Summary metric, card hierarchy, assignment titles, labels and touch actions remain readable.
- **Separate observation:** the shared fixed mobile bottom navigation visually overlays scrolling content on both Schedule and Availability screens. This is app-shell behaviour, not a Schedule-specific CSS defect; recorded as a separate cross-app follow-up rather than expanded in this feature PR.
- **Approval boundary:** PR remains Draft; no merge, Preview deployment, Production deployment, database change, migration, new dependency, or schedule logic change. Merge and Preview remain separate explicit approval gates.


<!-- Reconciliation of PR #353: the following original dated records are preserved verbatim as historical snapshots; status and pending gates reflect their original dates, not current state. Later records and verified current repository state take precedence. -->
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

## 2026-12-30 — Owner-approved compact request footer reference

- **Decision:** owner visually approved the corrected PR #365 Preview as a reference for similar request cards. Preserve compact hierarchy: status 11px, action 12px/600, 8px spacing, minimum 44px action target, restrained semantic danger secondary action, semantic light/dark colors and natural wrapping. Preserve request callbacks and approval eligibility.
- **Release compatibility:** release lacked develop typography/spacing tokens; use matching fallback values where needed rather than stacking overrides or importing unrelated design changes. Verify token availability and computed styles before claiming visual QA.
- **Evidence:** approved head `b119a1e2aceb9289e39ec3a488ff0d38bf8cdd06`, Preview `dpl_9FamHVTKcLTS9RXUDEyZcxNCicS8` READY, four exact-head CI workflows passed. Owner approved design and merge; squash merge into main `ba6b6035d1579959951dda86b915c57d57a6744c`; all three changed file blobs verified identical. Both post-merge workflows passed (52781039643 and 52781039482). Independent full viewport/theme browser QA remains unverified. VAPID Preview configuration remains unresolved.
- **Gate:** no Production deployment or database modification authorized. Reconcile emergency release styling into develop through separately reviewed work; do not overwrite newer design-system ownership.

## 2026-12-30 — Owner-approved refined hybrid UI and motion direction

- **Decision:** Option C: Linear-inspired clarity and Apple-inspired solid raised selection, restrained surfaces and native-feeling interaction. Functionality, accessibility and consistency precede visual polish. Preserve existing DM Sans/Manrope, shared semantic tokens, responsive wrapping, and 44px touch targets. Avoid full Liquid Glass in data-heavy forms and tables; selective translucency in floating UI is a future evaluation, not approval to implement.
- **Motion:** reuse shared fast (140ms) and panel (180ms) durations and standard easing where appropriate. Approved illustrative targets: press 100ms at 98% scale; hover/focus about 150ms; selection 200ms; section entrance 160ms with at most 3px movement; expandable details and dialogs 220ms; menus 150ms; mobile selection 200ms; metrics 300ms. These are flexible targets, not new global tokens. Respect reduced motion; no delayed access, gratuitous movement or new dependencies. Sliding indicators only with predictable geometry; wrapping controls retain simple transitions. Preserve keyboard focus and actual save/error semantics.
- **Additional references (README-level review, not installed):** https://github.com/flohoeller/affectui (components); https://github.com/Nutlope/hallmark (quality gates); https://github.com/emilkowalski/skills (motion); https://github.com/LeoStehlik/no-slop-ui (dashboard/forms); https://github.com/adeline-ai/moodboard-first (art direction); https://github.com/pbakaus/impeccable (critique); https://github.com/anthropics/skills (repeatable workflows); https://github.com/nextlevelbuilder/ui-ux-pro-max-skill (UX); https://github.com/prathameshagrawal/design-anti-slop (structural audit); https://github.com/Leonxlnx/taste-skill (layout/browser review). Adapt patterns to GMS rather than import themes or install skills automatically.
- **Implementation:** PR #372 AV-01/02 uses solid selected mode and shared tokens, reduced-motion-aware state transitions. Typography regression corrected by testing each control's shared button token directly. Browser QA and exact-head CI remain pending; sliding indicator and section entrance are not implemented. No merge, deployment or database change authorized.

## 2026-12-30 — AV-03 refined form focus approved

- Owner approved option B: shared fast (140ms) easing for border and focus-ring feedback, no translation, scaling or layout movement. Keep focus visible with reduced motion; native controls and checkbox interactions remain intact. PR #373 implements scoped CSS and regression coverage; computed visual QA and CI pending. No deployment or database modification authorized.


## 2026-12-31 — Preview isolation and AV-04 record hierarchy

- Owner approved default Preview isolation to Staging and explicitly declined a replacement deployment. Vercel accepted Preview-only Staging URL, active legacy anon key and develop AI Worker URL. VAPID remains unresolved; existing deployments retain their original configuration. Do not mutate data using the old Preview. Production settings and database records remain untouched.
- Future Preview builds must reject a non-Staging database destination; build guard and verification remain pending. AV-04 first pass uses shared record spacing, typography and semantic status colors; preserve existing row structure and action callbacks. Visual example is illustrative; browser verification remains pending.


## 2026-12-31 — Owner-approved destructive action standard

- Across GMS, inline delete/remove/decline actions use restrained semantic danger text or icons, transparent default background and subtle danger tint on hover. Reversible archive and cancel remain neutral; solid danger is reserved for final irreversible confirmation. Use shared theme tokens, minimum 44px targets, visible keyboard focus, shared fast 140ms transitions and reduced-motion support. Preserve permissions, callbacks and existing confirmation semantics.
- AV-04 applies the standard to the shared Availability delete class; retains existing mobile full-width labeled action until layout verification. No new deployment, merge or database change. Broader cross-feature audit and computed browser QA pending.


## 2026-12-31 — AV-05 scalable bulk preview

- Owner approved grouped expandable summary with content-sized nonwrapping desktop status columns and stacked mobile summaries. Use task-first density, shared semantic tokens and native disclosure; group by date or servant according to entry mode. All generated records and all conflicts must remain inspectable; original save callback and conflict gate unchanged. First implementation uses native details and CSS subgrid; summary metrics and conflict filters from illustrative concept remain follow-ups. Verify CI, large fixtures and computed responsive styles before release.

- AV-05 refinement: actual bulk preview generates one selected status per batch; mixed-status mockup was illustrative only. Keep counts derived from rows, add distinct servant/date totals, bounded expandable complete conflict review and container-aware responsive summary. Prior exact-head five CI workflows passed; new head verification pending. No changes to bulk generation or saving.

- Owner approved AV-06 responsive compact rule layout, two informational icons (repeat and calendar range) for recurring restrictions, one meaningful icon for serving preferences, and custom Option 2 Chapel outline as shared church identity direction. Use shared typography, semantic colors, 44px actions, quiet dividers, no new dependencies; retain geographic map pin for geographic meaning. First implementation scopes Chapel to availability eligibility; Service Setup exact icon and broader audit pending. Notes remain inspectable. No scheduling rule changes or deployment.

- AV-06 exact head b1a6f7f7 passed all five CI workflows. Follow-up: independent ten-record serving preference pagination using shared controls, clamp after deletion/filter changes, reset on all three filter actions; preserve complete counts and underlying filtering. New head CI and browser verification pending.

- AV-07 first pass: source audit identified 32px pagination buttons and 34px page input, plus hardcoded conflict warning light/dark colors. Use 44px targets, wrapping page jump, semantic danger colors and shared type/spacing. Browser verification pending; do not claim visual completion from source checks alone.

- Owner-approved Preview isolation build guard: Vite build checks effective VITE_SUPABASE_URL (loadEnv, process environment precedence) when VERCEL_ENV=preview; exact Staging URL required, missing/other URL fails closed. Local and Production builds unchanged. No deployment initiated. Guard does not retroactively protect existing deployments or validate key/VAPID; verify Vercel system environment exposure before new Preview.

- Church icon audit located original local ChurchServiceIcon in ScheduleWorkspace.tsx, with explicit architecture test. Consolidated Service setup to the owner-approved Option 2 shared ChapelIcon already used in Availability; updated exact regression assertion. Existing MapPin in ActionDialog remains pending semantic audit. No navigation behavior changes or deployment.

- SS-01 owner approved refined Option B v3: previous/up, next/down, 32×76 visible capsule within 44×88 control group, individual 44px targets, 16px chevrons, 3×12/3×3 position dots, bounded five-dot window, shared 28px metric. Swipe confined to navigation region to allow normal page scrolling elsewhere; verify real touch behavior and reduced motion in browser. Same active PR to respect single active branch; no deployment or scheduling changes.

- SS-02 refinement: next-serving service rows use shared typography, spacing, semantic surfaces, aligned role metadata and Chapel icon for church identity; retain next-date grouping and role text. Browser verification pending.

- Owner approved inclusive GMS design: balanced default typography (proposed app24/page22/panel20/section18/card18/body16/secondary14/button14/label14/schedule metric32), independent larger text, enhanced contrast, reduced motion preferences; default WCAG 2.2 AA target, 44px controls, 200% text resize and 320px reflow, both themes. Audit shared token consumers before changing global sizes; no local override stacking. Prefer existing browser-local settings persistence before DB changes. Owner approved SS-02 Option B personal schedule pass: date tile, full date and assignment count, Chapel church identity, flat service rows, explicit role, 4px rail. Update obsolete source assertions to enforce new approved design rather than old hardcoded overrides; retain ownership and scheduling assertions. Browser verification pending.

- Accessibility settings initial implementation: native modal accessible from desktop header and mobile More, independent browser-local preferences, shared token overrides for larger text and contrast, reduced-motion token overrides. This is a first pass, not full compliance: audit hardcoded font sizes, non-token motion including NumberFlow, focus restoration, responsive reflow, and default balanced scale before release.

- Owner requested neutral personalization icon for accessibility preferences. Use Lucide SlidersHorizontal and visible Display preferences wording on desktop/mobile and dialog; preserve accessible names and all preference functionality. No new dependency.

- Inclusive balanced default token scale implemented: app24/page22/panel20/section18/card18/body16/secondary14/button14/label14/schedule metric32, compact variants adjusted, light secondary text darkened. NumberFlow observes device and OS reduced motion; carousel CSS disables motion for explicit preference. Legacy fixed sizes and full responsive/contrast audit remain pending; no compliance claim.

- Reconcile source and computed-style typography assertions with approved inclusive scale; preserve all browser matrix, overflow, alignment and ownership checks. Previous visual run produced 24 screenshots but failed old size expectations; fresh verification required.

- SS-03 initial implementation: separate date and service title, Chapel church identity, explicit role emphasis, 44px request actions, wrapping desktop/mobile layout and readable cutoff note. Remove repeated trailing assignment layout overrides from workspace CSS. Preserve request callbacks, cutoff, eligibility and confirmation wording. Visual QA pending.

- Owner approved concise Upcoming assignments heading, count beneath heading and neutral information icon instead of persistent policy paragraph. Implement native collapsed details disclosure, 44px summary, visible focus, in-flow wrapping policy text; retain visible closed-window deadline and all existing rules. No new dependency.

- SS-04 first pass: weekly and monthly calendar date headers use semantic muted surfaces, primary/secondary text, shared card/body type, 4px accent rail, no gradient or local shadow. Monthly header inherits both themes from tokens. Updated legacy visual assertions to require semantic styles, preserve ownership and responsive checks. Category colors and scheduling behavior unchanged. Fresh CI and computed-style review pending.

- Owner approved Option D unified timeline calendar: date tile from personal schedule, separate chronological start/end time column, category markers plus labels, neutral service rows. First pass retains all role grids, coverage, church tabs and conflict warnings; no new interaction or scheduling behavior. Scoped legacy category override is transitional pending cascade consolidation. CI and real browser QA required.

- Owner approved refined role icons (FOH SlidersHorizontal, Monitor Headphones, Assistant Users), neutral 16px Lucide 1.75 stroke, text retained, shared within Servant Schedule. Owner authorized exactly one isolated Preview after full page revamp and verification; no intermediate deployments or Production/DB changes.

- SS-05 first pass: preference token overrides moved to canonical tokens.css, strengthened light focus outline color, replaced display:contents on native assignment disclosure with explicit in-flow layout to retain native semantics. No scheduling changes. Browser focus/reflow checks pending.

- SS-05 follow-up: Display preferences desktop trigger 44px minimum, explicit keyboard focus indicators, mobile More trigger focused before opening native dialog for restoration, Escape routed through controlled close, long preference copy wraps. Actual keyboard/mobile verification pending.

- SS-06: extracted shared ServingRoleIcon component, standardized Chapel stroke at 1.75 and decorative SVG focusability, reused Chapel for Church in action dialog. Verified source admin guards on daily and per-service coverage. No changes to callbacks or permissions.


## 2026-12-31 — Owner-approved published calendar and assignment metadata refinement

- Upcoming assignments Option A: remove redundant Your role label, retain role icon and text, separate time and role with semantic border and spacing; preserve request actions and cutoff rules.
- Published schedules Option C: servant-only focused week selector, compact date ranges, service counts, previous/next controls and existing unified daily timeline; retain monthly view, filters, export and admin calendar. First implementation uses wrapping week controls; visual fidelity, keyboard navigation and responsive checks remain pending.
- Owner authorized one new Staging-isolated Preview after both refinements and verification. No Production or database changes. Do not deploy until exact-head CI passes; do not duplicate an existing deployment.


## 2027-01-02 — Inbox redesign accepted

User accepted all final visual and unread-count verification checks on Staging candidate `2c59b2e76d527d0bb0c530c03f3fd12e8f7c6bb1` (all five CI workflows passed). Freeze Inbox and previously accepted Schedule unless a user-reported regression requires reopening. Shared grouped history drives servant unread counts and card read states; desktop preferences span content and action columns. No merge or Production deployment authorized. Continue with the next menu audit.

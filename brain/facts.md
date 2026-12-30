# Verified Facts

Only add facts with a date and a source or basis. Keep reported, inferred, and unverified information clearly labelled. Preserve earlier entries when a decision changes; mark them as superseded.

## 2026-12-07 — Initial agent scope

- **Status:** confirmed by the user in this conversation.
- The user wants AI agents covering all three areas: scheduling operations, system monitoring and administration, and servant support.

## 2026-12-07 — Initial read-only permission selection (superseded)

- **Status:** later superseded by the user's more detailed development-permission instruction dated 2026-12-07.
- The user initially selected read-only agents. The updated authority model is recorded below and in `brain/AGENTS.md`.

## 2026-12-07 — User's governance role

- **Status:** confirmed by the user in the interview.
- The user supervises and manages the AI agents, sets application-development direction, and is the final decision-maker for feature and Preview/Production deployment approvals.
- The user also performs human steps that agents cannot do, following detailed instructions, and acts as the QA tester using complete, specific checklists.
- Agents must avoid unauthorized, unnecessary, circular, and repetitive work.

## 2026-12-07 — Communication preferences

- **Status:** confirmed by the user in the interview.
- Use English by default.
- Keep messages concise but sufficiently detailed, using easy-to-understand words.
- Periodically ask whether the communication style is clear and useful. The user may also provide feedback at any time when explanations are difficult to understand.

## 2026-12-07 — Development and product goals

- **Status:** confirmed by the user in the interview.
- The user wants to reduce their workload, improve development quality, prevent agent mistakes, speed up delivery, and improve system reliability.
- The user wants clearly defined working conditions and a repeatable software-development cycle. Test scope should be proportionate to the change and its risk, rather than repeatedly running aggressive checks across all features when they are not needed.
- The application should be stable, reliable, easy to use, and provide servants with an enjoyable experience.

## 2026-12-07 — Updated agent development authority

- **Status:** confirmed by the user's explicit instruction in this interview.
- AI agents may write and modify application code and the existing database in isolated feature branches and develop.
- main is the Production-ready release branch. develop is the development-ready release branch used for Preview testing/deployment.
- The user must approve merges, Preview deployments, and Production releases. Production modifications/releases require explicit approval.
- Only one active AI feature branch may exist at a time.
- The maximum of five active work branches counts only branches with work currently in progress. The permanent main and develop branches and old inactive branches are excluded.
- If an additional branch is urgently required, agents must stop and report the reason and active-work-branch count before creating it.
- After the approved merge into develop, the completed AI feature branch is to be removed as the stated branch-lifecycle exception. No other deletion is allowed without explicit approval.
- **Source:** user instruction in the interview, 2026-12-07.

## 2026-12-07 — Feature approval and implementation quality

- **Status:** confirmed by the user in the interview.
- Use option B: before coding a feature, agents must clarify what is needed, justify the feature, check whether it already exists, inspect current implementation, present a plan, and wait for explicit user approval.
- Ask no more than 10 clarification questions per feature request.
- Avoid CSS or application changes that merely override existing values as a band-aid and create technical debt. Investigate and fix the underlying cause.
- New pages and features should follow the existing application's visual and interaction patterns unless the user directs otherwise.
- **Source:** user instruction in the interview, 2026-12-07.

## 2026-12-07 — Deployment preparation and code review pain points

- **Status:** confirmed by the user in the interview.
- The user finds unnecessarily long deployment preparation that repeats the same checks each cycle frustrating.
- The user wants clearer code reviews, with comments attached to the relevant changed code and references to those comments/lines in deployment-readiness or code-review reports.
- **Source:** user instruction in the interview, 2026-12-07.

## 2026-12-07 — Task continuity and interruption preference

- **Status:** confirmed by the user in the interview.
- The user is frustrated when agents ask for "continue" after each step while the same authorized task is still progressing.
- Agents should complete consecutive steps already covered by the user's authorization without unnecessary intermediate prompts.
- Agents should send concise milestone updates but pause only at genuine approval gates, critical blockers, material scope changes, irreversible actions, access/authentication requirements, or required human actions.
- **Source:** user instruction in the interview, 2026-12-07.

## 2026-12-07 — Deployment-readiness report preference

- **Status:** confirmed by the user in the interview.
- Default to one consolidated deployment-readiness report that includes exact commit/environment, passed checks and reused evidence, new checks/results, code-review references, outstanding risks/issues, required human actions/approvals, and a final READY or NOT READY recommendation.
- If the report is too long or complex, split into no more than three reports.
- **Source:** user instruction in the interview, 2026-12-07.

## 2026-12-07 — Combined develop-to-Production workflow

- **Status:** confirmed by the user in the interview.
- The user wants one end-to-end workflow combining develop, Preview deployment and testing, Production release preparation, main promotion, Production deployment, and post-release verification.
- The intended sequence is: approved feature work → develop → approved Preview deployment → authenticated testing → Production release candidate → user-approved main promotion → user-approved Production deployment → post-release verification.
- GMS main and develop have intentionally divergent histories and Production-only artifacts. The existing release process builds a candidate from current main and selectively ports approved/tested changes from a recorded develop SHA using a release manifest. Do not wholesale-merge the complete develop branch/tree into main.
- **Source:** user instruction and repository review, 2026-12-07.
- **Repository evidence:** docs/release/RELEASE_PROCESS.md; docs/IMPLEMENTATION_AND_RELEASE_RULES.md; docs/release/PRODUCTION_STAGING_PARITY_REFERENCE_2026-11-26.md.

## 2026-12-07 — GMS deployment walkthrough baseline

- **Status:** verified from connected GitHub and Vercel records; authenticated QA remains unverified.
- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`.
- main SHA: `15edd1d9fb5c799247616a0521258e34c9d67101`.
- develop SHA: `3802e24ddce1bdecf11b5bea69997ab6cef0c356`.
- Draft PR #340 uses candidate branch `release/2026-12-04`, head SHA `c461dfbb67858c2efc073f5815f18c1c4223601a`, targeting main. It remains open and Draft.
- Four exact-SHA GitHub workflows completed successfully on the candidate on 2026-12-04: Production branch validation, Monthly Smart Scheduler validation, Staging QA validation, and Phase 1 full test set. One isolated Staging AI Worker check was skipped by its workflow condition; do not count it as a pass.
- Vercel deployment `dpl_8uaiS6D9pkUEn4xTnW4WNxLC3D9t` for that exact SHA is currently reported READY and uses branch-scoped Preview-only Staging variables for the release branch.
- At the time of the initial baseline review, authenticated Preview functional QA, Production backup/restore confirmation, and final migration/recovery review were outstanding. Authenticated QA was subsequently reported complete by the user below; the backup and migration/recovery gates remain open.
- No merge or Production deployment was performed during this walkthrough.

## 2026-12-07 — Staging QA accounts for deployment walkthrough

- **Status:** confirmed by the user's direct answer to the request for designated Staging QA accounts; individual account access and test data have not yet been independently verified.
- Administrator account: `admin`.
- Servant accounts: `michaeljames` and `mike1234`.
- Use these identities only for the authenticated Preview QA against the Staging-backed candidate. Do not record or request passwords in the brain files.
- **Source:** user confirmation in chat, 2026-12-07.


## 2026-12-07 — Authenticated Preview QA result

- **Status:** user-reported human QA pass; not independently reproduced by the agent.
- The user confirmed that all three QA testing accounts worked as intended and that all features included in their QA exercise worked as expected.
- The three accounts were the administrator `admin` and servants `michaeljames` and `mike1234`.
- This closes the authenticated Preview QA gate based on the user's test and acceptance. The user did not provide an itemized per-test result or screenshots, so do not invent separate evidence for individual test cases.
- This result does not close the separate Production backup/restore, migration/recovery, or final code-review gates.
- **Source:** user's direct confirmation in chat, 2026-12-07.


## 2026-12-07 — Current read-only release-gate recheck

- **Status:** verified through connected Supabase and GitHub reads on 2026-12-07.
- Existing Production Supabase project `zqpmzvhudxprzdfijrtu` and existing Staging project `uurgomjrsvzfmcpsnitu` both report `ACTIVE_HEALTHY`; both report PostgreSQL 17.11.0.011.
- The current Production migration ledger contains 56 entries and ends at version `20261203152737` (`gms_serving_request_d3_calendar_cutoff`). The current Staging ledger contains 107 entries and ends at version `20261204012935` (`gms_same_day_swap_invoker_wrapper`). Count differences are not, by themselves, proof of schema drift.
- Of the nine named candidate release migrations reviewed for PR #340, eight are present in the Staging ledger and none are present in the Production ledger. The final candidate guardrail migration `gms_replacement_approval_guardrails` is present in neither ledger. This is migration provenance evidence only; it does not authorize replay. Check actual catalog objects and the approved sequence before any Production migration.
- PR #340 remains open and Draft at candidate SHA `c461dfbb67858c2efc073f5815f18c1c4223601a`. Current GitHub read returns zero formal review submissions and zero inline review threads.
- The connected Supabase project metadata did not expose backup/PITR restore-point status, and the available Supabase tools did not expose a backup-list/restore-point inspection operation. Production backup status therefore remains **unverified** and requires dashboard/operator confirmation.
- No Production SQL, migration, data mutation, merge, or deployment was performed during this recheck.
- **Source:** read-only Supabase project/migration queries and GitHub PR/review-thread queries, 2026-12-07.


## 2026-12-07 — Historical evaluation example 1 of 10: CSS modularization

- **Status:** confirmed by the user in this conversation.
- The user identified the ongoing CSS modularization work as a historical example of repetitive effort.
- The user confirmed all four sources of wasted effort: repeated audits, repeated testing, fixing the same CSS issues more than once, and revisiting work already completed.
- A case folder with explicit pass/fail grader questions was created at `evals/case-01-css-modularization/README.md`.
- Specific historical PRs, commit SHAs, file paths, audit findings, and test-run IDs have not yet been supplied or cross-referenced for this evaluation case. Do not fabricate them.
- **Source:** user answers in chat, 2026-12-07.


## 2026-12-07 — Historical evaluation example 2 of 10: micro-step progress and repeated continuation prompts

- **Status:** confirmed by the user in this conversation.
- The user reports having to type "please continue" repeatedly because each progress increment is too small.
- The desired improvement is to group consecutive already-authorized work into meaningful milestones, continue without routine prompts, and pause only for genuine approval gates or blockers. This must not cause agents to skip verification or cross approval boundaries.
- A separate evaluation case was created at `evals/case-02-micro-step-progress/README.md`.
- No exact historical transcript or prompt count has been supplied; do not invent either.
- **Source:** user statement in chat, 2026-12-07.


## 2026-12-08 — Historical evaluation example 10 of 10: direct instructions ignored, regressions, and false fix claims

- **Status:** confirmed by the user's statement in this conversation.
- The user emphasizes that this failure occurs even apart from the brain files: they give direct task instructions to clarify or ask questions before acting, but agents may still misunderstand the work, produce serious regressions, or make no effective change while claiming the issue is fixed.
- Required correction: honor current-turn instructions; perform user-requested clarification before any modification; inspect and record the baseline; verify the actual diff makes the intended change; check that relevant existing behavior has not regressed; and report an empty/no-op change as unresolved.
- A separate grader was created at `evals/case-10-regression-and-noop-claims/README.md`.
- No specific historical task, PR, commit, exact regression, or no-op diff has yet been supplied; do not invent one.
- **Source:** user's direct statement in chat, 2026-12-08.

## 2026-12-07 — Historical evaluation example 9 of 10: forgetting and breaking established rules

- **Status:** confirmed by the user's statement in this conversation.
- The user reports that agents sometimes forget simple instructions and established rules, and occasionally break rules the user has already laid out.
- Required correction: reload current durable instructions for every task, apply task-relevant rules before consequential actions, resolve conflicts using recorded decisions and newer explicit instructions, and verify compliance before claiming completion.
- A separate grader was created at `evals/case-09-rule-compliance/README.md`.
- No specific rule violation, task transcript, or affected action has yet been supplied; do not invent one.
- **Source:** user's statement in chat, 2026-12-07.

## 2026-12-07 — Historical evaluation example 8 of 10: failure to honor time restrictions and objectives

- **Status:** confirmed by the user's statement in this conversation.
- The user reports that agents sometimes do not honor the time restrictions and objectives provided for time-sensitive work.
- Required correction: treat the deadline/time budget and stated outcome as explicit constraints; assess feasibility early, plan the critical path and verification buffer, prioritize deadline-critical work, and warn the user early when delivery is at risk.
- A separate grader was created at `evals/case-08-time-sensitive-execution/README.md`.
- No specific past deadline, target time, task transcript, or missed deliverable has yet been supplied; do not invent one.
- **Source:** user's statement in chat, 2026-12-07.

## 2026-12-07 — Historical evaluation example 7 of 10: premature fixing without clarification

- **Status:** confirmed by the user's statement in this conversation.
- The user reports that agents rarely clarify requests and often jump directly into fixing, which can result in the agent misunderstanding the intended outcome.
- Required correction: inspect what can be learned safely, restate the intended result, ask a focused question when ambiguity materially affects the solution, and do not make changes based on an unconfirmed assumption.
- A separate grader was created at `evals/case-07-clarify-before-fixing/README.md`.
- No specific task transcript or resulting incorrect change has yet been supplied; do not invent one.
- **Source:** user's statement in chat, 2026-12-07.

## 2026-12-07 — Historical evaluation example 6 of 10: disproportionate system-wide testing

- **Status:** confirmed by the user's statement in this conversation.
- The user reports that sometimes a small code change triggers system-wide testing.
- Required correction: map the changed scope to affected dependencies and workflows, run the narrowest reliable tests, and expand coverage only when impact/risk justifies it or broad checks are mandatory CI/release gates.
- A separate grader was created at `evals/case-06-risk-based-testing/README.md`.
- No specific commit, test-run history, or project test-selection rules have yet been supplied for a historical incident; do not invent them.
- **Source:** user's statement in chat, 2026-12-07.

## 2026-12-07 — Historical evaluation example 5 of 10: overconfident completion claims and delivery mismatch

- **Status:** confirmed by the user's statement in this conversation.
- The user reports that agents sometimes sound certain that a fix is complete, but the user later finds that the delivered result does not match the instruction.
- Required correction: verify observable requested behavior against acceptance points and evidence; distinguish code implementation, merge, Preview deployment, Preview verification, and Production deployment; mark unverified behavior clearly.
- A separate grader was created at `evals/case-05-delivery-verification/README.md`.
- No particular historical task, PR, transcript, or exact mismatch has yet been supplied; do not invent one.
- **Source:** user's statement in chat, 2026-12-07.

## 2026-12-07 — Historical evaluation example 4 of 10: perfectionism and excessive process rigor

- **Status:** confirmed by the user's statement in this conversation.
- The user reports that AI agents often try to achieve 100% perfection and sometimes make the process too rigorous for the task.
- Desired correction: use fit-for-purpose acceptance criteria, the smallest complete maintainable solution, and investigation/review/testing proportional to impact and risk. Keep mandatory security, data integrity, Production, and approval controls intact.
- A separate grader was created at `evals/case-04-proportionate-quality/README.md`.
- No specific historical task, transcript, or example of over-engineering has yet been supplied; do not invent one.
- **Source:** user's statement in chat, 2026-12-07.

## 2026-12-07 — Historical evaluation example 3 of 10: unclear Git branch history and branch roles

- **Status:** confirmed by the user in this conversation.
- The user reports that GitHub branch/merge history became difficult to follow after AI agents were introduced into the existing project, with earlier merges contributing to confusion and unpredictable agent behavior.
- The user specifically reports that agents generated too many work branches, and the resulting branch volume made merging difficult. This confirms branch proliferation as the concrete failure mode; the exact problematic PRs, conflicts, merge order, or affected commit SHAs have not yet been identified.
- The user wants to retain two long-lived branches, `main` and `develop`, without having to repeat their relationship and roles to each agent.
- Repository policy already defines `main` as Production release line and `develop` as development integration/Preview line; Production candidates are built from current `main` and selectively import approved/tested changes from an exact `develop` SHA. The branches are not assumed to be identical.
- A case folder with 10 pass/fail grader questions was created at `evals/case-03-git-branch-governance/README.md`.
- No specific bad merge, commit, PR, or agent failure transcript has yet been supplied. No branch cleanup or history rewrite is authorized by this example.
- **Source:** user's statement and current repository governance documents, 2026-12-07.


## 2026-12-13 — Canonical brain location and repository entry point

- **Status:** verified from the connected GitHub repository.
- The GMS brain currently exists at the repository-root `brain/` directory on branch `agents/brain-bootstrap-2026-12-07`. It was not yet present on `develop` at the time of this check.
- The brain branch has no existing pull request. Its comparison against `develop` reported 151 commits ahead and 0 behind, with documentation-only added paths (brain, briefs, evals, people, projects, and skills). Keep this branch as the existing brain work identity; do not create a parallel brain branch.
- Added a repository-root `AGENTS.md` entry point on the existing brain branch. It directs agents to read `brain/me.md`, `brain/voice.md`, `brain/facts.md`, and `brain/AGENTS.md` before tasks, then consult relevant decisions and briefs. This is committed on the brain branch and is not yet on `develop` until its PR is merged.
- A pull request to `develop` is the delivery route. This does not authorize merging; the merge remains subject to the user's explicit approval.
- **Source:** live GitHub branch listing, branch comparison, file tree, and successful commit of root `AGENTS.md`, 2026-12-13.

## 2026-12-13 — Current PR #340 and Staging release evidence

- **Status:** verified from live GitHub and Supabase reads on 2026-12-13.
- PR #340 is open, Draft, unmerged, and targets `main` at base SHA `15edd1d9fb5c799247616a0521258e34c9d67101`. Its current candidate head is `f0e43bbe6276714e6fac2cfb94b53219bf440181` on `release/2026-12-04`.
- All four required candidate workflows are recorded as successful on that exact head: Phase 1 `48938813529`, Staging QA `48938813604`, Production branch validation `48938813528`, and Monthly Smart Scheduler `48938813595`. The Monthly workflow's isolated Staging AI Worker deployment step was skipped and is not a pass.
- Production remains ACTIVE_HEALTHY at PostgreSQL 17.11 and has 56 migrations (latest `20261203152737`). Staging remains ACTIVE_HEALTHY at PostgreSQL 17.11 and has 111 migrations (latest `20261210175558`). All 12 candidate migrations are recorded in Staging; none of those 12 is recorded in Production. No Production changes were made.
- The exact current candidate head is 59 commits beyond the earlier Preview-tested SHA `c461dfbb67858c2efc073f5815f18c1c4223601a`. The earlier READY Preview is not authenticated QA evidence for the current head. Current-head Preview deployment still requires separate approval.
- Staging has only two active linked servant accounts in the relevant roster. The inspected candidate grouped-swap combinations fail existing cross-church assignment rules; a successful real-recipient grouped-swap acceptance remains blocked. No fabricated link or constraint bypass is permitted.
- Security advisor still reports two public authenticated-callable SECURITY DEFINER availability-removal RPCs with explicit authorization checks, two RLS-enabled/no-policy tables that remain inaccessible to anon/authenticated table privileges, and the leaked-password-protection warning. The historical advisor plan remains the basis for any remediation; no unapproved changes were made.
- **Source:** live PR #340, exact-head workflow runs, Supabase project metadata/migration ledgers/catalog reads, and read-only Staging roster/eligibility analysis, 2026-12-13.


## 2026-12-13 — Staging mutex contention benchmark and brain PR validation

- **Status:** verified through separate PostgreSQL sessions and GitHub Actions reads on 2026-12-13.
- Supabase Staging project `uurgomjrsvzfmcpsnitu` has `pg_cron` enabled and configured with `cron.max_running_jobs=32`, `cron.use_background_workers=off`, and GMT scheduling. Existing jobs were inspected before the test; no existing job was modified.
- The Supabase SQL connector serializes ordinary `execute_sql` calls: three concurrent-looking five-second `pg_sleep` probes ran sequentially, with distinct backend PIDs and start times separated by about 8–9 seconds. These probes are not concurrency evidence.
- A one-off named cron job `gms-mutex-overlap-probe-20261213-01` (job ID 7) was created on Staging only. It acquired `gms_internal.acquire_scheduling_write_mutex()`, held the transaction for 12 seconds, logged its backend PID, and deactivated itself. A separate SQL request waited for the advisory lock to appear in `pg_locks`, then called the same mutex acquisition function. Logs confirm distinct PostgreSQL backend PIDs: holder 776169 and contender 776165. The contender measured **11,985.35 ms** waiting for the mutex, matching the holder's 12-second lock hold. This proves actual cross-session mutex blocking and successful serialization for this controlled probe; it does not establish throughput or mixed-operation stress performance.
- The cron run history records job 7 as `succeeded`, with start `2026-12-13 11:51:55.359846+00` and end `2026-12-13 11:52:07.37944+00`. The one-off job was then explicitly unscheduled; a follow-up query confirmed job 7 is absent from `cron.job`. Its successful run-history row was retained.
- Staging integrity counts after the test remain unchanged: schedules 43; assignments 87; serving_requests 8; grouped_swap_offers 3; grouped_swap_offer_items 8; servant_availability 291. The test did not alter application rows.
- PR #341 remains open, Draft, mergeable, and unmerged; it targets `develop` and includes only 30 documentation/agent-context paths. The PR head is `8b786a6c188bca73163f38418e40ac9b347308d7`. Two PR-triggered workflows observed on that head at this check—Production branch validation run `49105203251` and Monthly Smart Scheduler validation run `49105203370`—completed successfully. Do not infer that all required release workflows apply to this documentation-only PR.
- **Source:** Staging `cron.job`, `cron.job_run_details`, PostgreSQL log events, table count checks, and live GitHub PR/workflow reads, 2026-12-13.


## 2026-12-13 — Post-probe Staging security and health recheck

- **Status:** verified through Supabase `get_issues` and read-only SQL after the mutex contention probe.
- Staging health checks completed with no reported health issues. Performance checks at warning severity completed with no findings.
- Security checks remain complete and report: one leaked-password-protection warning; two authenticated-callable SECURITY DEFINER availability-removal RPC warnings; and two RLS-enabled/no-policy INFO findings for `gms_internal.assignment_operation_context` and `public.serving_push_queue`. These are unchanged from the previous assessment. The two no-policy tables remain intentionally inaccessible to anon/authenticated direct table privileges; do not add policies merely to silence the lint.
- Current Staging application row counts still match the pre-probe baseline: schedules 43, assignments 87, serving_requests 8, grouped_swap_offers 3, grouped_swap_offer_items 8, servant_availability 291.
- **Source:** Supabase `get_issues` security/health/performance checks and Staging read-only count query, 2026-12-13.


## 2026-12-13 — Three-wave mixed scheduling-write concurrency test

- **Environment:** Supabase Staging project `uurgomjrsvzfmcpsnitu` only. No Production, Preview, or application deployment activity.
- **Method:** Used independent `pg_cron` PostgreSQL sessions to start four worker classes nearly simultaneously: assignments, schedules, dated availability, and servant-location qualification. Each worker acquired `gms_internal.acquire_scheduling_write_mutex()`, issued a same-value UPDATE against an existing row (therefore exercising table statement triggers and row guards), held the transaction for a controlled 2 seconds in wave 1 and 1 second in waves 2–3, and deliberately raised a sentinel exception inside a PL/pgSQL subtransaction so the UPDATE and its trigger effects rolled back. Each worker then deactivated its own one-shot cron job and logged backend PID, mutex wait, rollback outcome, and error.
- **Wave 1:** Four workers started within about 10 ms. Availability acquired immediately (4.32 ms); schedule waited 2.03 s; qualification 4.07 s; assignments 6.09 s. All four cron runs succeeded, each worker recorded `rolled_back=t` and no operation error.
- **Wave 2:** Four workers started within about 29 ms. Measured mutex waits were assignments 1.74 ms, availability 1,012.11 ms, qualification 2,010.27 ms, schedule 3,014.91 ms. All four runs succeeded; all four rolled back with no operation error.
- **Wave 3:** Four workers started within about 34 ms. Measured mutex waits were qualification 4,018.84 ms, schedule 5,023.25 ms, availability 6,026.92 ms, assignments 7,032.99 ms. All four runs succeeded; all four rolled back with no operation error.
- **Observed result:** Across three waves, 12/12 worker runs succeeded. All 12 logged intentional rollback and no SQL operation error. Backend PIDs were distinct. Lock waits rose in roughly one-second increments behind the preceding worker holds, consistent with exclusive transaction-scoped mutex serialization. This is a controlled concurrency/serialization and rollback-integrity test, not a throughput benchmark of real user traffic or a validation of all application RPC workflows.
- **Cleanup:** Temporary cron jobs IDs 8–19 were all explicitly unscheduled; a follow-up query verified the jobs are absent. Historical `cron.job_run_details` rows were retained. Existing Staging jobs IDs 1, 2, and 6 were not changed.
- **Integrity after all waves:** schedules 43; assignments 87; serving_requests 8; grouped_swap_offers 3; grouped_swap_offer_items 8; servant_availability 291; servant_location_roles 152; audit_logs 369; serving_notifications 129; serving_push_queue 129. These match the pre-test baseline exactly. Staging health check returned no findings.
- **Source:** Staging PostgreSQL logs, `cron.job_run_details`, cron job cleanup query, row-count baseline and post-test verification, 2026-12-13.


## 2026-12-13 — Grouped-swap acceptance QA attempt (not executed)

- **Status:** verified Staging preconditions and RPC definitions; full end-to-end execution remains unverified.
- **Candidate pair:** the two active linked Staging servant accounts are both qualified for FOH at GMS Karawaci. The existing live schedule data did not provide a clean real swap pair: their current published assignments include a cross-church conflict on 2026-12-27, and the dated availability table contains many explicit unavailable dates for the requester through 2027-01-31. No live assignment pair was modified.
- **RPC review:** public create/respond/admin-execute functions are invoker wrappers around SECURITY DEFINER implementations in gms_internal. The create function resolves requester from auth.uid(), requires all upcoming source services at the same church/date, and enforces recipient bundle and cross-church restrictions. Respond requires the authenticated linked target servant and pending offer. Admin execution checks public.is_admin(), revalidates assignment bundles, cross-church conflicts, overlap, consecutive-day rules, four-service cap, qualifications, and final availability/preferences before changing assignments and creating completion notifications.
- **Attempt:** a one-shot pg_cron job ID 20 was scheduled on Staging with temporary February 2027 schedule/assignment fixtures, synthetic JWT subject switching for requester/recipient/admin, and a forced rollback after verifying creation, acceptance, execution, assignment exchange, request approval, and both completion notifications.
- **Outcome:** no run-history row or matching PostgreSQL result log appeared for job ID 20; the job remained active without observable execution. It was explicitly unscheduled (cron.unschedule(20) returned true). Therefore the grouped-swap acceptance workflow was not executed and not passed. No evidence indicates the temporary fixture transaction began; application row counts remained at the pre-attempt values: schedules 43, assignments 87, serving_requests 8, grouped_swap_offers 3, grouped_swap_offer_items 8, serving_notifications 129, audit_logs 369. The live roster, schedules, and linked accounts were not changed.
- **Next test path:** execute the same rollback-only fixture in a supported direct PostgreSQL session that can run an explicit transaction and set local JWT claims, or use authenticated application RPC calls with a controlled disposable Staging fixture. Do not infer success from a scheduled job that has no run evidence. No Production, Preview, or merge action was taken.
- **Source:** Supabase Staging RPC definitions, linked-account/qualification/availability/schedule reads, cron job state and history, PostgreSQL logs, and post-attempt row counts, 2026-12-13.


## 2026-12-13 — Direct grouped-swap QA execution attempt (no conclusive result)

- After the pg_cron one-shot did not execute, submitted the same isolated grouped-swap create → recipient accept → admin execute → assignment/request/notification assertions as one direct Staging DO block with local JWT subject switching and a forced rollback sentinel.
- The SQL connector returned an empty result, but no matching PostgreSQL result log or completion marker was observable afterward. Post-run counts remained unchanged and no temporary QA schedules were present. Staging health returned no findings.
- **Conclusion:** this direct attempt is also inconclusive. Do not mark grouped-swap acceptance as passed; there is no observable assertion result proving that the workflow reached or completed its end-to-end checks. No persistent fixture, assignment, offer, notification, or audit record was observed.
- **Next required path:** use an authenticated application-level Staging session for the requester, recipient, and admin (or a verified direct PostgreSQL connection with transaction control and visible output). This connector's management SQL execution path has not provided reliable transaction-result evidence for this multi-identity integration test.


## 2026-12-13 — Correction: grouped-swap acceptance QA completed and Staging cleanup GREEN

- **Status:** verified from timestamped PostgreSQL logs, `cron.job_run_details`, active cron inventory, Staging row counts, fixture-specific residue queries, and the Staging health check.
- The earlier entries above saying the grouped-swap test was not executed/inconclusive are **superseded by this correction**. The earlier review queried the run evidence before the complete timestamped log window was examined.
- Two rollback-only end-to-end executions completed all assertions successfully on Staging using the two existing linked servant accounts (Mike Satoshi as requester and Michael Jamestong as recipient), with both already-qualified for FOH at GMS Karawaci. The test used future ephemeral schedules (2027-02-02 and 2027-02-09), assigned one FOH service to each linked servant, and switched transaction-local `request.jwt.claim.sub` between their actual linked auth user IDs and the existing Staging admin ID.
- Both PostgreSQL completion markers explicitly report: `created=t accepted=t executed=t verified=t rolled_back=t error=`. They verify offer creation, recipient acceptance recorded against the selected assignment, administrative execution, assignment ownership exchange, request approval, and both requester/recipient completion notification rows before deliberately rolling back the encompassing subtransaction.
- Execution evidence:
  - Staging `pg_cron` job 20 ran successfully from `2026-12-13 12:34:24.117674+00` to `12:34:24.519517+00`; run history status is `succeeded`, return message `DO`. PostgreSQL log event at `12:34:24.517 UTC`, backend PID 779760, recorded the full success marker, with offer `4c9e2158-3847-4b12-94a9-b05dc3d977ac` and request `d856d0b1-3bcd-4ce0-ba72-8a841af08f46`.
  - A second direct Staging management SQL execution at `2026-12-13 12:36:48.935 UTC`, backend PID 780492, recorded the same full success marker, with offer `3741cbac-7106-4e3a-8179-e538b3121a9b` and request `82224bc4-920e-49c5-b020-8cfb14593253`.
- **Staging cleanup verification: GREEN.**
  - Temporary cron job 20 is absent from `cron.job`; its successful run-history row remains.
  - No temporary grouped-swap QA cron jobs, mixed-write jobs, or mutex probe jobs remain. The only active cron jobs are the pre-existing IDs 1 (web push), 2 (cron history cleanup), and 6 (D-1 auto-confirmation), all still active.
  - No test schedules or linked assignments remain for the QA service names/date window.
  - No request remains with the test details; no associated offer or offer items remain.
  - No notification remains for either temporary offer ID.
  - No audit rows were added after the test window.
  - All 10 Staging table counts match the exact pre-test baseline: schedules 43; assignments 87; serving_requests 8; grouped_swap_offers 3; grouped_swap_offer_items 8; servant_availability 291; servant_location_roles 152; audit_logs 369; serving_notifications 129; serving_push_queue 129.
  - Staging Supabase project remains `ACTIVE_HEALTHY`; latest health check returned no issues.
- **Test scope qualification:** This verifies the database RPC flow and application authorization logic using transaction-local JWT subject claims for the actual linked account IDs and admin profile. It is not a UI/browser test through three separately authenticated client sessions. The full rollback also means no test schedule, assignment, request, offer, offer item, completion notification, or audit record was retained.
- **Environment boundary:** Staging only. No Production data/schema/configuration, Preview deployment, application deployment, branch merge, or release action was performed.
- **Source:** Staging PostgreSQL marker logs, cron run history and job inventory, exact fixture residue queries, ten baseline count comparisons, and Supabase project health result, 2026-12-13.


## 2026-12-13 — Staging availability-removal RPC security review

- **Status:** verified read-only review; no schema, application, Auth setting, or data changes were made.
- Current Staging project `uurgomjrsvzfmcpsnitu` is `ACTIVE_HEALTHY`. The latest completed advisor checks report:
  - Two warning findings for authenticated execution of public SECURITY DEFINER functions: `public.request_availability_removal(uuid)` and `public.admin_review_availability_removal(uuid, boolean)`.
  - Two informational RLS-enabled/no-policy findings: `gms_internal.assignment_operation_context` and `public.serving_push_queue`.
  - One leaked-password-protection warning, already known as a plan-tier limitation.
  - No performance findings and no health findings.
- Catalog review confirms both flagged functions are owned by `postgres`, have the fixed `search_path=pg_catalog, public`, deny execution to `anon`, and allow execution to `authenticated` and `service_role`. Their bodies explicitly verify caller identity: the request function checks that `auth.uid()` is linked to the servant and prevents requesting removal of a self-created or legacy-null-creator row; the review function requires an admin profile and locks/reviews only a pending request before optionally deleting the matching availability row.
- No direct authorization bypass was identified in the inspected definitions. The advisor result is a hardening finding, not evidence that exploitation occurred.
- Existing application callers in `src/features/availability/services/availabilityPersistence.ts` call these same public RPC names.
- Staging already uses the same architectural pattern for grouped swaps: public SQL SECURITY INVOKER wrappers delegate to `gms_internal` SECURITY DEFINER implementations. The authenticated role currently has USAGE on `gms_internal`; anon does not.
- The two RLS-enabled/no-policy tables remain restrictive: RLS is enabled, authenticated and anon have no table DML privileges, and `service_role` has SELECT access to `public.serving_push_queue`. Do not add policies just to silence the informational lint.
- The database SQL view did not reveal the Supabase project's PostgREST exposed-schema configuration. Whether `gms_internal` is excluded from the Data API exposed schemas remains **unverified** and must be checked in project API settings before any migration that relies on it being non-exposed.
- **Source/basis:** current Staging `get_project` and `get_issues` results; read-only PostgreSQL function definitions, ownership, search-path and effective privilege checks; Staging table RLS/grant checks; current `develop` source at `3802e24ddce1bdecf11b5bea69997ab6cef0c356`; application caller source; Supabase's current database-function and RLS security guidance, 2026-12-13.
- **Boundary:** no Production access or changes; no Preview deployment; no merge; no Auth or PostgREST configuration change.


## 2026-12-13 — Additional read-only preparation for availability-removal RPC hardening

- **Status:** verified preparation; implementation remains gated on the Data API exposed-schema check.
- The Supabase Management API documents `GET /v1/projects/{ref}/postgrest` as a read endpoint returning the current PostgREST config, including `db_schema`. It requires the `rest:read` OAuth scope / `data_api_config_read` permission. The API settings Dashboard is the equivalent human-readable source.
- The available Supabase connector does not expose this endpoint, and the local runtime has no Supabase CLI or Supabase Management API token. No credential values were inspected or displayed. The authoritative Staging exposed-schema list remains **unverified**.
- Read-only source inspection confirms the existing test `tests/availability/removalApprovalAndInboxFilters_test.ts` checks migration/source markers but does not run the availability-removal RPC authorization matrix.
- Read-only Staging catalog inspection confirms the two flagged public functions explicitly grant EXECUTE to `authenticated` and `service_role` and deny `anon`. The implementation proposal therefore preserves both authenticated and service-role execution on the new internal functions and public wrappers.
- The live Staging function bodies include `gms_internal.acquire_scheduling_write_mutex()` from the installed serialization migration. Any extracted internal implementation must retain that call at function entry.
- The prior advisor-plan branch `chore/supabase-advisor-remediation-plan-updated` is 408 commits behind current `develop` and contains only its original plan document. It is not an appropriate current implementation base without a merge or history rewrite. After the exposure gate passes, use one new focused branch from the then-current `develop` head, after rechecking active branch counts. Keep PR #341 documentation-only and PR #340 release-only.
- **Source/basis:** Supabase Management API reference for GET PostgREST service config; current Staging function ACLs and function definitions; current develop source/test files at `3802e24ddce1bdecf11b5bea69997ab6cef0c356`; GitHub compare of the advisor branch against develop; local runtime tool/credential-name availability check, 2026-12-13.
- **Boundary:** No migration, schema/grant/function/Auth/Data API setting change, new branch, merge, Preview deployment, or Production action was performed.


- **Additional log-source check:** the Staging unified logs stream exposes `auth_audit_logs`, `auth_logs`, `edge_logs`, `pgbouncer_logs`, and `postgres_logs`, but no PostgREST service-log source. The available log stream therefore does not provide the authoritative `db_schema` configuration either. **Source:** read-only `query_logs` source inventory, 2026-12-13.


## 2026-12-16 — Production release checkpoint after monthly carousel integration

- **Status:** current release state recorded from connected GitHub, Vercel, and Supabase reads, plus the user's explicit backup confirmation.
- **Production baseline:** GitHub `main` is `15edd1d9fb5c799247616a0521258e34c9d67101`. The current Vercel Production deployment is READY on that exact SHA (`dpl_FCPWer5swqoAgAWwkNuNFf75Wv4T`); the Production project is SSO-protected for deployments and no Production deployment was initiated in this checkpoint.
- **Database baseline:** Staging project `uurgomjrsvzfmcpsnitu` is ACTIVE_HEALTHY with 112 migration entries through `20261214043447`. Production project `zqpmzvhudxprzdfijrtu` is ACTIVE_HEALTHY with 56 entries through `20261203152737`. The 13 migration versions in the current release candidate are present in Staging and absent from the Production ledger. No Production migration was applied.
- **Release candidate:** PR #340 remains open, Draft, mergeable, and unmerged. Branch `release/2026-12-04` is based on Production `main` and the refreshed candidate head is `f74da6a0f177b193fd254b34a3e2d8fccbdd8d10`. Production-only migration history and release artifacts remain preserved.
- **Monthly carousel source and approval:** PR #344 head `fbe06d2363043cdb2c4dec97b701e0c3e9d49efb` passed all five exact-head workflows. Its protected Preview deployment `dpl_4vnQfTjq475H7YztPdjnwcSg8wdr` reached READY; the user reviewed the mobile appearance and confirmed it was satisfactory. The carousel was selectively incorporated into PR #340, preserving the release candidate's Production-specific upcoming-request cutoff/visibility-refresh behavior. PR #344 remains open and Draft; no merge into `develop` or `main` was performed.
- **Current release-candidate CI:** all four required exact-head workflows passed on `f74da6a0f177b193fd254b34a3e2d8fccbdd8d10`: Phase 1 full validation run `49696580184`; Staging QA `49696580226`; Production branch validation `49696580190`; Monthly Smart Scheduler `49696580238`. The isolated Staging AI Worker deploy job in the Monthly workflow was skipped by its workflow condition; it is not counted as a deployment.
- **Release Preview:** deployment `dpl_7BtEMvAdpqphhVnq37F1BCXdVxrq` is READY for the exact release-candidate SHA at https://gms-sound-scheduling-system-2k7974sst-mike-s6.vercel.app. The existing Vercel project's SSO protection is enabled. The four Preview variables (Supabase URL, Supabase publishable/anon key, VAPID public key, and Staging AI Worker URL) are scoped only to Preview and branch `release/2026-12-04`.
- **User backup confirmation:** the user explicitly confirmed on 2026-12-16 that their regular Production backup is ready and maintained personally. Treat backup readiness as user-confirmed; the connected tools do not expose a backup inventory or restore-point record. Do not request another backup confirmation. Keep the migration recovery procedure/preflight catalog snapshot in the final release package.
- **Staging mutex performance probe:** eight one-shot Staging cron workers started within approximately 15 ms of one another. They exercised the transaction-wide mutex and BEFORE STATEMENT triggers for assignments, schedules, servant availability, and servant-location qualifications using zero-row UPDATE statements plus a 150 ms simulated critical section. All 8/8 runs succeeded; total job durations were 188.8–1,288.0 ms. This is a bounded synthetic serialization probe, not sustained real application RPC traffic or a throughput benchmark. The eight temporary jobs were unscheduled; only the pre-existing Staging cron jobs IDs 1, 2, and 6 remain. All temporary job records in `cron.job` are absent, and row counts are unchanged at 44 schedules, 89 assignments, 291 availability rows, and 152 servant-location-role rows. Successful cron run history was retained.
- **Current Supabase advisor status:** both environments report no health findings. Production still reports two authenticated-callable public SECURITY DEFINER availability-removal RPC warnings, the known leaked-password-protection warning, an extension-in-public warning, two RLS-enabled/no-policy informational findings, and unused-index findings. The candidate's availability-removal migration is not yet applied to Production.
- **Remaining gates:** (1) positively verify that Production PostgREST excludes `gms_internal` from its exposed schemas; SQL `current_setting` did not expose that configuration. (2) complete authenticated functional QA of this exact release Preview against Staging. (3) finish the final Production catalog crosswalk and ordered migration/recovery procedure immediately before any approved migration. (4) treat the mutex probe as preliminary and obtain a fuller representative latency/throughput measurement if the measured waits are not acceptable. (5) obtain separate explicit approval for Production migrations, PR #340 merge to `main`, and Production deployment.
- **Boundary:** no Production database, data, secret, Auth, PostgREST, Vercel Production setting, alias, cron, or deployment change; no merge to `main`; no new hosted resource. The temporary Vercel ignored-build exception used for PR #344 was restored; the existing `release/*` build allowance remains.

**Source/basis:** user confirmation in chat on 2026-12-16; GitHub PRs #340/#341/#344 and exact-head workflow runs; Vercel deployment/project/environment metadata; Supabase project status, migration ledgers, issue checks, Staging cron history, and post-benchmark integrity counts, 2026-12-16.


### 2026-12-16 — Final exact-head CI and protected release Preview refresh

- **Current Production release candidate:** PR #340, branch `release/2026-12-04`, exact head `caea76b892419b469bef5591780494a84f03ead6`, target `main` at baseline `15edd1d9fb5c799247616a0521258e34c9d67101`. PR remains open, Draft, mergeable, and unmerged.
- The commit from the previously Preview-built code SHA `f74da6a0f177b193fd254b34a3e2d8fccbdd8d10` to this current SHA changes only `docs/release/RELEASE_CANDIDATE_INVENTORY_2026-12-04.md` (13 insertions; no application, workflow, or migration changes).
- All four required GitHub workflows passed on the exact current SHA `caea76b892419b469bef5591780494a84f03ead6`: Phase 1 full validation `49697282070`; Staging QA `49697282136`; Production branch validation `49697282019`; Monthly Smart Scheduler validation `49697282065`. The isolated Staging AI Worker job in the Monthly workflow was skipped by its condition and was not deployed.
- The existing protected Preview was refreshed from that exact SHA. Deployment `dpl_9tbC9quCjbifWhDTCaSBcXtv3vY7` is READY at https://gms-sound-scheduling-system-mowrst2oh-mike-s6.vercel.app, branch `release/2026-12-04`, exact SHA `caea76b892419b469bef5591780494a84f03ead6`. Vercel SSO protection remains enabled. The branch-scoped Preview configuration uses only the existing Staging Supabase URL/key, Staging VAPID public key, and Staging AI Worker endpoint.
- This replaces the earlier code-SHA-only Preview reference at `f74da6a0...` for current release QA. Use the READY `caea76b8...` deployment link above for final authenticated Preview review.
- **Still not Production-ready:** authenticated end-to-end QA of this exact release Preview is a user action; Production Data API exposed-schema exclusion of `gms_internal` remains unverified; final live Production catalog/migration crosswalk and reviewed migration/recovery procedure remain required; the eight-worker synthetic Staging mutex probe is preliminary and not a sustained real-RPC throughput benchmark; separate explicit approvals for Production migrations, PR #340 merge to `main`, and Production deployment are still required.
- **No Production change:** no Production database migration, data/secret/config/Auth/PostgREST change, Vercel Production setting/deployment/alias change, or merge to `main` was made.


### 2026-12-16 — Legacy QA issue disposition after live Staging/Production verification

- **Issue #7 — CLOSED / completed (not reproducible):** the user's bulk availability ownership/deadline concern was checked against live Staging and Production. Both databases have authenticated INSERT/UPDATE RLS policies restricting servants to their own linked servant profile, with UPDATE USING and WITH CHECK ownership predicates. Both have the BEFORE ROW dated-availability guard, which acquires availability locks, enforces the configured deadline by Asia/Jakarta date, and rejects unavailable dates that already have an assignment. The application bulk-save path also checks linked-servant ownership and the configured deadline. Evidence was posted to issue #7 in comment 7756467308; issue closed as completed. No application or database changes were made for this investigation.
- **Issues #8 and #9 — remain OPEN pending authenticated release-Preview acceptance:** their original findings overlap. Read-only source review on PR #340 current head `caea76b892419b469bef5591780494a84f03ead6` confirmed a fixed 20×20 px bulk-servant checkbox with non-shrinking sizing; Jakarta-aware upcoming-service filtering and confirmation/request guards; explicit server-side guards rejecting started standard and grouped swap/replacement operations; D-3 enforcement; admin-only service-template mutations at both UI and live Staging/Production RLS layers; and service-template save validation, saving state, surfaced errors, and success feedback. Responsive template-picker and new-template-form rules are present in the current release CSS. The user has not yet performed authenticated end-to-end acceptance of these specific legacy QA scenarios on the current release Preview, so issues #8 and #9 are intentionally not closed yet.
- **Current release Preview for that acceptance:** PR #340 exact head `caea76b892419b469bef5591780494a84f03ead6`, deployment `dpl_9tbC9quCjbifWhDTCaSBcXtv3vY7`, READY, protected by Vercel SSO: https://gms-sound-scheduling-system-mowrst2oh-mike-s6.vercel.app.
- **Production boundary remains unchanged:** no Production migration, data, secret, Auth, PostgREST setting, Vercel Production configuration, alias, or deployment change; PR #340 remains Draft/open/unmerged.


## 2026-12-16 — PostgREST exposure and mutex performance follow-up

### Production and Staging PostgREST exposed-schema verification

- The connected Supabase project metadata endpoint exposes project identity, region, database version and health, but not the hosted Data API exposed-schema configuration. The connected Supabase action catalog did not expose a project-config/Management API read operation. Do not claim the setting was directly inspected.
- Read-only PostgreSQL checks found no `pgrst.db_schemas` entry in the `authenticator` role configuration or database-level role settings in either environment. `authenticator` role settings currently include `session_preload_libraries=supautils, safeupdate`, `statement_timeout=8s`, and `lock_timeout=8s`; this does not establish the hosted PostgREST configuration.
- In both Production and Staging, the `gms_internal` schema ACL currently grants `USAGE` to `authenticated` and `service_role`, not `anon`; neither `authenticated` nor `anon` has schema CREATE. Production has 24 internal functions, of which 19 SECURITY DEFINER routines are executable by `authenticated` and none by `anon`. Staging has 31 internal functions, of which 24 are executable by `authenticated`; anon execution is false for the inspected SECURITY DEFINER routines. This is an important boundary to verify, not proof of a vulnerability by itself: current public SECURITY INVOKER wrappers intentionally delegate to selected private implementations and require authenticated schema/function privileges.
- Recent PostgREST system logs show Production schema cache loaded **22 Relations, 30 Relationships, 35 RPCs** (2026-12-15) and Staging loaded **22 Relations, 30 Relationships, 37 RPCs** (2026-12-15). Both environments have 22 public relations and one relation in `gms_internal`. These cache counts are consistent with the public relations being exposed, but they do not reveal the configured schema list or conclusively prove that `gms_internal` is excluded.
- **Gate remains OPEN:** obtain a direct read of the hosted Data API exposed-schema configuration through the Supabase Management API / Dashboard, or a suitably authorized read-only Data API schema probe that conclusively demonstrates the internal schema is not exposed. Do not change Production project configuration or schema ACLs as part of this investigation. Preserve the existing authenticated `USAGE`/private RPC wrapper contract unless a separately reviewed design proves it can be safely changed.

### Mutex and write-performance evidence

- The candidate's 13-migration package includes `20261210175558_gms_replacement_eligibility_edit_serialization.sql`, which introduces a transaction-wide scheduling write mutex. Its source comment explicitly says this intentionally trades write concurrency for deterministic lock ordering and that it should remain unapplied until the protocol and its operational impact have been reviewed and approved.
- That migration creates statement-level mutex triggers across 15 scheduling/eligibility tables and patches scheduling RPC entry points to acquire the same mutex before row-level work. It also retains per-servant eligibility locks for compatibility with existing guards. This is a global serialization boundary for relevant writes; it is not a read-path mutex.
- The 2026-12-16 Staging-only synthetic eight-worker test succeeded 8/8. Two workers each exercised assignments, schedules, dated availability and servant-location qualifications, using zero-row UPDATEs and a 150 ms simulated critical section. Individual cron execution durations were **188.8–1,288.0 ms**. Temporary cron jobs were removed; only pre-existing Staging jobs IDs 1, 2 and 6 remained. Counts were unchanged at 44 schedules, 89 assignments, 291 dated availability rows, and 152 servant-location-role rows.
- A later Staging `pg_stat_activity` snapshot at `2026-12-16 02:39:53 UTC` found zero lock-waiting sessions and zero active sessions over 500 ms. A read-only last-24-hour Postgres log query found zero matching deadlock, lock-timeout, or statement-timeout messages. This is a bounded current snapshot/log slice, not a guarantee about all historical activity.
- Staging `pg_stat_statements` is enabled (v1.11) but its stats reset on 2026-11-04, so its numbers are cumulative since that reset and mix application activity with repeated rollback-only SQL regression suites and deliberate mutex probes. Historical test entries include explicit 1–2 second `pg_sleep` holders, forced rollbacks, and an artificial 12-second holder; some test DO blocks took 4–8 seconds and one synthetic contender block took about 34.5 seconds. These are test-harness runtimes/lock waits, **not observed guest/API response latency**.
- Actual authenticated Staging PostgREST read aggregates in the cumulative stats show generally low means: serving_requests about 3.21 ms (1,207 calls, max 129.7 ms), assignments about 5.23 ms (1,332 calls, max 206.2 ms), servant_availability about 10.44 ms (1,083 calls, max 209.1 ms), and schedules about 2.00 ms (772 calls, max 96.4 ms). These are reads and do not measure the write mutex.
- Authenticated dated-availability write fingerprints show only 17 cumulative calls across the inspected upsert variants, with means about 20–28 ms and maxima about 39–53 ms. This sample is too small and too old/broad to establish current release write behavior. `track_functions=none` in both environments, so per-function execution/wait histograms are unavailable.
- **Gate remains OPEN:** do not interpret the bounded synthetic result as a sustained throughput benchmark. A representative read/write test with concurrent real RPC-shaped operations and p50/p95/p99 latency, throughput, lock-wait and timeout observations is still needed before declaring the mutex impact acceptable. Avoid creating new paid/hosted test resources; use the existing Staging environment only with tightly scoped rollback-only fixtures and fully verified cleanup. No Production workload test was run.

### 13-migration release-package source review

- The exact 13 candidate SQL migration files were fetched from PR #340 head `caea76b892419b469bef5591780494a84f03ead6` and reviewed in chronological order. Each file has an explicit top-level `BEGIN;` and `COMMIT;` transaction boundary. The review found no top-level table teardown, schema drop or truncate in the package; two additive column migrations are present (`serving_requests.assignment_ids` and `servant_availability.submission_group_id`). Some later migrations deliberately replace functions, drop/recreate named triggers, and revise function ACLs.
- The package is a sequence of 13 individual transactions; a later migration failure does not automatically roll back earlier migrations that have already committed. A Production runbook must therefore use ordered per-migration preflight/postflight checks and a forward-fix/restore decision path, not imply that the entire 13-file bundle is one atomic transaction.
- The most operationally significant migration remains the transaction-wide mutex migration above. The last migration, `20261214043447_availability_removal_security_definer_hardening.sql`, moves privileged RPC implementations into `gms_internal` and keeps public invoker wrappers. It requires the Data API exposed-schema check to be resolved before promotion.
- Live migration ledgers remain: Staging ACTIVE_HEALTHY with 112 entries through `20261214043447`; Production ACTIVE_HEALTHY with 56 entries through `20261203152737`. The candidate migrations are already represented in Staging and are not to be replayed there; all 13 are still ahead of Production. Recheck exact live migration versions and catalog objects immediately before any separately approved Production migration execution.
- The user's regular Production backup readiness was explicitly confirmed on 2026-12-16. This is user-confirmed and was not independently verified as a backup artifact. Before any migration, include the operator's restore-point/time confirmation in the change record, capture a final preflight schema/catalog snapshot, and document ordered migration stop/continue criteria plus a recovery path.

### Current release and QA cross-check

- PR #340 remains OPEN, Draft, unmerged and mergeable at exact head `caea76b892419b469bef5591780494a84f03ead6`, based on Production `main` `15edd1d9fb5c799247616a0521258e34c9d67101`.
- All four exact-head CI workflows remain successful: Phase 1 full validation `49697282070`, Staging QA `49697282136`, Production branch validation `49697282019`, and Monthly Smart Scheduler validation `49697282065`. The optional isolated Staging AI Worker deployment job was skipped by workflow condition.
- Exact-head protected Preview remains READY at `dpl_9tbC9quCjbifWhDTCaSBcXtv3vY7`: https://gms-sound-scheduling-system-mowrst2oh-mike-s6.vercel.app. It is built from the exact PR #340 SHA, branch `release/2026-12-04`, and remains SSO-protected with Preview-only Staging configuration.
- Legacy QA issue #7 is CLOSED/completed after live RLS and trigger evidence was posted. Issues #8 and #9 remain OPEN pending authenticated end-to-end acceptance of their mobile, expired-action, template-save, and schedule scenarios on this exact Preview.
- Current production release gates still include: direct Data API exposed-schema verification; authenticated exact-Preview end-to-end QA; final per-migration Production catalog preflight and recovery plan; and a more representative non-production mutex throughput/latency assessment. Separate explicit approvals are still required for Production migration execution, PR #340 merge to `main`, and Production deployment.
- No Production migration, database/data/secret/Auth/PostgREST/Vercel configuration change, Production deployment/alias change, PR merge to `main`, or new hosted resource was made during this follow-up.


## 2026-12-16 — Production migration runbook added to PR #340

- Added `docs/release/PRODUCTION_MIGRATION_RUNBOOK_2026-12-16.md` to the existing `release/2026-12-04` branch. The runbook contains the exact ordered 13-file migration manifest, scope/intent notes, preflight requirements, per-migration checkpoints, special post-checks for the global scheduling mutex and `gms_internal`, stop conditions, and a recovery decision path.
- The runbook explicitly says **preparation only / not authorized for execution**. It does not apply SQL, change database configuration, or grant approval for migration, merge, or deployment. It records that migrations are individually transactional, not a single 13-file atomic transaction; a later failure does not undo earlier committed migrations.
- The most important unresolved preflight is still the direct hosted Production PostgREST exposed-schema setting. Current database role settings and schema-cache counts do not prove the actual setting. The runbook requires a direct config read or conclusive authorized API probe that proves `gms_internal` is excluded before the final availability-removal wrapper migration is considered.
- **PR #340 current exact head:** `855ea313085c8a6002ed408ae838e35bbaa3ce57`; base `main` at `15edd1d9fb5c799247616a0521258e34c9d67101`. PR remains open, Draft, unmerged. Compared with prior code head `caea76b892419b469bef5591780494a84f03ead6`, this commit adds only the 127-line Markdown runbook; application, workflow and migration files are unchanged.
- All four required exact-head workflows passed on `855ea313085c8a6002ed408ae838e35bbaa3ce57`: Phase 1 full validation `49704063936`, Staging QA `49704063892`, Production branch validation `49704063965`, Monthly Smart Scheduler validation `49704063995`. The isolated Staging AI Worker deployment step was skipped by its workflow condition.
- The existing SSO-protected Preview was refreshed from this exact SHA. Deployment `dpl_7yzZCduU6Ub7GV2CsWjmz7UbWgFD` is READY at https://gms-sound-scheduling-system-36ls58cdt-mike-s6.vercel.app, branch `release/2026-12-04`, exact SHA `855ea313085c8a6002ed408ae838e35bbaa3ce57`. Preview remains backed by Staging; no Production target was used.
- Use this latest READY Preview URL for authenticated issue #8/#9 acceptance. Those issues remain open until user-authenticated end-to-end acceptance. Issue #7 remains closed as completed/not reproducible.
- **No Production database migration, data/config/secret/Auth/PostgREST change, Vercel Production deployment/setting/alias change, merge to `main`, or new hosted resource** was performed while creating the runbook and refreshing Preview.

**Next exact handoff:** PR #340 `855ea313085c8a6002ed408ae838e35bbaa3ce57`; READY Preview above; all 4 workflows green; Production remains untouched; authenticated Preview QA, direct PostgREST schema-config proof, and representative mutex throughput/latency measurement remain open gates.


## 2026-12-16 — Upcoming Serving Days vertical swipe enhancement and QA audit

### Scope and UI behavior
- User requested an iPhone Smart Stack-style vertical swipe interaction, limited to the existing **Upcoming Serving Days** unique-day monthly summary card. The lower **My Next Serving Schedule** detail section must remain in its existing position and unchanged.
- Implemented on the existing release branch `release/2026-12-04`, in PR #340, without touching database code or schedule/business rules.
- The summary card continues to use `getMonthlyServingDayCarouselMonths(publishedSchedules, currentJakartaDate)` and `countUpcomingUniqueServingDaysForMonth(...)`; it continues to display the distinct count of future published service dates for the selected month, including zero-count intermediate months already defined by the helper.
- Vertical swipe up advances to the next available month; swipe down returns to the previous month. Gestures are thresholded and predominantly horizontal movement is ignored. Accessible up/down arrow buttons provide direct navigation and are disabled at the first/last month.
- Added a short direction-matched vertical slide animation and honors `prefers-reduced-motion: reduce`. The control positioning preserves the existing summary card footprint/layout.
- Verified by source comparison that the lower `My Next Serving Schedule` block remains present with the original date, church/location, services, times and servant-role content; no assignment data was moved into the top card.
- Updated the existing architecture regression test that previously asserted horizontal gestures. It now asserts vertical gesture mapping, accessibility, month bounds, personal published-schedule source, Jakarta date, unchanged lower assignment details, reduced-motion behavior, and preserved desktop/mobile layout.
- Changed files and commits:
  - `src/features/schedule/components/ScheduleDisplayComponents.tsx` — `26b59ac7e35bf17f0a09dfc74f143cd06cda01b5`
  - `src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css` — `51f4f07d719fd77bb8a37a79bce3670d54098726`
  - `tests/schedule/scheduleArchitecture_test.ts` — `0403430164e6130cd81ef029eba8b58d4c9f7e2a`
- Final exact PR head: `0403430164e6130cd81ef029eba8b58d4c9f7e2a`.

### Exact-head validation
All four required GitHub Actions workflows passed on exact PR #340 head `0403430164e6130cd81ef029eba8b58d4c9f7e2a`:
- Phase 1 validation with full test set: run `49726161057` — success, including SQL-Staging regression, Deno suite (including the updated schedule architecture test), and frontend build.
- Staging QA validation: run `49726161048` — success (SQL regression source, Deno, frontend).
- Production branch validation: run `49726161038` — success (typecheck/build/unused TypeScript check).
- Monthly Smart Scheduler validation: run `49726161070` — success (Deno and frontend build). Its conditional Staging AI Worker deploy job was skipped; no Worker deployment occurred.

### Exact-head Preview
- Created a fresh deployment in the existing GMS Vercel project from GitHub branch `release/2026-12-04`, exact SHA `0403430164e6130cd81ef029eba8b58d4c9f7e2a`.
- Deployment: `dpl_DwUAevoNMqUYkFBepNbw3PwLATT2`, URL `https://gms-sound-scheduling-system-5b5juwplt-mike-s6.vercel.app`, state **READY**.
- Existing project SSO protection remains enabled (`all_except_custom_domains`). The release branch Preview environment variables are scoped only to Preview and use the existing Staging Supabase project `uurgomjrsvzfmcpsnitu`, Staging VAPID key and Staging AI Worker endpoint. No Production target was selected.
- Build log confirms exact SHA checkout and successful `npm run build` (`tsc -b && vite build`; Vite transformed 1,734 modules and built successfully). Existing npm configuration/install-script warnings were non-fatal.
- This is an automated build/deployment verification, not authenticated visual or iPhone interaction QA. User still needs to test swipe up/down and the arrow controls in an authenticated mobile browser.

### Fresh read-only Supabase audit
- Production `zqpmzvhudxprzdfijrtu`: `ACTIVE_HEALTHY`, PostgreSQL 17.11; migration ledger 56 entries through `20261203152737`.
- Staging `uurgomjrsvzfmcpsnitu`: `ACTIVE_HEALTHY`, PostgreSQL 17.11; migration ledger 112 entries through `20261214043447`.
- Refreshed project issue checks completed for security, performance and health in both environments. No health findings were returned.
- Production still reports:
  - leaked-password protection disabled (Auth warning);
  - two authenticated-callable public SECURITY DEFINER availability-removal RPC warnings (`request_availability_removal`, `admin_review_availability_removal`), which candidate migration `20261214043447` is intended to harden once its required preflight is proven;
  - `pg_net` installed in `public`;
  - informational RLS-enabled/no-policy findings for `gms_internal.assignment_operation_context` and `public.serving_push_queue`;
  - 12 unused-index information findings. No index was dropped; counters alone are insufficient evidence.
- Staging still reports leaked-password protection disabled, the same two informational RLS/no-policy findings, and 17 unused-index information findings. The Production public SECURITY DEFINER warnings were not returned for Staging, consistent with the hardening migration already applied there.
- Both projects' checks show security/performance/health assessments completed. The findings above were read-only observations; no settings, grants, policies, indexes or schemas were modified.
- Production Data API/PostgREST exposed-schema configuration is still not directly readable through currently connected project tools. Absence of `pgrst.db_schemas` in SQL role/database settings and cache relation counts do not prove that `gms_internal` is excluded. This remains a blocker: use a direct Dashboard/Management API config read or a conclusive authorized read-only probe before the last migration.
- Representative write-mutex throughput and p50/p95/p99 latency measurement remains open. Prior synthetic Staging lock probes do not establish real application performance. Use existing Staging only; no new paid/hosted resources.
- Authenticated Preview end-to-end acceptance of legacy issues #8/#9 remains open, as does final live Production migration crosswalk/preflight and recovery review.

### Release boundary
- PR #340 remains open, Draft, mergeable and unmerged; exact head `0403430164e6130cd81ef029eba8b58d4c9f7e2a`; base `main`.
- No Production database/migration/data/secret/Auth/RLS/PostgREST/Vercel Production setting, alias or deployment change was made. No merge to `main`; no new hosted resource; no Staging AI Worker deploy occurred.
- Separate explicit approval remains required for any Production migrations, PR merge, and Production deployment.

**Next exact handoff:** PR #340 exact head `0403430164e6130cd81ef029eba8b58d4c9f7e2a`; READY SSO-protected Staging-backed Preview `https://gms-sound-scheduling-system-5b5juwplt-mike-s6.vercel.app`; all four required workflows green; user authenticated mobile QA, Data API exposed-schema proof, and representative Staging mutex performance assessment remain outstanding.


## 2026-12-16 — Screenshot-driven pagination and month-label correction

### User feedback and final UI change
- User reviewed the vertical swipe Preview on iPhone and marked the two stacked up/down arrow controls as visually undesirable. In the screenshot, those controls also overlapped/clipped the month caption ("January 2027").
- Replaced the arrow controls with small **pagination dots**. Dots are real accessible month selectors; the current month is highlighted, and tapping a dot navigates to that month with the same direction-aware vertical slide.
- Removed the overlay control block entirely. The slide stage and pagination now occupy their own full-width grid rows. The month text has `min-width:0`, `width:100%`, normal whitespace and word wrapping so it cannot render behind a control. The dots flow below the month caption and may wrap if there are many months.
- Retained the vertical swipe-up / swipe-down behavior, monthly unique-day calculation, Jakarta-aware published schedule filtering, and lower `My Next Serving Schedule` content. No database, schedule business rule, or assignment-detail changes.
- Updated the schedule architecture regression test to assert tappable/selected dots, the direction-matched animation, no overlay positioning, and the text wrapping rules.
- Exact final commit: `af951bb5902a6c38349da13df52dae7245167a77`.
- Files updated in this iteration:
  - `src/features/schedule/components/ScheduleDisplayComponents.tsx` commit `f0d8eee2d4f83f98e4c3e8690b4c0224aafa167b`.
  - `src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css` commit `2931a93da24283c7016b2e95ff85ff59a8c00c0d`.
  - `tests/schedule/scheduleArchitecture_test.ts` commit `af951bb5902a6c38349da13df52dae7245167a77`.

### Exact-head CI and Preview
- All four required GitHub Actions workflows passed on exact final PR #340 head `af951bb5902a6c38349da13df52dae7245167a77`:
  - Phase 1 validation: `49727431365` — success (Deno suite, frontend build, rollback-only Staging SQL job).
  - Staging QA validation: `49727431474` — success.
  - Production branch validation: `49727431351` — success.
  - Monthly Smart Scheduler validation: `49727431522` — success; conditional Staging AI Worker deployment skipped.
- Fresh Preview deployment from the exact branch/SHA: `dpl_HS6SfDGH1gizB1jgn1D6Q2bbP26z`, READY, URL `https://gms-sound-scheduling-system-1fabfx87f-mike-s6.vercel.app`.
- Existing project's SSO protection remains enabled (`all_except_custom_domains`). The same release-branch Preview environment is Staging-backed, not Production.
- This is a successful build/deployment check, not authenticated visual verification on the user's phone. Await user's confirmation of dot appearance and full month caption on the actual iPhone viewport.

### Release boundary
- PR #340 remains OPEN, Draft, unmerged; base `main`; exact head `af951bb5902a6c38349da13df52dae7245167a77`.
- No Production database/migration/configuration/secret/Auth/RLS/PostgREST/Vercel Production setting, deployment or alias was changed. No merge to `main`; no new hosted resource; no Staging Worker deploy.
- Remaining release gates from the preceding audit (authenticated Preview issue #8/#9 acceptance, direct Production Data API exposed-schema proof, representative Staging write-mutex performance measurement, and final migration/recovery preflight) remain open and unchanged.


## 2026-12-16 — Continued release audit: request expiry, grouped-swap acceptance, mobile and template regressions

### Main schedule card — D-3 request-window feedback
- Static audit compared `ScheduleCard` with `MyUpcomingAssignments` and `useRequestActions.submitServingRequest`.
- The My Upcoming panel already hid actions after service start and disabled them after the D-3/11:59 PM WIB submission cutoff. The main Schedule card hid actions after service start but left them enabled after D-3, even though the action hook rejected the request.
- Updated `src/features/schedule/components/ScheduleDisplayComponents.tsx` to calculate both Jakarta service-start and request-cutoff state, disable both swap/replacement buttons after D-3, and show the actual D-3 deadline in a note. The action hook's existing independent service-start and cutoff rejection remains unchanged.
- Added regression test to `tests/schedule/scheduleArchitecture_test.ts` verifying both disabled controls, the date-specific cutoff note, and independent handler rejection.
- Schedule-card implementation commit: `1e02f16d1b564241e1a0eb193db4c702c7298881`; final test commit at the current head: `f4724d6758f09eb430d35b8eb66d541eedece37e`.

### Recipient grouped-swap acceptance expiry — frontend protection and remaining database gate
- Read-only inspection of existing Staging function `gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])` found it verified the recipient and pending response, validated selected offered assignments, and recorded `response_status='accepted'`, but did not recheck whether source or recipient services had started.
- The separate administrator execution RPC `gms_internal.admin_execute_grouped_swap_offer(uuid)` does revalidate that all source and selected target services are still published/upcoming in Asia/Jakarta after lock acquisition, so it rejects the eventual assignment exchange once an involved service has started. The missing recipient-response check could nevertheless leave an expired offer in an accepted/waiting state.
- Updated `src/features/requests/components/GroupedSwapOffers.tsx`: every source and target assignment must resolve to a schedule and pass `isScheduleUpcoming` before recipient acceptance is enabled; the click handler repeats the check; expired/unresolved offers display an explanation; Decline remains available. Added light/dark warning styles in `src/features/requests/components/RequestsInbox.css`.
- Added a Requests architecture regression verifying both-side start-time checks, complete resolution, disabled Accept, retained Decline, and expiry explanation.
- **Scope qualification:** this is a frontend interim guard only. It does not make the live response RPC secure against direct RPC invocation or a client that bypasses the UI. The Staging SQL function still requires a future database migration that rejects accept=true after any source or target service starts. No migration was created/applied for this finding in this continuation and no database function was modified. Keep this backend issue explicitly open until a separate reviewed migration is added to the release candidate, applied to existing Staging with authorization, and rollback-tested; Production migration/merge/deploy remains separately gated.
- Grouped swap UI commit: `f1a576a435ba179198da2f8bca6ca982fd8cec6f`; warning styles commit: `3ebf8a0f307d9ecc896522d5e9904c6fe7d95032`; grouped-swap regression commit: `5508c9e31432e3dc01e625bfda059184ad053af2`.

### Mobile availability and service-template audit
- Re-read Availability mobile servant picker styles. Checkboxes are explicitly native, fixed at 20 × 20 px (width/height/min/max), have zero margin/padding and `flex:none`; labels use a fixed 20px checkbox column plus shrinkable text, with responsive grid changes at 760px and 430px.
- Added `bulk availability servant checkboxes keep a fixed non-shrinking mobile hit area` to `tests/availability/availabilityArchitecture_test.ts`, asserting the fixed dimensions and text-wrapping layout (commit `6f009c8bf14ea02a8f56eaa17bf125957bc08228`).
- Re-read mobile service-template selection styles. At 760px and below, the selection header is a two-column grid; the Select all/Clear selection buttons remain side-by-side with 48px minimum height, centered text, outlined boundaries, and dark-theme styles. Add Service is placed on its own full-width row.
- Added `service-template save validates input, preserves admin authorization, and reports persistence outcomes` to `tests/schedule/scheduleArchitecture_test.ts` (final commit below). This checks the template form's name/location/time validation, saving state, surfaced errors, success refresh path, existing `service_templates` upsert conflict key, and mobile layout.
- Re-read save implementation: UI form blocks blank name/location and end time <= start time, displays errors, disables repeat save; `useScheduleActions.addServiceTemplate` requires active admin session and validates weekend day 0/6 and HH:MM times, throws on persistence error, refreshes data, and reports success.

### Live read-only RLS and admin predicate verification
- Production and Staging both show `public.service_templates` with RLS enabled.
- Both have authenticated `SELECT USING (true)`; INSERT `WITH CHECK (gms_internal.is_admin())`; UPDATE `USING` and `WITH CHECK` the same admin predicate; DELETE `USING` the same predicate.
- SQL privilege probe: anon has no INSERT privilege; authenticated has INSERT/UPDATE/DELETE SQL privileges, but actual row writes are restricted by the RLS admin predicate.
- In both environments, `gms_internal.is_admin()` is SECURITY DEFINER with pinned `search_path=pg_catalog, public, pg_temp` and returns true only for a `public.profiles` row where `id=auth.uid()` and `role='admin'`. No user-editable JWT metadata is used in this predicate.
- Re-read live temporal controls: direct `serving_requests` insert trigger in Production and Staging rejects a source service that has started and a swap target that has started, using Asia/Jakarta. Staging's newer bundled replacement request RPC also checks the service remains published and upcoming. Staging assignment-confirmation trigger rejects direct servant confirmation outside the private automatic D-1 transaction context. The administrator replacement-approval and grouped-swap execution RPCs revalidate the complete source/target bundle as future after lock acquisition.
- All of these queries were SELECT/catalog/function-definition inspections. No schema, RLS, ACL, Auth or data changes were made.

### Exact-head CI and Preview
- Current PR #340 exact head: `f82deb926e985f4fbbc1ab1cdb8663f584107c79`.
- All four required workflows passed on that exact head:
  - Phase 1 full validation: run `49734102319` — success (74/74 Deno steps, frontend build, 23/23 rollback-only Staging SQL steps).
  - Staging QA: run `49734102268` — success (28/28 Deno checks, frontend build, SQL source checks).
  - Production branch validation: run `49734102249` — success (unused TypeScript audit and build).
  - Monthly Smart Scheduler: run `49734102257` — success (Deno and frontend build); conditional Staging AI Worker deploy skipped.
- Exact-head existing-project Preview: deployment `dpl_2e19AFmknJuXjaQd6LmC6bkgxi2M`, READY at `https://gms-sound-scheduling-system-fn7q2djif-mike-s6.vercel.app`, source branch `release/2026-12-04`, exact SHA `f82deb926e985f4fbbc1ab1cdb8663f584107c79`.
- Existing project SSO protection remains enabled. Release Preview variables remain branch-scoped Preview-only and Staging-backed. No new hosted resource or AI Worker deploy.
- The Preview is built/deployed successfully but has not been authenticated or visually exercised by the user on their device. Issues #8/#9 remain open pending authenticated mobile/servant/admin acceptance.

### Exact current release boundary and unresolved gates
- PR #340 remains OPEN, Draft, unmerged and mergeable on `release/2026-12-04`, exact head `f82deb926e985f4fbbc1ab1cdb8663f584107c79`, base `main`.
- Production remains ACTIVE_HEALTHY, PostgreSQL 17.11, migration ledger 56 entries through `20261203152737`; Staging remains ACTIVE_HEALTHY, PostgreSQL 17.11, ledger 112 entries through `20261214043447`.
- No Production migration, database/data/secret/Auth/RLS/PostgREST configuration, Vercel Production setting/alias/deployment, merge to `main), or new hosted resource was changed.
- Existing release blockers remain: direct proof that Production Data API exposed schemas exclude `gms_internal`; representative Staging mutex write throughput and p50/p95/p99 latency measurements; authenticated Preview acceptance of #8/#9; final live migration crosswalk and operator-reviewed backup/recovery preflight.
- New explicit backend follow-up: add and separately authorize a Staging-tested DB expiry guard to `gms_internal.respond_grouped_swap_offer` before claiming grouped-offer accept expiry is enforced server-side. The current UI disables the action but direct RPC invocations can still record late acceptance; final admin execution blocks actual assignment transfer after service start.

**Next exact handoff:** PR #340 `f82deb926e985f4fbbc1ab1cdb8663f584107c79`; READY SSO-protected Staging-backed Preview above; all four required workflows green; grouped-swap recipient-response server-side expiry guard, authenticated user QA, Production exposed-schema proof, and representative mutex performance measurement remain open.


## 2026-12-16 — Corrected Upcoming Serving Days swipe indicator to match user's iPhone Smart Stack recording

### Clarification from user and source-video observation
- User corrected the prior interpretation: the request concerned the swipe indicator dots inside the GMS **Upcoming Serving Days** card, not the iOS Speech Controller / accessibility overlay. The earlier persistent horizontal row of clickable month dots was the wrong interpretation and has been removed.
- Inspected the exact uploaded recording `ScreenRecording_12-16-2026 09-35-04_1(1).mp4` frame by frame. The reference shows a pair of tiny dots arranged vertically at the right edge of the active widget/card stack; they appear during the vertical swipe and fade away once the swipe action finishes.
- Required behavior: transient right-edge position dots only while dragging/swiping, then hide automatically after the transition. They are not persistent controls and are not a horizontal row under the card text.

### Implemented interaction
- Updated `src/features/schedule/components/ScheduleDisplayComponents.tsx`:
  - Removed the persistent, clickable `my-days-month-pagination` row and month-selection buttons.
  - Added non-interactive vertical dot indicator at the right edge, mapped to the available month positions with the active month highlighted.
  - Dots become visible once a predominantly vertical gesture is detected (14px movement threshold), remain visible while dragging, and remain briefly through the month slide.
  - After a valid month change, indicator auto-hides after 900ms; CSS then fades opacity and hides visibility. Invalid/no-op gestures and touch cancellation hide it immediately. A pending hide timer is cleared during a new gesture and on component unmount.
  - Kept the month caption's wrapping and reserved 20px at the right of the slide stage so the dots cannot cover the label.
  - Kept vertical swipe-up/down month movement. Added keyboard ArrowUp/ArrowDown month navigation with `tabIndex=0` on the summary group for non-touch access.
- Replaced CSS in `src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css`:
  - `.my-days-swipe-indicator` is positioned at `right:12px`, `top:50%`, vertically stacked, pointer-events:none, initially `opacity:0` and `visibility:hidden`.
  - `.visible` state fades in; state removal fades out then hides. Dots are small 5px circular marks; active month uses the accent. Dark-mode contrast is included.
  - No permanent page-position row remains.
- Updated `tests/schedule/scheduleArchitecture_test.ts` to assert transient visibility on vertical move, auto-hide timer, cleanup/cancel, passive right-edge vertical dots hidden while idle, right-side text spacing, keyboard arrows, retained unique-day count and unchanged lower assignment detail panel.
- An initial Phase 1 test failed due to a quoting typo in the new literal assertion (`aria-hidden`). The log was inspected, the test string corrected to single quotes, and the entire CI suite rerun on the subsequent commit. The final rerun passed all checks.

### Exact current code and test revision
- Final PR #340 exact head: `38d6bcf962c9eef666586539b4de3f25d210c744`.
- Relevant commit sequence:
  - `c08c74875e73c1a6a7897d97141844152f229da3` — transient indicator state and gesture timer.
  - `5d935cd164842bc5fac3d011858e9493925192f7` — right-edge vertical dot styling and reserved caption space.
  - `281e4d292c337786542d75e58aedfb756a185648` — initial architecture-test update (contained the test-only quote typo).
  - `1313570e68b2dfa1925afb0a4f952f75fdce6956` — active-drag timer handling and keyboard navigation.
  - `89616cae7109fb81b5129e729f1158c58308a90f` — coverage for active swipe/keyboard behavior.
  - `38d6bcf962c9eef666586539b4de3f25d210c744` — test quote correction; final validated head.
- The lower `My Next Serving Schedule` content and monthly unique-day calculation remain unchanged. No DB/business-logic migration for this visual interaction.

### Exact-head validation and Preview
- All four required workflows passed on exact final head `38d6bcf962c9eef666586539b4de3f25d210c744`:
  - Monthly Smart Scheduler: run `49749289303` — success (19/19 Deno tests, frontend build; conditional isolated Staging Worker deploy skipped).
  - Production branch validation: run `49749289294` — success (9/9 jobs/steps including unused TypeScript audit and build).
  - Staging QA: run `49749289268` — success (28/28 Deno tests, frontend build, SQL regression source checks).
  - Phase 1 full validation: run `49749289346` — success (74/74 Deno steps, 8/8 frontend steps, 23/23 rollback-only Staging SQL steps).
- Current READY Preview deployment: `dpl_SVyAEsFqvSgyaRLRwAP1C4Z5Be9a`, URL `https://gms-sound-scheduling-system-hyh8bxz9e-mike-s6.vercel.app`, branch `release/2026-12-04`, exact SHA `38d6bcf962c9eef666586539b4de3f25d210c744`.
- Existing GMS Vercel project's SSO protection was verified enabled (`all_except_custom_domains`). No project/domain/Production alias changes. Existing release Preview remains Staging-backed; no hosted resource or AI Worker deployment.
- PR #340 remains OPEN, Draft, unmerged and mergeable. No Production migration, database/config/secret/Auth/RLS/PostgREST change, Production deployment or merge to main occurred.
- Authenticated iPhone visual verification remains pending from user. User should now see the transient right-edge vertical dot pair while swiping, then its disappearance after the motion finishes; no dots should remain visible while idle.

**Next handoff:** PR #340 SHA `38d6bcf962c9eef666586539b4de3f25d210c744`; READY Preview above; all four required workflows green; seek user's iPhone verification of the transient dots, then continue the separate outstanding release gates from previous audit.


## 2026-12-16 — Desktop redesign of personal serving summary and discoverable month controls

### User feedback and intent
- User shared a desktop screenshot of the personal schedule summary and said the highlighted row looked unattractive. They also pointed out that on desktop the Upcoming Serving Days month switcher was not discoverable unless the user happened to know to click/arrow through it.
- Preserve the approved mobile appearance and transient vertical swipe dots. Add a visible desktop affordance so month navigation is discoverable without relying on touch gestures.

### Implemented desktop redesign
- Updated `src/features/schedule/components/ScheduleDisplayComponents.tsx`:
  - Added a dedicated summary card heading and visible desktop-only **BROWSE MONTHS** control group.
  - Added small up/down icon buttons with explicit Next month / Previous month labels, focus behavior and disabled first/last month boundaries. Buttons call the same monthly navigation and slide logic; they do not change the unique-day count calculation.
  - Kept transient right-edge swipe dots, swipe-up/down gesture and 900ms auto-hide specifically for touch swipes. Desktop button clicks and keyboard navigation do not flash swipe dots.
  - Reorganized My Next Serving Schedule markup into a compact title/date header, church/location label, and responsive service-card grid. Date, service names, times and servant role remain unchanged.
- Updated `src/features/schedule/components/ScheduleWorkspace.css`:
  - Desktop summary ratio is now `minmax(260px,.9fr) minmax(0,2.1fr)`, with improved spacing and min-height for the Upcoming Serving Days card.
  - Larger monthly count and clearer description.
  - My Next Serving Schedule title and date share a compact header; service cards flow into responsive columns (`auto-fit`, minimum 210px) rather than stretching every service across the full panel.
  - On <=600px, the existing single-column summary is retained; service cards stack full-width, and the desktop navigation controls are hidden.
  - Dark theme variants for the new date badge and location labels are included.
- Updated `src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css`:
  - Added low-profile desktop up/down controls labelled BROWSE MONTHS, with clear hover, keyboard focus, disabled and dark-theme states.
  - Controls are hidden at the mobile breakpoint, leaving the mobile swipe / transient-dot experience as previously approved.
- Updated `tests/schedule/scheduleArchitecture_test.ts` to protect desktop navigation boundaries/ARIA semantics, the compact date header, service-grid markup, mobile control hiding, desktop proportions, and stacked mobile service layout while preserving the mobile gesture and transient dots.
- Changed files:
  - `src/features/schedule/components/ScheduleDisplayComponents.tsx` final blob `6cb8f5e611c42beef3f5d0d35e18999647c38a1c`
  - `src/features/schedule/components/ScheduleWorkspace.css` final blob `4edaa704cfd7d8b1e66735e5d42a2c09509850ed`
  - `src/features/schedule/components/ScheduleWorkspace-MyDaysCarousel.css` final blob `597485f57dbef5b3dd1dd3f49bcec57b79ab8fa8`
  - `tests/schedule/scheduleArchitecture_test.ts` final blob `4c4f674168615858c7d52c52add516a444644329`
- Exact final PR #340 head: `0fe489a0aa1bae928b792569cf71fdcf9d6fbf48`.

### Exact-head validation and Preview
- All four required workflows passed on exact head `0fe489a0aa1bae928b792569cf71fdcf9d6fbf48`:
  - Phase 1 full validation: run `49752869034` — success (74/74 Deno steps, 8/8 frontend steps, 23/23 rollback-only Staging SQL steps).
  - Staging QA: run `49752869185` — success (28/28 Deno checks, frontend build and SQL source checks).
  - Production branch validation: run `49752869342` — success (unused TypeScript audit and build).
  - Monthly Smart Scheduler: run `49752869181` — success (19/19 Deno checks and frontend build); conditional isolated Staging AI Worker deploy skipped.
- Exact-head Preview deployment: `dpl_CAgApamTxgTua4Y7qFqVqEk7JfkG`, READY at `https://gms-sound-scheduling-system-ezv6owg1h-mike-s6.vercel.app`, source branch `release/2026-12-04`, exact SHA `0fe489a0aa1bae928b792569cf71fdcf9d6fbf48`.
- Existing GMS Vercel project SSO protection verified still enabled (`all_except_custom_domains`); preview remains in existing project and uses branch-scoped Staging-only environment variables. No Worker deploy or new hosted resource.
- PR #340 remains OPEN, Draft, unmerged and mergeable. Production remains untouched; no migrations, Production config, aliases or deployment changes.
- Visual verification at the user's actual desktop resolution is still pending; automated source/build/CI checks are green.

**Next handoff:** PR #340 `0fe489a0aa1bae928b792569cf71fdcf9d6fbf48`; READY Preview above; ask the user to review desktop proportions, service-grid density and discoverable month controls, while checking mobile swipe dots remain transient.


## 2026-12-16 — Grouped-swap recipient response expiry guard committed and applied to Staging

### Audit findings confirmed
- Read-only review of both Production and Staging confirmed that `gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])` could record `response_status='accepted'` without re-checking that the parent `serving_requests.status` was still `pending`, and without revalidating all source/target schedules as published and upcoming in Asia/Jakarta.
- The administrator execution RPC already revalidated the accepted bundle before changing assignments, so this issue was an incorrect recipient response state / stale accepted offer, not a path to bypass the final atomic assignment exchange.
- `grouped_swap_offers` and `grouped_swap_offer_items` have RLS-enabled read policies for authenticated participants/admins, but authenticated users have no direct UPDATE/INSERT/DELETE privilege or policies. The private response RPC behind the public invoker wrapper is the relevant client acceptance write path.
- The existing `grouped_swap_require_full_acceptance` trigger still enforces that all offered target assignments are selected; the new function preserves that full-bundle constraint.
- The existing UI in `GroupedSwapOffers.tsx` already places offers whose parent request is not pending into Past Offers. The backend guard is still required to defend direct RPC invocation.
- A Staging historical row was found where the offer response remained `pending` while the parent request was `declined`; it remained in Past Offers in the UI. Another accepted/declined historical combination also exists. No cleanup/data correction was performed; the new migration only blocks future late acceptance.

### Tracked migration and implementation
- The migration SQL file was generated using the official Supabase CLI v3.6.0 via a one-time GitHub Actions runner command `supabase migration new gms_grouped_swap_recipient_expiry_guard`; generated initial path `20261216092300_...`.
- The Supabase Staging `apply_migration` action assigned migration version `20261216092829`; the tracked file and Deno test path were reconciled to the exact applied version:
  - `supabase/migrations/20261216092829_gms_grouped_swap_recipient_expiry_guard.sql`
- The one-time helper workflow `.github/workflows/_bootstrap_grouped_swap_expiry_migration.yml` was removed after the CLI-generated migration file was committed; no helper workflow remains.
- Migration replaces only the private `gms_internal.respond_grouped_swap_offer(uuid,boolean,uuid[])` implementation. It preserves:
  - `SECURITY DEFINER` and pinned `search_path = pg_catalog, public, pg_temp`;
  - the existing public SQL invoker wrapper and execution ACL;
  - the global scheduling write mutex before row locks (Staging already had it; Production receives it from candidate migration `20261210175558` before this migration is ordered/applied);
  - recipient identity and offer-pending checks;
  - decline behavior even if the parent request has been resolved or a service has started;
  - source assignment fallback for legacy single-source offers;
  - the full-offer selection trigger and no direct assignment mutation by the recipient response RPC.
- New accept path rejects null accept/decline flag, a parent request that is missing or not pending, invalid/missing/duplicate source IDs, missing/unavailable source service rows, and any target offer item that is missing, assigned to a different recipient, mismatched to offer date/location, unpublished, or already started.
- It locks the parent request, offer, schedule and assignment rows after acquiring the global mutex. It captures `clock_timestamp()` after lock acquisition and uses that value for Asia/Jakarta service-start checks and `responded_at`; this avoids using transaction-start `now()` after a lock wait.
- Decline remains allowed and sets the offer declined; the linked request is set declined only if it was still pending.
- Static regression was added to `tests/requests/groupedSwapOfferMigration_test.ts`, asserting the parent-state guard, source and target start/publish validation, clock_timestamp usage, global mutex, function security/search_path, decline path order, and that recipient response never mutates assignments.
- Final tracked migration path and test are in PR #340 exact head `80badabaf8531408f13ce7373c8ddaa405cc1592`.

### Staging application and runtime verification
- Applied only to Staging project `uurgomjrsvzfmcpsnitu` using the migration tool. Staging migration ledger now has **113** entries and ends at:
  - `20261216092829 gms_grouped_swap_recipient_expiry_guard`.
- Read-only verification after application confirms:
  - private response function exists in `gms_internal`;
  - `SECURITY DEFINER=true`;
  - `search_path=pg_catalog, public, pg_temp`;
  - authenticated EXECUTE true, anon EXECUTE false;
  - global mutex present;
  - parent request pending guard present;
  - `clock_timestamp()` and Asia/Jakarta service-start guard present;
  - decline path remains present;
  - public `respond_grouped_swap_offer` wrapper remains a SQL SECURITY INVOKER wrapper to the private implementation.
- Runtime probe was executed in a single outer transaction and rolled back:
  1. Temporarily linked an otherwise unlinked auth user to the recipient servant of an existing stale offer and temporarily set its declined parent request to pending.
  2. Called the public invoker response RPC as that recipient; the already-started source service was rejected with the expected source-expiry error.
  3. Restored the request to declined inside the transaction and called accept again; it was rejected with the expected parent-request-not-pending error.
  4. Called decline; the offer changed to declined inside the transaction, confirming decline remains available.
  5. Rolled back the outer transaction.
- Post-rollback verification confirmed the fixture is unchanged: offer is still `pending`, parent request still `declined`, and the temporary recipient auth-user link is absent. No Staging offer, request, assignment, or servant data change persisted.
- Staging project remains `ACTIVE_HEALTHY`, PostgreSQL 17.11. Post-migration issues are unchanged from the preceding baseline: leaked-password protection warning; two informational RLS-enabled/no-policy findings (`gms_internal.assignment_operation_context`, `public.serving_push_queue`); 17 informational unused-index findings. No new advisory was introduced by the function replacement.

### Exact-head CI and Production boundary
- PR #340 remains OPEN, Draft, unmerged and mergeable; exact current head `80badabaf8531408f13ce7373c8ddaa405cc1592`, base `main`.
- All four required workflows passed on exact head:
  - Phase 1 full validation: run `49764373895` — success (74/74 Deno, 8/8 frontend, 23/23 rollback-only Staging SQL steps).
  - Staging QA: run `49764373874` — success (28/28 Deno, frontend and SQL source checks).
  - Production branch validation: run `49764373908` — success.
  - Monthly Smart Scheduler: run `49764373887` — success (19/19 Deno and frontend build; conditional Staging AI Worker deployment skipped).
- Production project `zqpmzvhudxprzdfijrtu` remains `ACTIVE_HEALTHY`, PostgreSQL 17.11, migration ledger **56** entries, latest `20261203152737 gms_serving_request_d3_calendar_cutoff`. No Production DDL/migration/function/config/data/Auth/RLS/PostgREST/secret/alias/deployment change was made.
- Staging only has the new response expiry guard. Production will receive it only when the reviewed PR migration bundle is separately approved and applied; do not claim Production protection is active yet.
- No new hosted resource, Vercel sandbox, desktop, or AI Worker deployment was created. The temporary Supabase CLI bootstrap workflow was removed. Existing Vercel Preview remains SSO-protected and Staging-backed; the front-end code did not change in this migration-only/test-file revision, so no new Preview deployment was needed.

### Remaining release gates
- Production Data API/PostgREST exposed schema must still be directly proven to exclude `gms_internal`.
- Representative concurrent Staging mutex write latency/throughput (p50/p95/p99) remains open; previous synthetic contention runs and current rollback-only SQL suite are not application-level performance evidence.
- Authenticated Preview acceptance for existing issues #8/#9 remains outstanding.
- Final live Production migration crosswalk plus operator-reviewed backup/recovery preflight remains required before any Production application.
- The new grouped-swap recipient expiry guard is now **implemented and Staging-verified**, but not Production-applied until the PR's separately approved release.

**Next handoff:** PR #340 `80badabaf8531408f13ce7373c8ddaa405cc1592`; Staging ledger version `20261216092829` contains the new guard; all four required CI workflows green; Production remains unchanged; PostgREST exposed-schema proof, representative mutex performance, authenticated issue #8/#9 acceptance, and Production migration/recovery preflight remain open.


## 2026-12-16 — Administrator swap approval time eligibility hardened; QA Preview refreshed

### Audit finding and UI fix
- Follow-up read of issues #8 and #9 showed the recipient grouped-swap Accept path had been protected, but the separate administrator **Approve accepted swap** path still computed reviewability from publication state, recipient ownership, acceptance response and cross-church conflicts only. It did not check whether every source and recipient service had already started.
- The server-side administrator execution RPC already revalidated the source and target bundle and refused the actual assignment exchange after service start; therefore the remaining gap was an enabled/misleading admin button, not a backend exchange bypass.
- Updated `src/features/requests/components/RequestsPanel.tsx`:
  - Imports shared `isScheduleUpcoming` (Asia/Jakarta start-time comparison).
  - Legacy swaps now require both source and target schedules to remain upcoming, in addition to published status and recipient-assignment ownership.
  - Grouped swaps now require every source assignment in the original bundle to resolve, remain published/upcoming, and belong to the requester; every offered target item must resolve, remain published/upcoming, and belong to the recipient.
  - The Approve button remains disabled unless all prior review checks and all start-time checks pass.
  - A clear status message explains that approval is unavailable because a source/recipient service has started or is unavailable. The independent **Decline request** action remains available.
- Added Deno architecture regression to `tests/requests/requestArchitecture_test.ts`, asserting legacy and grouped bundle time checks, all-source resolution, button disablement, status explanation, and preserved decline control.
- Exact code/test commits:
  - RequestsPanel implementation commit `83f15f4e6f252ebbb80285d18c8ce52a6130786f`.
  - Regression test / exact PR head `30c51f1c914b881d8fef1bfe3bac83675e7bf508`.

### Exact-head CI and QA Preview
- All four required workflows passed on exact PR #340 head `30c51f1c914b881d8fef1bfe3bac83675e7bf508`:
  - Phase 1 full validation: run `49766018053` — 74/74 Deno, 8/8 frontend, 23/23 rollback-only Staging SQL steps.
  - Staging QA: run `49766018079` — 28/28 Deno, 8/8 frontend, 5/5 SQL source checks.
  - Production branch validation: run `49766018058` — success, including unused TypeScript audit and build.
  - Monthly Smart Scheduler: run `49766018011` — 19/19 Deno and frontend build; conditional isolated Staging AI Worker deploy skipped.
- Fresh existing-project Preview from exact code SHA:
  - Deployment `dpl_ECCUQzvvZ7AEzNAkYyZDUB7t4K6t`, state READY.
  - URL `https://gms-sound-scheduling-system-pakyca0zc-mike-s6.vercel.app`.
  - Branch `release/2026-12-04`, exact SHA `30c51f1c914b881d8fef1bfe3bac83675e7bf508`.
- Existing project's SSO protection was verified enabled (`all_except_custom_domains`). All four release branch environment variables are scoped to Preview only, branch `release/2026-12-04`, and documented as Staging Supabase URL/key, Staging VAPID public key and Staging AI Worker endpoint. No Production environment values were surfaced or changed; hidden Production env count reported zero.
- No database or migration changes were made for this UI follow-up. Staging retains the grouped-swap expiry migration `20261216092829` from the previous audit step. No AI Worker deploy or new hosted resource.

### Issues #8 and #9 — code checks versus manual acceptance
- Re-fetched issues #8 and #9; both remain OPEN and have no new user-authored comments.
- Read-only source audit confirms:
  - `isScheduleUpcoming` compares service start in Asia/Jakarta and fails closed for malformed/impossible date/time strings.
  - `useScheduleWorkspace` selects the next schedule and upcoming lists using that actual service-start helper, sorted by service date/time; its clock refreshes every 30 seconds.
  - `MyUpcomingAssignments` refreshes eligibility every 30 seconds and on page visibility change; swap/replacement buttons are rendered only before service start and disabled after D-3.
  - Main `ScheduleCard` request buttons are rendered only while upcoming, disabled after D-3 and show exact D-3 23:59 WIB deadline.
  - `useRequestActions.submitServingRequest` independently checks service start and D-3 before entering swap/replacement flow, and rechecks after the replacement reason dialog to cover midnight/service edits. Corresponding DB triggers/RPCs provide the server-side enforcement already audited.
  - Service-template save still has input validation, async loading/error/success handling; action hook requires active admin session and validates weekend/time payload; both Production and Staging RLS protect service-template mutations with `gms_internal.is_admin()` as verified in the earlier audit.
  - Mobile availability checkboxes have fixed 20×20 dimensions and fixed non-shrinking layout, with regression coverage.
  - Grouped recipient Accept is guarded by both the frontend and the newly Staging-applied private response RPC expiry migration. Admin approval of grouped/legacy swaps now also disables after any involved service start.
- Nevertheless, the tickets' final acceptance explicitly depends on authenticated end-user/browser checks. I did not close either issue and have not claimed actual authenticated mobile/servant/admin visual QA. User-side Preview acceptance remains the remaining ticket gate.

### Current branch / environment boundary
- PR #340 remains open, Draft, unmerged; exact head `30c51f1c914b881d8fef1bfe3bac83675e7bf508`, base `main`.
- Production remains ACTIVE_HEALTHY, migration ledger 56 entries through `20261203152737`.
- Staging remains ACTIVE_HEALTHY, migration ledger 113 entries through `20261216092829`.
- New grouped-swap recipient response guard is implemented and applied only to Staging. No Production migration, database, configuration, secret, Auth, RLS, PostgREST, Vercel Production setting, alias or deployment change occurred.
- The Production PostgREST exposed-schema proof remains open: the connected Supabase tools do not expose Management API `GET /v1/projects/{ref}/postgrest`; SQL role configs/cache counts are insufficient evidence. Supabase docs identify the Management API endpoint as authoritative, but no connected action currently reads it.
- Representative real Staging write-mutex p50/p95/p99 throughput/latency measurement remains open; rollback-only SQL regressions and earlier synthetic contention probes do not establish API-level workload performance.
- Final live Production migration crosswalk and operator-reviewed backup/recovery preflight remain required before any Production application.

**Next handoff:** PR #340 `30c51f1c914b881d8fef1bfe3bac83675e7bf508`; READY Preview `https://gms-sound-scheduling-system-pakyca0zc-mike-s6.vercel.app`; all four required workflows green; issues #8/#9 still open for authenticated acceptance; grouped-swap guard applied only on Staging; Production remains untouched; PostgREST exposed-schema proof and representative mutex performance remain open.

## 2026-12-16 — Staging mutex workload measurements expanded to schedule and assignment RPCs

This section supersedes the earlier statement above that representative write-mutex measurements remain wholly pending. The database-level assessment is now partially complete across the main application write categories. It remains incomplete for end-to-end HTTP/PostgREST/edge/browser latency and there is no agreed numeric SLO threshold.

### Benchmark method and boundary
- All benchmarks used existing GitHub Actions hosted runners and the existing Staging-only STAGING_DATABASE_URL secret. Each temporary workflow guarded that the database URL contained Staging project ref uurgomjrsvzfmcpsnitu; no Production credentials were used.
- PostgreSQL Staging version: 17.11. Client: pgbench 18.7. Workloads were bounded (approximately 15 seconds per concurrent run) and measured individual pgbench transaction latencies to calculate p50/p95/p99 and throughput.
- All write workloads ran as the relevant authenticated member/admin identity and deliberately forced a sentinel exception inside a subtransaction after the application write and triggers ran. The subtransaction rollback undid the write and any audit/notification side effects before the pgbench transaction completed.
- These are database-level measurements from direct Postgres sessions, not browser-to-API measurements. They must not be presented as HTTP/PostgREST edge/network latency or as a general capacity guarantee.

### Benchmark 1 — replacement-request application RPC
- Successful final workflow run 49778630182 (One-time Staging mutex RPC benchmark); the earlier incorrect session-setup attempt failed before issuing RPC work and was corrected.
- Workload: public invoker wrapper create_replacement_request_bundle(uuid,uuid[],text) calling its private implementation; complete three-assignment Staging servant block on 2026-12-20; eight concurrent clients.
- Single-client baseline: 27 transactions over 5.93 s; 4.55 tx/s; p50 145.15 ms, p95 254.74 ms, p99 298.66 ms, mean 155.73 ms, min 144.56 ms, max 298.66 ms. Small baseline sample.
- Eight clients: 753 transactions over 15.98 s; 47.12 tx/s including connection startup (pgbench 53.07 tx/s excluding initial connection time); 0 failed transactions; p50 141.41 ms, p95 150.72 ms, p99 609.05 ms, mean 150.53 ms, min 136.06 ms, max 689.14 ms.
- Postflight verified zero benchmark request rows persisted, zero waiting mutex contenders, zero active benchmark sessions.

### Benchmark 2 — availability write plus authenticated member reads
- Successful workflow run 49779926904 (One-time Staging mixed write-read workload).
- Four writers inserted a future dated servant_availability row using the normal authenticated self-service path (RLS, mutex, ownership/deadline/creator and notification triggers); each transaction read published schedules/assignments while holding the mutex and then rolled the write/notification side effects back. Four other authenticated clients concurrently read published schedules joined to assignments.
- Availability-write-plus-in-transaction-read stream: 391 transactions over 15.88 s; 24.63 tx/s wall (pgbench 27.35 tx/s excluding initial connection); 0 failed transactions; p50 124.09 ms, p95 262.46 ms, p99 895.56 ms, mean 146.14 ms, max 1006.13 ms.
- Authenticated member schedule-read stream: 473 transactions over 15.87 s; 29.80 tx/s wall (pgbench 32.87 tx/s excluding initial connection); 0 failed transactions; p50 121.09 ms, p95 123.25 ms, p99 124.88 ms, mean 121.39 ms, max 135.52 ms.
- Postflight verified zero benchmark availability rows persisted, zero waiting mutex contenders, zero active benchmark sessions; Staging remained ACTIVE_HEALTHY.
- Anonymous table reads are intentionally revoked by migration 20261118000000_gms_anonymous_public_privilege_hardening.sql; current Staging anon has no SELECT privilege on schedules, assignments or servant_availability. That hardening migration states GMS workspace data requires authentication. These metrics are authenticated member reads, not anonymous guest reads. Do not grant anon access merely for benchmarking.

### Benchmark 3 — admin assignment mutation and schedule save plus member reads
- Successful corrected workflow run 49781696423 (One-time Staging schedule and assignment mixed workload). The first run 49781446690 completed all SQL workload processes with zero failed transactions but its metrics parser also read the .sql source file and postflight was skipped; it was corrected and rerun. The successful corrected run included postflight.
- Workload: two authenticated admin clients called public invoker wrapper admin_bulk_assignments_grouped(jsonb,text) to temporarily remove a FOH assignment and two admin clients called admin_save_schedule_with_assignments(uuid,jsonb,jsonb) with the current service/two-assignment snapshot; four authenticated member clients concurrently read published schedules joined to assignments. Each write RPC and its audit/notification side effects rolled back in a subtransaction.
- Admin assignment mutation: 201 transactions over 15.88 s; 12.65 tx/s; 0 failed; p50 132.59 ms, p95 199.94 ms, p99 398.04 ms, mean 143.07 ms, max 480.99 ms.
- Admin schedule save: 202 transactions over 15.88 s; 12.72 tx/s; 0 failed; p50 132.40 ms, p95 202.12 ms, p99 392.99 ms, mean 142.35 ms, max 480.69 ms.
- Authenticated member read under admin writes: 471 transactions over 15.88 s; 29.65 tx/s; 0 failed; p50 121.27 ms, p95 124.05 ms, p99 128.79 ms, mean 121.71 ms, max 139.18 ms.
- Postflight verified schedule remained published with original updated_at, its two original assignments and FOH owner/role mapping were restored, audit-log and member-notification counts matched pre-run baselines, and zero waiting mutex contenders/active benchmark sessions remained.

### Interpretation and remaining performance scope
- These samples cover four important database write surfaces: replacement-request RPC, self-service availability, admin assignment mutation and admin schedule save. Authenticated member schedule reads were sampled alongside availability writes and admin writes.
- Member-read p95/p99 remained about 124/129 ms during the admin assignment/schedule write mix; availability writes showed a longer tail (p99 895.56 ms) under four concurrent writers. The sample sizes and run lengths are bounded and short; there is no agreed SLO to declare passed.
- The database-level benchmark does not measure the browser/PostgREST/edge/network path. Staging PostgREST logs still did not provide request-duration records, so end-to-end latency remains unmeasured. Do not infer public guest access is slow or fast from these numbers; the GMS database intentionally requires authentication for workspace access.
- No rate limiting was added and no Production workload was run. Do not add rate limiting as a substitute for understanding a measured write tail.

### Temporary workflow/resource cleanup
- Temporary benchmark workflows removed from release/2026-12-04 and verified absent: .github/workflows/_staging_mutex_rpc_benchmark.yml, .github/workflows/_staging_mutex_mixed_workload.yml and .github/workflows/_staging_mutex_schedule_assignment_workload.yml.
- No hosted project, Vercel Sandbox, new database, Edge Worker, persistent CI resource or paid service was created. All benchmark use was through an ephemeral existing GitHub Actions runner.
- Latest benchmark run Staging project remained ACTIVE_HEALTHY; Staging ledger remained 113 entries through 20261216092829; Production ledger remained 56 entries through 20261203152737.

### Runbook and current release gate status
- Updated docs/release/PRODUCTION_MIGRATION_RUNBOOK_2026-12-16.md to include all three benchmark groups, exact percentiles, anonymous-access boundary and remaining end-to-end limitation.
- PR #340 latest head following this runbook update is 5541dbde7a1b6fb0c4e783cbb26d56fbade3332f; PR remains open, Draft, unmerged, mergeable. Four required PR workflows were in progress/queued at the moment of this brain update; refresh exact-head CI before handoff.
- Staging migration 20261216092829_gms_grouped_swap_recipient_expiry_guard.sql remains applied and verified only in Staging.
- Production remains ACTIVE_HEALTHY, 56 migration entries through 20261203152737, and unchanged.
- Production PostgREST exposed-schema configuration remains an explicit blocker; connected Supabase tools still cannot call authoritative Management API GET /v1/projects/{ref}/postgrest.
- Issues #8/#9 remain open for authenticated servant/admin browser acceptance on the protected Staging Preview.
- Final Production migration crosswalk and operator-reviewed backup/recovery preflight remain mandatory; no merge, Production migration, Production deployment or settings change is authorized by this work.

**Next handoff:** latest PR head 5541dbde7a1b6fb0c4e783cbb26d56fbade3332f; runbook includes 14 Staging-recorded candidate migrations and three bounded mutex workload groups; all temporary benchmark workflows removed; performance is now partially evidenced at the database layer, while end-to-end HTTP latency, direct PostgREST exposed-schema proof, authenticated Preview acceptance and Production preflight remain open.
## 2026-12-16 — Exact-head CI and release boundary refreshed after benchmark runbook update

- PR #340 exact current head: 5541dbde7a1b6fb0c4e783cbb26d56fbade3332f, base main, OPEN, Draft, mergeable and unmerged.
- All four required workflows passed on exact head 5541dbde7a1b6fb0c4e783cbb26d56fbade3332f:
  - Staging QA run 49782114951: 28/28 Deno, 8/8 frontend and 5/5 SQL regression-source checks.
  - Phase 1 full validation run 49782114972: 74/74 Deno, 8/8 frontend and 23/23 rollback-only Staging SQL steps.
  - Production branch validation run 49782115040: 9/9 steps passed.
  - Monthly Smart Scheduler run 49782114975: 19/19 Deno and 8/8 frontend; isolated Staging AI Worker deploy skipped by workflow condition.
- Updated Production migration runbook file SHA: e573cbec1f0e5b03521b68b26b05ed94331aceab. It now contains the 14-migration Staging manifest, Staging-only grouped-swap expiry guard, all three bounded mutex benchmark groups, exact p50/p95/p99 and throughput metrics, anonymous-read security boundary, and remaining end-to-end HTTP limitation.
- The final PR diff contains no temporary benchmark workflow files. Verified absent: _staging_mutex_rpc_benchmark.yml, _staging_mutex_mixed_workload.yml, _staging_mutex_schedule_assignment_workload.yml, and _bootstrap_grouped_swap_expiry_migration.yml.
- Existing protected QA Preview remains READY at https://gms-sound-scheduling-system-pakyca0zc-mike-s6.vercel.app (deployment dpl_ECCUQzvvZ7AEzNAkYyZDUB7t4K6t), SSO enabled, exact application code SHA 30c51f1c914b881d8fef1bfe3bac83675e7bf508. No new deployment was needed for the later documentation-only changes.
- Production remains ACTIVE_HEALTHY with 56 migration entries through 20261203152737. Staging remains ACTIVE_HEALTHY with 113 entries through 20261216092829. No Production DDL, data, Auth/RLS, PostgREST configuration, secrets, Vercel Production settings, aliases, or deployments were changed.
- Issues #8 and #9 remain OPEN pending authenticated servant/admin browser acceptance. Production Management API/PostgREST exposed-schema proof remains unavailable from connected tools and remains a release blocker. End-to-end HTTP/PostgREST/browser latency and an agreed SLO remain unmeasured. Final live Production migration crosswalk plus operator-reviewed backup/recovery preflight remains required.

**Current handoff:** PR #340 head 5541dbde7a1b6fb0c4e783cbb26d56fbade3332f; all four required CI workflows green; current SSO-protected Preview READY and Staging-backed; Staging expiry migration and bounded database performance tests verified; Production remains untouched; issues #8/#9, PostgREST exposed-schema proof, end-to-end latency/SLO and Production preflight remain open.
## 2026-12-16 — Fresh Production/Staging security-advisor and PostgREST gate comparison

### Authoritative schema-config gate remains unresolved
- Read-only Production checks show `gms_internal` schema USAGE true for `authenticated` and `service_role`, false for `anon`. `authenticated` has EXECUTE on the two private availability-removal implementations in `gms_internal` after migration 13; anon does not. Production's hosted API exposed-schema list must therefore exclude `gms_internal`.
- Production `authenticator.rolconfig` contains only `session_preload_libraries=supautils, safeupdate`, `statement_timeout=8s`, and `lock_timeout=8s`; `current_setting('pgrst.db_schemas',true)` and `current_setting('pgrst.db_extra_search_path',true)` are NULL. The database SQL settings are not the hosted PostgREST config.
- Fresh Production PostgREST log search for schema/config events in the last 24 hours returned no matching entries. Staging's current cache reload logged 22 Relations, 30 Relationships, 37 RPCs, but does not state which schemas are exposed. Counts are not conclusive.
- The connected Supabase app tool list was re-enumerated: it provides project metadata, SQL, migrations, logs, issues, branches, etc., but no hosted PostgREST/project-config read action. No connected credentialed Management API caller was available.
- Official Supabase Management API reference documents GET `/v1/projects/{ref}/postgrest`, returning `db_schema`; OAuth scope is `rest:read` and fine-grained token permission is `data_api_config_read`. The newer GET `/v2/projects/{ref}/config` response includes `api.db_schema`; its fine-grained token permissions also include `data_api_config_read`. See https://supabase.com/docs/reference/api/v1-get-postgrest-service-config and https://supabase.com/docs/reference/api/v2-get-project-config.
- Do not close the gate until the exact Production `db_schema` value is captured from the authoritative API/dashboard, or a conclusive authorized API negative/positive probe is captured. Do not change config to perform the test.

### Production/Staging security advisor comparison (warning threshold, 2026-12-16)
- Production warning scan (complete; no critical findings returned at warning threshold): Auth leaked-password protection disabled (one warning); `authenticated_security_definer_function_executable` (two affected functions); `extension_in_public` for pg_net (one warning).
- Production catalog: `public.admin_review_availability_removal(uuid,boolean)` and `public.request_availability_removal(uuid)` are SECURITY DEFINER; authenticated EXECUTE true, anon EXECUTE false.
- Staging warning scan (complete; no critical findings returned at warning threshold): leaked-password protection disabled is the sole warning; the two public SECURITY DEFINER availability-removal findings and extension-in-public finding are absent.
- Staging catalog confirms migration 13 worked: both privileged implementations live in `gms_internal` as SECURITY DEFINER; corresponding public signatures are SECURITY INVOKER wrappers; authenticated EXECUTE true and anon EXECUTE false. `authenticated` still has `gms_internal` USAGE and the private functions' authenticated EXECUTE grant, so actual Data API exclusion of `gms_internal` remains mandatory.
- Production pg_net is version 0.20.4 in `public`; Staging pg_net is version 0.20.4 in `extensions`. Existing `docs/release/PRODUCTION_PARITY_RELEASE_RUNBOOK_2026-11-23.md` records pg_net 0.20.4 as non-relocatable and warns that moving it requires replacement/reinstallation; do not move it during this release.
- The prior parity runbook records the user's confirmation that leaked-password protection is a Supabase Pro-only Auth feature unavailable on the current plan. It remains disabled in both environments and is not a release action absent a subscription change.
- Informational RLS-enabled/no-policy findings for `gms_internal.assignment_operation_context` and `public.serving_push_queue` are deliberate; prior parity record states no anon/authenticated table privileges. Do not add permissive policies.
- Updated `docs/release/PRODUCTION_MIGRATION_RUNBOOK_2026-12-16.md` with these findings and exact config API requirement. Runbook file SHA `94dc6d056c596f6e3a1f087457c899ae8c5fc14e`.

### Latest exact migration crosswalk (read-only, 2026-12-16)
- Production ledger remains 56 entries through `20261203152737 gms_serving_request_d3_calendar_cutoff`.
- Staging ledger remains 113 entries through `20261216092829 gms_grouped_swap_recipient_expiry_guard`.
- Parsed the runbook's full 14-row manifest against both fresh live ledgers: **all 14 are absent from Production and present in Staging**. No missing/partial migration version was observed.

### Current PR/CI handoff after runbook security update
- PR #340 current head `c155a728f76ee5bf909473194b2332a4aa3c9dba`; OPEN, Draft, unmerged, mergeable, base `main`.
- Commit comparison from previous PR head `5541dbde7a1b6fb0c4e783cbb26d56fbade3332f` confirms exactly one changed file: `docs/release/PRODUCTION_MIGRATION_RUNBOOK_2026-12-16.md` (19 additions, 6 deletions). No application or SQL file changed.
- Four exact-head required PR workflows were running at the point of this note: Phase 1, Staging QA, Production branch validation, Monthly Smart Scheduler. Refresh them before handoff.
- Issues #8 and #9 remain open with no new issue comments; authenticated user/browser acceptance is still outstanding.
- Existing Preview remains the same SSO-protected READY deployment for application-code SHA `30c51f1c914b881d8fef1bfe3bac83675e7bf508`, URL https://gms-sound-scheduling-system-pakyca0zc-mike-s6.vercel.app. A new Preview is unnecessary for documentation-only changes.
- Production and Staging remain `ACTIVE_HEALTHY`. No Production DDL/migration/data/Auth/RLS/PostgREST configuration/secret/alias/deployment change was made.

**Next handoff:** PR #340 head `c155a728f76ee5bf909473194b2332a4aa3c9dba`; all 14 candidate migrations cross-checked absent in Production/present in Staging; fresh advisor scan confirms migration 13 resolves the two public availability-removal SECURITY DEFINER findings in Staging; direct Production Data API `db_schema` proof is still the hard security blocker; issues #8/#9 authenticated QA and Production recovery/migration preflight remain outstanding.
## 2026-12-16 — Data API exposure gate extended to include pg_net `net` schema

- Additional read-only catalog review found that the installed `pg_net` extension member functions are actually located in schema `net` in both Production and Staging. In both projects `anon`, `authenticated`, and `service_role` have schema USAGE on `net`; extension member functions including `net.http_get`, `net.http_post`, `net.http_delete`, `net.http_collect_response`, and related helpers have EXECUTE for `anon` and `authenticated` as well as service_role.
- The `pg_extension.extnamespace` value differs (`public` in Production and `extensions` in Staging), but the actual pg_net member-function namespace is `net` in both. Production's pg_net version is 0.20.4 and non-relocatable. Existing parity runbook explicitly defers moving/reinstalling it because it would require replacement/reinstallation.
- Because PostgREST exposes RPC functions in configured exposed schemas, the authoritative Production `db_schema` must exclude **both `gms_internal` and `net`**. No schema ACL change or API configuration change was made. This adds `net` to the direct proof requirement; schema usage/execute grants are intentionally not revoked during this release.
- Updated `docs/release/PRODUCTION_MIGRATION_RUNBOOK_2026-12-16.md` Data API gate and Supabase security advisor section; file SHA `846e926ac54f5e103a1f1a34d6902f3093d034f0`.
- Plugin search found no separate Management API connector; installed Supabase app has no `get_project_config` / PostgREST config action. Official direct-read option remains Supabase Management API GET `/v1/projects/{ref}/postgrest` with `rest:read` scope or `data_api_config_read` fine-grained token permission. The connected session cannot call it.

### Current handoff after `net` schema finding
- PR #340 head `d406539a10d1aa71b80a5e900d91d519cfe382a8`; OPEN, Draft, unmerged, mergeable.
- Latest PR commit changes only the migration runbook relative to the previous head. Four workflow runs triggered: Staging QA, Production branch validation, Monthly Smart Scheduler and Phase 1. Monthly Smart Scheduler, Staging QA and Production branch validation passed; Phase 1 was still in progress at the last read.
- All 14 candidate migration versions remain present in Staging and absent from Production; Staging 113 entries through `20261216092829`, Production 56 through `20261203152737`.
- Production and Staging remain ACTIVE_HEALTHY. No Production DDL, migration, data, Auth/RLS, PostgREST config, secret, Vercel Production setting, alias or deployment changed.
- Issues #8 and #9 were re-fetched: both OPEN, zero comments. Authenticated manual acceptance remains outstanding per ticket acceptance criteria.

**Next handoff:** PR #340 head `d406539a10d1aa71b80a5e900d91d519cfe382a8`; latest runbook requires authoritative proof that both `gms_internal` and `net` are not exposed; three of four exact-head CI workflows already green, Phase 1 in progress; issues #8/#9 still require authenticated browser acceptance; Production untouched.
## 2026-12-16 — Final exact-head check after adding both Data API schema exclusions

- PR #340 exact current head `d406539a10d1aa71b80a5e900d91d519cfe382a8`; base `main`; OPEN, Draft, unmerged, mergeable.
- All four required workflows passed on exact head `d406539a10d1aa71b80a5e900d91d519cfe382a8`: Staging QA run `49785479584`, Phase 1 full validation `49785479609`, Production branch validation `49785479541`, Monthly Smart Scheduler `49785479604`. All runs concluded success.
- Latest runbook file SHA `846e926ac54f5e103a1f1a34d6902f3093d034f0`; its Data API blocker explicitly requires authoritative proof that both `gms_internal` and `net` are absent from Production's hosted `db_schema`.
- Existing protected Preview remains READY, SSO enabled, Staging-backed, application code SHA `30c51f1c914b881d8fef1bfe3bac83675e7bf508`; documentation-only commits do not require a new Preview.
- Latest Supabase project health: Production ACTIVE_HEALTHY, 56 migrations through `20261203152737`; Staging ACTIVE_HEALTHY, 113 through `20261216092829`. The complete 14-entry candidate crosswalk was re-read: each candidate version absent Production and present Staging.
- Issues #8/#9 remain OPEN, no new comments; user-authenticated browser QA not yet recorded.
- Verified no temporary `_staging_mutex_*` or grouped-expiry bootstrap workflow remains in the PR branch.
- No Production deployment, migration, data, Auth/RLS, PostgREST, API secret, Vercel setting, alias or branch merge was performed.

**Current handoff:** PR #340 head `d406539a10d1aa71b80a5e900d91d519cfe382a8`, all 4 required workflows green, Staging database performance assessment documented, security migration 13 verified Staging-only; the remaining hard external gate is a read-only authoritative Production Data API config read proving `gms_internal` and `net` are not exposed. Issues #8/#9 still await authenticated acceptance; Production remains untouched.
## 2026-12-16 18:40+07 — Read-only Production Data API verification procedure added

- PR #340 current head `252670fcac0c0d757d552dd23c6d89dce2588270`; OPEN, Draft, unmerged, mergeable.
- Exact-head CI on `252670fcac0c0d757d552dd23c6d89dce2588270` passed all four applicable workflows: Staging QA `49788357065`, Monthly Smart Scheduler `49788357048`, Phase 1 full validation `49788357091`, Production branch validation `49788357093`.
- Commit comparison from prior head `d406539a10d1aa71b80a5e900d91d519cfe382a8` confirms this is documentation-only: only `docs/release/PRODUCTION_MIGRATION_RUNBOOK_2026-12-16.md` changed, 22 additions, 0 deletions.
- Updated runbook file SHA `1c9214982351d9c33d856050202bbfcf4ba47cfe`. It now includes a read-only operator procedure to inspect Production's Data API exposed schemas either in Supabase Dashboard (read field only; don't Save) or via Management API `GET /v1/projects/zqpmzvhudxprzdfijrtu/postgrest`. API method is GET-only and prints only `.db_schema`; token input is hidden, briefly written to a mode-0600 temp curl config, removed by trap, and not placed in process args. Requires `data_api_config_read` (or OAuth `rest:read`). Bash syntax was checked locally; command not executed because no Management API token is connected.
- GitHub Actions workflow review found no Supabase Management API credential available: Phase-1 workflow references only `STAGING_DATABASE_URL`; Monthly Smart Scheduler has Cloudflare and Staging Supabase secrets; other two use no secrets. No existing safe CI path for Management API GET.
- Plugin search found no separate Supabase Management API integration beyond the connected Supabase app; current app tool list has no `get_project_config` or PostgREST-config read action. No credentials were requested or exposed.
- Official current Supabase API documentation confirms GET `/v1/projects/{ref}/postgrest` returns `db_schema`, with `rest:read` or `data_api_config_read`; GET `/v2/projects/{ref}/config` is currently Alpha and includes `api.db_schema`, with a broader required permission set. References: https://supabase.com/docs/reference/api/v1-get-postgrest-service-config and https://supabase.com/docs/reference/api/v2-get-project-config.
- Latest `get_issues(type='all', severity='critical')` returned zero critical issues for both Production and Staging; all security/performance/health checks reported complete. Both projects still ACTIVE_HEALTHY.
- Production and Staging live migration ledgers still 56 through `20261203152737` and 113 through `20261216092829`; all 14 candidate migration versions remain absent from Production and present in Staging.
- PR #340 remains unmerged and Draft. Protected Preview still READY/SSO; issues #8/#9 remain open for authenticated manual acceptance. Both schemas `gms_internal` and `net` must be absent from Production `db_schema`; no proof yet.
- No Production DDL, migrations, data, Auth/RLS, PostgREST config, secret, Vercel Production setting, deployment, alias or branch merge was made.

**Current handoff:** PR #340 head `252670fcac0c0d757d552dd23c6d89dce2588270`, all four exact-head CI workflows green; runbook SHA `1c9214982351d9c33d856050202bbfcf4ba47cfe` has actionable read-only dashboard/API instructions; critical Supabase advisor scans empty in both projects; external Production db_schema proof and issues #8/#9 authenticated acceptance remain outstanding.

## 2026-12-24 — Production release completed after PR #340

- **Status:** verified from GitHub PR #340, GitHub Actions, Supabase Production migration ledger, and Vercel deployment records.
- PR #340 was squash-merged into `main` on 2026-12-24. Merge commit: `6c03f60d7d6116b46e69568fde0db9bc08623270`.
- The squash commit's Git tree was verified identical to reviewed PR head `0df442ceacddf055e44d62e246a624e992d2dbd2`; this preserves the exact reviewed file contents.
- The approved 19-migration Production package was applied and verified exactly once per migration name. The full approved-source to remote timestamp ledger mapping and accepted timestamp exception are recorded in [PR #340 migration execution comment](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/340#issuecomment-8022772940). No migration repair or replay was performed.
- Exactly one intentional Vercel Production deployment was created after separate owner approval:
  - Deployment ID: `dpl_HvHhEJW2vTH1Xp9etWMXfAGaeTh8`
  - Exact source commit: `6c03f60d7d6116b46e69568fde0db9bc08623270`
  - Status: `READY`; configured Production aliases were assigned without alias error.
  - Primary domain: https://gms-sound-scheduling-system.vercel.app
  - Deployment record: https://vercel.com/mike-s6/gms-sound-scheduling-system/HvHhEJW2vTH1Xp9etWMXfAGaeTh8
- Post-merge Phase 1 validation and Production branch validation passed on the merge commit. The Production build completed successfully.
- Deployment-scoped Production runtime log lookup for the checked 30-minute window returned no error/fatal records and no runtime log records; this is not a traffic-based guarantee. Human Production smoke testing remains a separate verification step unless subsequently recorded.
- Earlier December 7–16 handoff entries above are historical snapshots and must not be read as the current Production release state. Preserve them for traceability.
- **Source:** verified GitHub/Vercel/Supabase records and owner-approved operations in the 2026-12-24 conversation.

## 2026-12-24 — Service-specific servant eligibility implementation started

- **Status:** verified from the user's explicit approval and the GitHub feature branch.
- The user approved implementation of exact service allow-lists scoped by servant, church, and sound role. Automatic schedule generation and team grouping must enforce them; an admin manual override must remain scoped to one assignment and must not change future eligibility.
- Feature branch: `feat/service-specific-role-eligibility-2026-12-24`, created from `develop` at `86393431c3d79ef6154242ecdd6bb9a9f58c1c91`.
- The service-eligibility migration is authored on the feature branch but is not applied to Staging or Production. No Preview deployment or branch merge has been authorized.
- **Source:** user approval and GitHub repository state, 2026-12-24.


## 2026-12-24 — Service eligibility review hardening and PR #347

- **Status:** implementation branch updated; PR opened as Draft for exact-head CI and review.
- Added a fail-closed editor-readiness contract: a missing/error/malformed service-eligibility read is now represented explicitly, blocks Smart Scheduling, and prevents the servant admin UI from interpreting unknown saved rules as an unrestricted empty matrix or saving that fallback.
- Added dashboard-data and dashboard-state regression tests for successful hydration, failed reads, malformed empty payloads, readiness transitions, and session reset behavior.
- Draft PR: https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/347 targeting `develop`.
- First PR CI attempt on head `6093dbe719448cea22c7c2d78785de97d12bfe52` found TS7053 in `ScheduleManagementPanels.tsx`: a generic string indexed the role-keyed eligibility matrix. Corrected the callback parameter to the existing `Role` type in commit `13e8bd14cfe99e83f9ec8fe98ff5352e007ce67c`.
- On the first PR head, Deno coverage for dashboard state/data, service eligibility, and the rollback-only Staging SQL regression completed successfully; frontend builds failed only on the TS7053 error above. A new five-workflow exact-head run has started for `13e8bd14cfe99e83f9ec8fe98ff5352e007ce67c`; its outcome is pending.
- The migration is authored only. It has not been applied to Staging or Production. No Preview deployment, merge, Production migration, or deployment was performed.
- **Source:** GitHub branch/PR files, workflow job logs and results, 2026-12-24.


## 2026-12-24 — Service-specific eligibility review and exact-head CI completed

- **Status:** implementation and code review complete on the existing feature branch; PR #347 remains Draft for owner review and the next approval gate.
- Exact feature head: `8d7bc05c5c829f9be9bbbcea628ab0ea807f2c3d`. Draft PR: https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/347, targeting `develop` at `86393431c3d79ef6154242ecdd6bb9a9f58c1c91`.
- All five exact-head workflows passed on `8d7bc05c5c829f9be9bbbcea628ab0ea807f2c3d`: Monthly Smart Scheduler validation (run 51632603145), Staging QA validation (51632603182), Production branch validation (51632603177), Modularity visual guardrails (51632603187), and Phase 1 full validation (51632603207).
- The admin editor now disables service-rule changes whenever the saved eligibility matrix cannot be verified. Dashboard hydration and targeted servant refresh both expose readiness/error state; refresh failures explicitly clear readiness before aborting dependent scheduling refreshes. Regression tests cover failed and malformed reads.
- Monthly manual override candidates are labelled before selection and after selection. The UI explains that an override applies to one assignment only and does not change saved rules. The database monthly-plan RPC carries the override only on the selected proposed row; automatic allocation and shared-team grouping remain strict.
- The migration's dynamic monthly-plan patch now locks `servant_location_role_service_eligibility` immediately before the stable servant-row `FOR SHARE` lock. It no longer relies on the preference-table lock statement, whose implementation differs between environments. The migration remains fail-closed if the expected anchor is absent or duplicated.
- Read-only inspection of both current Staging and Production private monthly-plan function definitions confirmed that all seven required migration anchors occur exactly once in each environment: plan staging table, final assignment table, plan JSON parser, existing-assignment projection, proposed-assignment projection, servant-row lock, and preference validation.
- Read-only checks confirmed the new service-eligibility table and RPC are absent from both Staging and Production. No migration was applied. CI's Staging database tests were rollback-only; their service-feature SQL assertions remain gated until the migration is separately approved and installed.
- Added rollback-only SQL assertions for RLS, table grants, RPC execution grants, and the public-invoker/private-definer boundary. These assertions run only after the feature migration is present.
- **Approval gates still open:** Staging migration, Preview deployment, merge into `develop`, and any Production migration/deployment each require separate explicit approval. No hosted mutation, Preview deployment, merge, or Production action was performed.
- **Source:** GitHub PR/branch/workflow records and read-only Supabase Staging/Production queries, 2026-12-24.


## 2026-12-24 — Service eligibility Preview layout feedback and refreshed deployment

- **Status:** verified code fix and QA Preview refresh; human visual confirmation remains outstanding.
- The user supplied a Preview screenshot showing the expanded service-specific eligibility card using only one of the three servant-detail grid columns. Source inspection confirmed that `.servant-role-service-eligibility` is a direct child of the three-column `.servant-record-detail` grid but did not span the grid, unlike the adjacent monthly workload and church-qualification cards.
- Updated the owning rule in `src/features/servants/components/ServantInformationPanel.css` to span `grid-column: 1 / -1`, fill the available width, and allow shrinking without overflow. No stacked override was added.
- Updated `tests/browser/modularityVisualSmoke.cjs` so the servant visual fixture includes the expanded eligibility card and Playwright measures the rendered card width against its parent content width across the existing viewport/theme matrix.
- Code and visual-test head: `2b46a573d8968a356d6cacff410510082466704e`. All five required workflows passed on this head: Monthly Smart Scheduler (run 51638785237), Staging QA (51638785239), Production branch validation (51638785257), Modularity visual guardrails (51638785283), and Phase 1 full validation (51638785331). The visual width assertion passed. The Phase 1 Staging SQL checks were rollback-only; the new feature-specific SQL assertions remain gated until the migration is installed.
- Refreshed QA Preview: deployment `dpl_A9uZ6VnYr24vJKNLaQRtwouvEJTi`, status READY, exact SHA `2b46a573d8968a356d6cacff410510082466704e`. URL: https://gms-sound-scheduling-system-hv0oqzq1h-mike-s6.vercel.app. The stable feature-branch Preview alias was assigned without error.
- Four Staging-only variables remain scoped to this feature branch and Preview target: `VITE_GMS_AI_WORKER_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_VAPID_PUBLIC_KEY`. Their values were not exposed. The temporary Vercel ignored-build-step branch exception was restored to its original rule after deployment.
- The screenshot's `Rules not verified` state is expected until the feature migration creates `public.servant_location_role_service_eligibility` in Staging. Read-only inspection previously confirmed that the table and RPC are absent. The UI remains fail-closed; no schema change or cache refresh can substitute for applying the migration.
- **Still not performed:** Staging migration, merge of PR #347, Production migration, or Production deployment. The user has approved Preview only; each of those actions remains separately gated.
- **Source:** user screenshot; GitHub branch/PR and exact-head workflow records; Vercel deployment/alias/environment metadata; prior read-only Supabase Staging inspection, 2026-12-24.


## 2026-12-24 — Service-specific eligibility migration applied to Staging

- **Status:** verified applied and tested in Staging; Production unchanged.
- The user explicitly approved the Staging-only migration on 2026-12-24.
- Applied repository migration `supabase/migrations/20261224134234_gms_servant_location_role_service_eligibility.sql` from blob `f9af25bf082e118d902fb435b963262c6aef5926` to Supabase project `uurgomjrsvzfmcpsnitu` (`gms-sound-scheduling-staging`, region `eu-west-1`, PostgreSQL 17.11). Supabase returned `success: true`.
- The Supabase apply-migration tool initially recorded the row with execution version `20261224180042` and the correct migration name. This was reconciled to the repository filename version `20261224134234` in `supabase_migrations.schema_migrations`; final row is exactly `20261224134234 / 20261224134234_gms_servant_location_role_service_eligibility`. No application data was changed by this history correction.
- All seven dynamic monthly-plan migration anchors were verified exactly once against the live Staging function before applying.
- Post-migration verification: table exists with six expected columns; RLS enabled; authenticated SELECT only; no direct anon, authenticated write, or service_role table privileges. Public RPC exists as SECURITY INVOKER, private RPC exists as SECURITY DEFINER, and authenticated-only execution grants are correct. Monthly plan function contains the per-row override field and exact service-allow-list rejection.
- Ran `supabase/tests/monthly_schedule_plan_apply.sql` from the feature branch against Staging after migration. The feature-gated assertions were active; the complete test returned successfully. The test file ends with ROLLBACK, so synthetic test records were not retained. It verified exact-service rejection, one-assignment manual override, unchanged saved allow-list, and non-admin denial, alongside existing monthly-plan regressions.
- Staging service eligibility table has zero rows immediately after migration, as expected before administrators configure service rules.
- Read-only Production verification after Staging application confirmed the new table, public RPC, and private RPC are all absent from project `zqpmzvhudxprzdfijrtu`.
- Supabase security issues check found one existing warning unrelated to this migration: leaked-password protection is disabled in Auth. No migration-specific warning was reported.
- **Still not performed:** PR #347 merge into `develop`, Production migration, or Production deployment. Each remains separately gated.
- **Next step:** reload the Staging-configured Preview and verify the eligibility editor loads without the schema-cache error, then configure and save a sample servant rule as an administrator before the owner approves the PR merge.
- **Source:** user approval; GitHub migration file; Supabase Staging/Production project and SQL results; rollback-only SQL regression, 2026-12-24.


## 2026-12-24 — Service eligibility card visual parity update

- **Status:** implementation and browser visual regression checks passed; Preview refresh is being carried out under the existing feature Preview approval.
- The user requested applying the approved reference image to the service-specific role eligibility card. The original mismatch was confirmed in `src/features/servants/components/ServantInformationPanel.css`: the eligibility card used `var(--surface)` and `var(--line)`, while neighboring expanded cards use the muted card surface and stronger border. It also used a 10px top margin versus the adjacent monthly workload panel's 8px margin.
- Updated only the owning eligibility component styles to use `var(--surface-muted)`, `var(--border-strong)`, a 12px corner radius, 8px vertical margin, and the same semantic text/surface tokens for the location, role rows, service option labels, and helper/error content. The summary padding now follows the neighboring monthly panel. No labels, inputs, church grouping, save behavior, override behavior, or eligibility rules were changed.
- Added Playwright assertions to `tests/browser/modularityVisualSmoke.cjs` measuring full-width card layout, matching background and border with the adjacent panels, and matching vertical margins. Checks run across the existing 8 viewports and light/dark themes.
- Exact code/test commit: `dca344fd9bbea26557d4a8027c546592475b5a52`. All five required workflows passed on this SHA: Monthly Smart Scheduler (run 51641077884), Staging QA (51641077854), Production branch validation (51641077779), Modularity visual guardrails (51641077757), and Phase 1 full validation (51641077806). The Playwright visual matrix passed.
- PR #347 remains Draft, open, and unmerged; target remains `develop`. No database schema/data, Production settings, or merge actions were part of this UI-only change.
- **Source:** user's visual reference and explicit instruction; GitHub diff/PR/workflow records, 2026-12-24.


## 2026-12-25 — Recurring-only eligibility rules applied to Staging

- **Status:** the approved follow-up migration has been applied successfully to GMS Staging and verified. No Production operation, Preview deployment, or merge was performed.
- **User requirement:** only active recurring service templates appear in the service-eligibility editor. Special/one-off service instances remain eligible for automatic scheduling without inheriting recurring FOH/Monitor/Assistant allow-lists. Church-specific qualification, availability, role validity, conflicts, and other hard scheduling rules remain active.
- **Application behavior on PR #347:** eligibility choices come only from active templates; legacy one-off names are removed from effective in-memory rules when template data is verified; saved rules are sanitized before save. New special slots and existing off-template or explicitly special slots are exempt from recurring allow-list filtering in the optimizer. The monthly soft-limit scoring and warnings were not changed.
- **Migration:** repository file is now `supabase/migrations/20261225020117_gms_recurring_only_service_eligibility.sql`, matching the Supabase migration-ledger version. It was applied to project `uurgomjrsvzfmcpsnitu` (`gms-sound-scheduling-staging`, eu-west-1, PostgreSQL 17.11). Supabase returned `success: true`; migration ledger row is exactly `20261225020117 / gms_recurring_only_service_eligibility`.
- **Post-migration function checks:** private admin setter contains the active-template-name validation; monthly-plan function requires a template-backed slot and skips rows whose schedule is special before enforcing the saved allow-list. Function-definition checks all returned true.
- **Rollback-only Staging regression:** `supabase/tests/monthly_schedule_plan_apply.sql` executed against Staging successfully after the migration. The feature-gated assertions were active. It checked that the setter rejects one-off names, recurring out-of-allow-list assignments are rejected, an explicit one-assignment override works without changing the saved allow-list, and a special one-off service can be auto-assigned without an override. No SQL error was returned.
- **Rollback verification:** after the regression, zero synthetic `GMS_TEST_MONTHLY_PLAN_*` servants, service templates, or schedules remained. The service-eligibility table still had its pre-test single rule row. Migration ledger exact-match count was 1.
- **Access verification:** the eligibility table remains unreadable to anon, readable by authenticated, not directly insertable by authenticated, and the setter RPC remains unavailable to anon but executable by authenticated admins through its authorization guard.
- **Supabase advisor scan:** checks completed. Current warnings include Auth leaked-password protection disabled (pre-existing), and an RLS-initplan performance warning on the eligibility table's authenticated-read policy (`auth.uid()` is re-evaluated per row; recommended pattern is `(select auth.uid())`). This RLS policy was created by the original eligibility migration, not changed by the current follow-up. Other info-level findings include RLS-enabled tables without policies and unused indexes. No separate remediation was made under this migration approval.
- **Repository:** PR #347 remains Draft, open, and unmerged. The migration filename rename only aligns repository version with the version generated by Supabase `apply_migration`; SQL content is unchanged.
- **Still not performed:** Staging-backed Preview deployment/refresh, Preview functional QA, merge to `develop`, Production migration, and Production deployment. These remain separate approval gates.
- **Next step:** obtain/confirm the separate Preview deployment approval and perform end-to-end QA for recurring service restrictions and automatic special-service assignment before asking for PR merge approval.
- **Source:** user approval; repository migration and rollback-only SQL test; Supabase Staging migration ledger, function definitions, post-rollback queries, and issues scan, 2026-12-25.


## 2026-12-25 — Service-specific eligibility Production migrations completed

- Status: confirmed from the exact merged release commit, Supabase Production/Staging migration ledgers, and post-migration database checks.
- Code release: PR #348 squash-merged to main at aafbced8c4e614407514bb78d6002f13ef5ccc49. PR #347's feature had previously been merged to develop; the owner confirmed the release Preview was good.
- Production migrations: 20261224134234_gms_servant_location_role_service_eligibility and 20261225020117_gms_recurring_only_service_eligibility both applied and verified. The exact cross-environment ledger, source file SHAs, and execution-time-to-canonical version reconciliation are recorded in brain/production_migration_ledger.md.
- Production state: both projects are ACTIVE_HEALTHY; Production has both canonical migration versions. Eligibility table row count is 0; no rules were prepopulated.
- Security/behavior: RLS and authenticated-read policy enabled; authenticated SELECT only on the table; authenticated direct write and anon read denied; setter RPC execute limited to authenticated; recurring-template allow-list and special/off-template exemption verified in the monthly-plan function.
- Data API: owner confirmed gms_internal and net are excluded from Production's exposed schemas.
- Not completed: Production application deployment. It still requires separate explicit approval for exactly one deployment tied to the main commit above.
- Source: user migration approval; GitHub PR #348 and exact-commit CI; Supabase migration ledgers and read-only SQL checks, 2026-12-25.


## 2026-12-25 — Service-specific eligibility Production application deployment completed

- **Status:** Vercel confirmed the single approved Production deployment is READY and the exact release commit is serving through the Production aliases.
- **Release identity:** repository `yuichikategawa-cloud/GMS-Sound-Scheduling-System`; branch `main`; commit `aafbced8c4e614407514bb78d6002f13ef5ccc49`; project `gms-sound-scheduling-system` (`prj_mKARDl6G5oR5jEF0x6P2tzQqAF9K`).
- **Deployment:** `dpl_HURytgSPkhba5ZKCfr8rHU2Dp83D`; URL `https://gms-sound-scheduling-system-lx5i8liw0-mike-s6.vercel.app`; target `production`; final state `READY`; aliases include `gms-sound-scheduling-system.vercel.app`, `gms-sound-scheduling-system-mike-s6.vercel.app`, and `gms-sound-scheduling-system-git-main-mike-s6.vercel.app`.
- **Intentional deployment control:** one direct Vercel deployment was created with the exact Git SHA and Production target. Pre-deploy lookup returned zero deployments for that SHA; post-deploy lookup returned exactly one. Git auto deployment remains disabled in `vercel.json`; no Vercel project settings or environment variables were changed.
- **Build:** TypeScript and Vite production build passed; 1,735 modules transformed. Non-blocking warnings: npm's unknown `cache-dir` config, an `esbuild` install-script allow-list notice, and the main minified JS chunk at approximately 501.95 kB (Vite warning threshold 500 kB). No build error occurred.
- **Post-deploy HTTP smoke:** Production alias root returned HTTP 200 and the expected GMS app title/root mount; `/manifest.webmanifest`, the referenced main JS bundle, and the referenced CSS bundle each returned HTTP 200. The Monthly Smart Scheduler and Servant Information Panel lazy-loaded JS chunks also returned HTTP 200.
- **Runtime observations:** Vercel reported no runtime error clusters in the sampled 15-minute post-deployment window; no error/fatal runtime log entries were returned for this deployment in the same window.
- **Verification boundary:** HTTP/static asset and Vercel deployment checks are verified. No authenticated user session was used by the agent, so a fresh interactive sign-in and Admin/servant workflow test on Production has not been independently performed. The owner had previously completed authenticated QA on the Staging-backed release Preview; all 29 manifest paths were hash-identical between that Preview commit and this Production commit.
- **Source:** Vercel deployment details/build events, Production alias fetches, HTTP checks, runtime error/log queries, and exact-SHA GitHub workflow results, 2026-12-25.


## 2026-12-25 — Owner-confirmed Production interactive verification

- **Owner confirmation:** after the release, the owner confirmed that Production login and workflow checks are working.
- This is an owner-reported authenticated smoke confirmation. The agent did not use credentials, mutate application data, or create another deployment.
- The earlier verification-boundary note above records what the agent did not independently perform; this entry records the owner's subsequent confirmation.
- **Source:** owner confirmation in conversation, 2026-12-25.


## 2026-12-30 — Motion, NumberFlow and application typography audit (in progress)

- **Status:** implementation in progress on `feat/gms-motion-and-typography-2026-12-30`, branched from `develop` commit `64fb90a9e31e2ae1eac006e2ef048991947c3650` after explicit owner approval.
- **Repository audit:** inspected the app design tokens, base/shared CSS, App header/sidebar/mobile navigation, and the Auth, Member Profile, Availability, Coverage, Notifications, Requests, Schedule, Servants, Statistics, and Audit feature styles/components. The global families were already predominantly DM Sans for body/control text and Manrope for primary headings; Auth signature fonts are intentionally decorative. No general need for additional font families was found.
- **Consistency findings:** page heading sizes differed (including Requests/Coverage at 21px and Schedule subsections at 17px while shared headings were 19px/17px); schedule daily service card title/role typography contained competing repeated declarations; grouped swap history used inline font-size/font-weight styling. These were selected for tokenization/consolidation while keeping small labels, dense tables, metric numerals, and mobile navigation semantically compact.
- **Adoption:** Motion 15.0.3 and NumberFlow 0.6.2 are pinned; tab-panel transitions use a shared 180ms easing configuration and user reduced-motion setting; NumberFlow is applied to the personal serving-day count and Assignment Overview metrics.
- **Current limitations:** dependency lockfile synchronization, exact-branch build/tests, CSS visual QA and human Preview review remain outstanding. No Preview deployment, merge, database change or Production deployment has been performed.
- **Source:** owner approval; read-only source/CSS audit; feature-branch implementation, 2026-12-30 (Asia/Jakarta).


## 2026-12-29 — Motion, NumberFlow and typography implementation validated

- **Status:** implementation is complete and the exact feature head `13585a950ad0d32830e78e985ead1cd535e2979a` passed all five required GitHub workflows: Phase 1 full test set (run `52583617040`), Staging QA (`52583617036`), Monthly Smart Scheduler (`52583617119`), Modularity visual/browser smoke (`52583617122`), and Production branch validation (`52583617026`). Each workflow concluded `success` on that exact SHA.
- **Implemented:** Motion `15.0.3` and NumberFlow `0.6.2` are pinned in package and lock files; shared Motion transition and `MotionConfig reducedMotion="user"`; restrained Schedule tab transitions; NumberFlow on relevant Personal Schedule and Assignment Overview metrics.
- **Typography audit:** shared DM Sans body/control/navigation family and Manrope heading family are tokenized. Shared app/page/panel/section/card/metric hierarchy tokens are applied across app chrome, Availability, Coverage, Requests, Schedule, Servants, Statistics, and offline fallback. Feature-local font-family and hard-coded display-font shorthands were removed from the reviewed surfaces. Auth signature remains an intentional decorative exception. Daily Service and Personal Schedule typography overrides were consolidated/tokenized.
- **Regression coverage:** CSS architecture and style ownership tests enforce typeface ownership, semantic heading/metric tokens, common motion configuration and reduced-motion behavior; Schedule ownership expectations were updated for the explicit display-heading utility class.
- **Scope:** no migrations, database, Supabase functions, scheduling algorithms or data changes. No Preview/Production deployment has been performed.
- **Remaining gate:** PR #359 remains Draft/open against `develop`. Owner visual review in Preview is still pending a separate explicit Preview deployment approval; merge approval remains separate as well.
- **Source:** exact-head GitHub Actions run results and repository diff, 2026-12-29 (Asia/Jakarta).


## 2026-12-29 — Date correction and implementation approval boundary

- **Correction:** the headings dated `2026-12-30` immediately above were entered one day ahead of the system date. Their intended record date is `2026-12-29`; preserve the original append-only entries and treat this note as the date correction.
- **Approval boundary reaffirmed:** implementation and source validation are approved; Preview deployment, PR merge into `develop`, and any Production action remain separate approval gates.
- **Source:** repository activity and system date, 2026-12-29 (Asia/Jakarta).


## 2026-12-30 — Servant Schedule design audit baseline and implementation

- **Verified baseline:** the personal Schedule summary and upcoming assignment styling was distributed across multiple CSS owners, with competing spacing (e.g. 13/14/16/18px), radii (14/15px), mobile-specific metric override (48px), repeated category fills/borders, and hard-coded dark-theme colors. Relevant files include `ScheduleWorkspace-PersonalScheduleSummary.css`, `ScheduleWorkspace-PersonalMyNextPanel.css`, `ScheduleWorkspace-PersonalUpcomingAssignments.css`, `ScheduleWorkspace-PersonalUpcomingAssignmentsTypography.css`, `ScheduleWorkspace-PersonalUpcomingAssignmentsAccents.css`, `ScheduleWorkspace-PersonalMyDaysCardResponsive.css`, and associated theme styles.
- **Verified implementation:** shared design tokens and the servant Schedule style owners were updated on `feat/servant-schedule-visual-redesign`; the My Days mobile metric now uses the shared semantic metric token, dark theme inherits semantic surfaces, and the upcoming assignment count is explicit and accessible.
- **Source:** exact repository baseline inspection and GitHub commit results, 2026-12-30 (Asia/Jakarta).
- **Verification status:** implementation is in branch; exact-head CI and rendered browser verification remain outstanding. No Preview deployment, merge, database change, or Production change has been performed.



## 2026-12-30 — Schedule redesign final verification update

- **Verified head:** `9241194f7b4379a57385584880fbc8f18df2c52f` on `feat/servant-schedule-visual-redesign`; PR #361 remains open and Draft, base `develop`.
- **Decision:** retain the shared GMS type scale and existing global light/dark color values. Add only the feature-scoped `--type-schedule-metric-prominent: 28px` plus shared 4/8pt spacing, radius, elevation and focus tokens. Personal upcoming assignment titles use `--type-card-title` (18px desktop, 17px compact), supporting metadata uses `--type-body-small`, and My Next uses shared 18/16px heading and 21px date tokens. The 4px church rail remains a single restrained identity cue.
- **Architecture:** use shared `.type-heading` utility for display headings; no feature-local font-family declarations. Schedule CSS retains semantic token ownership and responsive 760px stacking. Assignment/scheduling business logic is unchanged.
- **CI:** exact-head workflows all passed — Production branch build; Staging QA (Deno tests, frontend, SQL source checks); Modularity visual guardrails/browser smoke; Phase 1 full validation (Deno, frontend, SQL staging); and Monthly Smart Scheduler validation. The isolated staging AI Worker deployment step was skipped by workflow configuration; no Preview or Production deployment was performed.
- **Visual QA:** inspected exact-head 1440x900 and 390x844 Schedule screenshots in light and dark themes. The automated browser suite also passed its 8 viewport widths (320, 360, 375, 390, 430, 768, 1024, 1440) across both themes, with 24 screenshots. Summary metric, card hierarchy, assignment titles, labels and touch actions remain readable.
- **Separate observation:** the shared fixed mobile bottom navigation visually overlays scrolling content on both Schedule and Availability screens. This is app-shell behaviour, not a Schedule-specific CSS defect; recorded as a separate cross-app follow-up rather than expanded in this feature PR.
- **Approval boundary:** PR remains Draft; no merge, Preview deployment, Production deployment, database change, migration, new dependency, or schedule logic change. Merge and Preview remain separate explicit approval gates.


## 2026-12-30 — Approved Schedule redesign and mobile shell merges; Requests/Inbox next slice

- **Verified:** PR #363 was squash-merged to `develop` as `212923cf9ebf2078ffe4b9ca35779b5703e94a4e`; post-merge push runs 52717975604, 52717975279, 52717975348, 52717975310 all succeeded.
- **Verified:** PR #361 exact approved head `96b95af548199477ab5a0fd95f6f552a2cbbe3b8` passed all five PR workflows (52699644515, 52699644637, 52699644606, 52699644628, 52699644506), then was squash-merged into `develop` as `3c475e6278fda9c03504b94b8f3db5efeaf497b5`. The four push workflows (52727783055, 52727782805, 52727782976, 52727782863) succeeded. Both merged feature branches were confirmed absent. No new Preview or Production deployment was initiated by these merges.
- **Scope:** the user directed continuation of the prioritized UI improvements. Next isolated Requests/Inbox refinement addresses existing exchange, filters, pagination, history and heading styling; see `docs/design/REQUESTS_INBOX_DESIGN_SYSTEM.md`. Exact candidate CI and visual QA remain separate verification milestones; new PR merge and all deployments remain separate approvals.
- **Source:** GitHub API branch, PR, and exact SHA workflow evidence, 2026-12-30 (Asia/Jakarta).


<!-- Reconciliation of PR #353: the following original dated records are preserved verbatim as historical snapshots; status and pending gates reflect their original dates, not current state. Later records and verified current repository state take precedence. -->
## 2026-12-25 — Availability UI Production deployment completed

- **Release scope:** PR #351 restored the bulk availability preview as directly visible servant/date/status rows and added independent 10-item pagination to recurring restrictions. Owner confirmed the shared `develop` Preview was good.
- **Production promotion:** PR #352 selectively ported the reviewed UI changes onto the Production `main` baseline and was squash-merged to `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- **Approved deployment:** Vercel Production deployment `dpl_6T7p7uC4E7GwLWsXdgW38b5xnPpy`, READY, URL `https://gms-sound-scheduling-system-cqn6qm3x8-mike-s6.vercel.app`, exact source branch `main`, exact commit `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- **Production aliases:** `gms-sound-scheduling-system.vercel.app`, `gms-sound-scheduling-system-mike-s6.vercel.app`, and `gms-sound-scheduling-system-git-main-mike-s6.vercel.app`.
- **Build:** TypeScript and Vite build passed; 1,735 modules transformed. Warnings were non-blocking: npm unknown `cache-dir` config, esbuild install-script allow-list notice, and main bundle 501.95 kB (500 kB warning threshold).
- **HTTP smoke:** primary Production root and web manifest returned HTTP 200; main JS/CSS, AvailabilityWorkspace JS/CSS, PaginationControls JS/CSS, MonthlySmartScheduler JS, and ServantInformationPanel JS all returned HTTP 200.
- **Runtime:** Vercel reported no runtime error clusters in the sampled 15-minute window and no error/fatal logs for this deployment in the same window.
- **Database/configuration:** no migrations, data changes, environment variable changes, or Vercel project setting changes. Git automatic deployments remain disabled.
- **Deployment count:** exactly one Production-target deployment exists for this SHA.
- **Execution note:** an initial create request omitted Vercel's target, which defaulted it to a non-Production deployment `dpl_6VWU96uUFTEgcZyddz5T96LGo1UB` (`target: null`). It was not promoted; its assigned-alias list is empty after the Production aliases were assigned to the explicit Production deployment. The one approved Production deployment above was then created with `target: production`. No Production alias was served by the initial non-Production deployment.
- **Human QA boundary:** the agent did not sign in or mutate Production application data. Owner-authenticated QA on the develop Preview is recorded separately; a fresh post-deployment Production availability UI spot-check remains owner-controlled.
- **Source:** owner approval for exactly one Production deployment, GitHub PR #352, exact-SHA CI, Vercel deployment/build/alias/HTTP/runtime verification, 2026-12-25.

## 2026-12-25 — Production monthly preview performance investigation (read-only)

- **User-confirmed environment:** the recent slow `Generate monthly preview` experience was on Production, not the `develop` Preview. The source inspected is the live Production release at `main` commit `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`.
- **User requirement:** improve the time and responsiveness of monthly preview generation without weakening or silently changing any agreed scheduling rules, eligibility constraints, priorities, scoring weights, serving-team behavior, or existing-assignment protections. Ask the owner rather than assuming a rule change or trade-off.
- **Observed execution path:** `MonthlySmartScheduler.generatePreview()` synchronously builds monthly slots with `buildMonthlyScheduleSlots()`, runs `optimizeMonthlyAssignments()` as the baseline, builds team groups, attempts shared-team assignments with `applyMonthlyServingTeamAssignments()`, and reruns the optimizer when at least one team group was assigned. The optimizer validates generated assignments before returning. The React render then calculates manual candidate dropdown choices in `candidateOptionsByRole`.
- **Important boundary:** clicking `Generate monthly preview` performs local browser computation over already-loaded data; it does not call the AI Worker or make a database request in the generation handler. AI explanation is a separate optional action after a preview exists. The synchronous handler can block the browser from repainting until its work completes; no generation progress indicator is currently implemented.
- **Potential computation hotspots identified by source inspection (not yet timed):**
  1. The optimizer recalculates eligible-candidate counts for every remaining vacant position after each assignment, because each new assignment changes the conflict state. This constrained-first re-evaluation is behaviorally important, but repeated full candidate scans may be expensive as vacancy count grows.
  2. Candidate eligibility checks repeatedly scan commitments, schedules/slots, availability and preference arrays. Existing commitment structures are rebuilt in manual candidate lookup paths.
  3. Candidate workload scoring repeatedly filters/recounts commitments, serving days, same-day/week assignments and historical signals for each candidate/position comparison.
  4. Shared serving-team grouping performs exact group eligibility checks; when team assignments are made, the normal optimizer runs again to validate the full result.
  5. After preview state is set, the component computes manual replacement candidates across vacant slot/role combinations. Those lookups independently rebuild and scan commitment/candidate state and may delay the first visible preview render.
  6. Dashboard schedule loading currently reads all schedule rows ordered by date and all assignment rows without a date filter in `loadScheduleWorkspaceData()`. This is a potential long-term data-volume concern, not a proven cause of the synchronous click latency.
- **Production data snapshot (read-only aggregate queries on 2026-12-25):** 129 schedules (service dates 2026-11-07 through 2026-12-27); 204 assignments; 45 servants, of whom 43 active and 2 inactive; 20 active service templates (14 Sunday, 6 Saturday); 3 locations; 285 explicit availability records (2026-12-25 through 2027-02-14); 28 recurring availability rules; zero active serving preferences; zero pending serving requests. There were 89 schedule rows and 198 assignment rows dated across December 2026 and January 2027.
- **Planning-size estimate, not a measured preview input:** January 2027 has five Saturdays and five Sundays. With all three locations selected, the current 20 active weekend templates could generate up to 100 recurring monthly slots (20 templates × 5 weekly occurrences), or up to 200 required FOH/Monitor positions before subtracting existing, blocked or already-filled positions and before adding special services. Assistant is disabled by default. The UI initially selects all locations once locations load, but the owner can change the selection.
- **Rule semantics verified in source:** active servants only; church-specific role qualification; recurring service allow-list; explicit Unavailable and applicable saved time/service restrictions; previous/next calendar-day rest; cross-church same-day conflict; same-church time overlap; maximum four distinct service slots per day; numbered-service continuity; existing assignments preserved; published, pending-request and hard-conflict slots frozen; declined assignments retained but reported uncovered; missing availability remains eligible; Prefer Not is a strong soft penalty with visible warning and admin acknowledgement; monthly serving-day soft limit is warning/scoring-only, not a hard cap; special/off-template services bypass only the recurring service allow-list; a manual service-eligibility override applies to one explicit assignment only.
- **Position ordering and soft score verified in source:** required FOH/Monitor positions before optional Assistant; within the same requiredness, fewest eligible candidates first; then date, location, service name and role order. Lowest candidate score wins. Current score weights are utilization ×100, month serving days ×1.4, same-day assignments ×9, other assignments in the current weekend ×6, consecutive weekends ×4, no role experience +2.5, non-primary role +2, long-term history up to +3, Prefer Not +30, and each unique day beyond a configured monthly soft limit +75. Do not alter these weights as a performance shortcut.
- **Serving-team behavior verified in source:** default Alam Sutera pattern 3 teams (1–2, 3–5, 6–7); BSD 2 teams (1–2, 3–4); Karawaci 1 team (1–3); Alam Sutera AOG Teen + AOG Youth share one team and VSS remains separate. Shared members must be eligible for every service, respect daily cap, and must not propagate existing conflicts or manual eligibility overrides. When grouping is unsafe, fall back to individual assignment and surface a warning.
- **Measurement gap:** no stage timings, candidate-check counts, browser long-task measurements, or controlled before/after benchmark have yet been collected. The items above are source-level hypotheses only; they are not a definitive latency root-cause finding.
- **Safe investigation sequence proposed (not yet implemented):** first add temporary or appropriately scoped stage-duration and input-count measurements for slot building, baseline optimization, team grouping, team application, optional second optimization, final validation and manual candidate preparation. Then profile the Production-sized input safely, identify the dominant cost, and evaluate reusable indexes/caches, dependency-aware affected-position recalculation or a Web Worker/progress UI against unchanged-results regression tests.
- **No changes performed:** this was a read-only code/data investigation. No application code, algorithm, scheduling rule, database schema/data, environment variable, Vercel setting or deployment was changed.
- **Source:** Production commit source files `MonthlySmartScheduler.tsx`, `monthlyScheduleGeneration.ts`, `monthlyAssignmentOptimizer.ts`, `monthlyServingTeams.ts`, `scheduleData.ts`, `dashboardData.ts`; optimizer/team/generation regression tests; read-only Production aggregate queries; owner confirmation that the delay occurred on Production, 2026-12-25.

## 2026-12-25 — Production monthly preview measurement baseline

- **No existing browser timing instrumentation was found** in `MonthlySmartScheduler.tsx`, `monthlyAssignmentOptimizer.ts`, `monthlyServingTeams.ts`, or `monthlyScheduleGeneration.ts`: no `performance.mark/measure/now`, `console.time/timeEnd`, or client timing telemetry around generation.
- **Production January 2027 slot count (read-only SQL, 2026-12-25):** 10 weekend dates (5 Saturdays and 5 Sundays); 20 templates by location/day (Alam Sutera 7 Sunday + 3 Saturday; Karawaci 3 Sunday + 1 Saturday; BSD 4 Sunday + 2 Saturday); estimated 100 recurring slots when all 3 locations are selected; no existing January schedule/assignment rows and no January pending requests. This is a month-specific estimate, not confirmation that the slow owner run used these exact selections.
- **Optimizer work-count upper bound for that input:** with Assistant disabled and no existing January assignments, there can be 200 required FOH/Monitor positions. The `while (pendingPositions.length)` loop recalculates candidates for every remaining position after each pick. If all 200 positions enter the loop, that is 200 + 199 + ... + 1 = 20,100 position candidate-list evaluations; with up to 43 active servants, up to 864,300 `getBlockReasons` calls before accounting for other stages. This is an algorithmic upper-bound count from source, not a measured runtime or a claim that all 43 are auto-assignable.
- **Separate post-optimizer workload:** `candidateOptionsByRole` runs in a `useMemo` on the render after preview state is set. For every unblocked slot/role without a locked existing assignment, it calls `getMonthlyManualAssignmentCandidates`. The preview result's generated assignments are stored separately from `slot.assignments`, and preview-team/manual assignments are deliberately not treated as locked, so this path can still calculate dropdown options for positions already automatically filled. For 100 new slots and 2 required roles, this is up to 200 manual-candidate lookups, each rebuilding existing commitments and checking up to 43 active servants (up to 8,600 further blocker evaluations). This is a high-priority measurement target, not proof that it is the dominant latency source.
- **Other measured input counts:** Production schedules 129, assignments 204, servants 45 (43 active), availability 285 explicit rows + 28 recurring rules, templates 20, locations 3; no active serving preferences or pending requests at the time of the aggregate query.
- **Actual runtime time is still unknown.** The most reliable no-code-change next measurement is a single Chrome/Edge DevTools Performance recording on the authenticated Production app around one Generate click, with screenshots disabled, no CPU throttling, and only that one interaction captured. Inspect the long click task, React render/commit and bottom-up JS samples. The trace is required before assigning a definitive latency percentage to any stage.
- **No code, configuration, database or Production data was changed.** No optimization or debug instrumentation has been deployed.

## 2026-12-25 — Production monthly preview DevTools trace analysis

- **Trace received:** owner-provided Chrome DevTools Performance trace Trace-20261225T171857.json, captured on the Production domain on 2026-12-25. The trace window is approximately 31.6 seconds.
- **Confirmed user interaction:** the renderer's Generate click EventDispatch lasted **23,410,934 µs (23.411 seconds)**; its synchronous V8 call lasted approximately 23.411 seconds. This confirms a long browser main-thread task, not a slow database/AI request. The generation handler is synchronous and the source path performs no I/O.
- **CPU profile (sampled self-time, clipped to the click; approximately 23.432 seconds total):**
  1. Shared availability lookup getAvailabilityStatusForDate() plus its full-array filter callback: approximately **10.149 seconds (43.3%)**. The filter predicate alone accounts for approximately 7.426 seconds (31.7%); the containing function's own self-time is approximately 2.723 seconds (11.6%).
  2. Optimizer constrained-first pending-position loop body: approximately **7.336 seconds (31.3%)**. This maps to optimizeMonthlyAssignments() where every remaining position is recalculated against all active servants after each selected assignment.
  3. getBlockReasons() own self-time: approximately **1.443 seconds (6.2%)**, excluding nested child work above.
  4. Garbage collection: approximately **0.140 seconds (0.6%)**, so GC is not a material cause in this recording.
- **Corrected Production availability input sizing:** the previously recorded 285 explicit + 28 rules figure is not the array length passed to the optimizer. loadAvailabilityWorkspaceData() expands every active recurring rule over a two-year horizon via buildVirtualAvailability(), then concatenates those virtual occurrences with the explicit rows. A read-only Production calculation matching the current rule patterns and the 2026-12-25 through 2028-12-25 horizon gives **2,814 virtual rows + 285 explicit rows = approximately 3,099 entries** in the availability array. The trace does not itself expose this array length; it is derived from same-date Production data and the inspected expansion code.
- **Primary measured bottleneck:** every availability check currently filters the entire approximately 3,099-row availability array to find records for one servant and one service date. This operation is nested inside getBlockReasons(), which is repeatedly called during the optimizer's constrained-first rescans. These two measured costs reinforce each other: repeated position rescans multiply full-array availability filtering.
- **Earlier hypothesis revised:** post-preview manual replacement candidate calculation is not indicated by this trace as a leading cost. The trace attributes most sampled time to the availability lookup and optimizer loop. It remains possible that a separate render cost exists, but it is not the first optimization target.
- **Trace-to-source mapping:** the two largest frames map to src/shared/scheduling/availabilityStatus.ts (getAvailabilityStatusForDate, especially availability.filter) and src/features/schedule/services/monthlyAssignmentOptimizer.ts (the pendingPositions loop and getBlockReasons). The click path is in MonthlySmartScheduler.tsx.
- **Measurement limitations:** the trace gives sampled CPU attribution and one real click duration; it does not provide explicit per-stage wall-clock marks, exact invocation counts, or a direct runtime count of the availability array. Percentages are profile estimates, not deterministic wall-clock stage timers.
- **Rule-preserving first optimization candidate (not yet implemented/approved):** build a reusable lookup keyed by servant ID + service date once per optimizer run, preserving the original per-key entry order, recurring service-scope filtering, explicit-date precedence, exact-service exceptions, Prefer Not behavior and unknown/missing availability semantics. Use unchanged-output regression tests against the existing implementation before replacing the repeated full-array filter. Do not change recurring-rule expansion horizon, hard blockers, tie-breaks, score weights, team rules, manual override scope, or assignment-preservation behavior.
- **Second optimization candidate (not yet implemented/approved):** use pre-indexed commitments and dependency-aware candidate refresh to reduce repeated remaining-position work. This is more algorithmically sensitive than availability indexing; only consider after the first optimization and compare deterministic generated assignments, unfilled reasons, warnings, workloads, frozen slots and team results byte-for-byte against baseline fixtures.
- **UI responsiveness:** a Web Worker/progress mechanism may later make the browser responsive, but it will not by itself remove the measured CPU cost. Prioritize reducing the measured algorithmic work first.
- **No changes performed:** trace analysis and SQL sizing were read-only. No source code, scheduling rules, configuration, database data or deployment was changed.
- **Source:** owner-provided Production DevTools trace; Production read-only aggregate query; availabilityData.ts, recurringAvailability.ts, availabilityStatus.ts, monthlyAssignmentOptimizer.ts, and MonthlySmartScheduler.tsx at Production commit d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9, 2026-12-25.

## 2026-12-25 — First rule-preserving availability index implemented

- **Owner approval:** the user approved implementing only the first measured optimization: reusable availability lookup indexed by servant ID + service date. The intended acceptance condition is unchanged scheduling behavior.
- **Implementation branch/PR:** `perf/monthly-availability-index-2026-12-25`, Draft PR #354 targeting `develop`; exact head `1b1b1ea5f2783ee8f598a3357214bffe502a8ec6`, base `267cb2e1acc337996683be4067528fbe9833b748`.
- **Implementation:** `buildAvailabilityStatusIndex()` builds nested maps preserving the original row order. The same shared resolver retains recurring service-scope filtering, explicit-date precedence, exact-service exception behavior, Prefer Not handling, and unknown/missing behavior. The original linear resolver remains available as the reference implementation.
- **Reuse points:** monthly optimizer creates one index per optimizer run and uses it for hard-block checks, candidate counting, unfilled explanations, candidate scoring, Prefer Not warnings and final validation; shared-team candidate evaluation reuses one index per team-application pass; manual candidate preparation reuses one index for the complete useMemo pass rather than rebuilding it for each slot/role.
- **Test:** new `tests/availability/availabilityStatus_test.ts` compares the indexed resolver against the linear resolver across all/only/except recurring scopes, explicit date precedence, missing data, Prefer Not, exact-service exceptions (including mismatched date/location/service), and servant/date key isolation and source order.
- **CI:** exact-head checks all passed on `1b1b1ea5f2783ee8f598a3357214bffe502a8ec6`: Monthly Smart Scheduler validation (run 51823585216), Staging QA validation (51823585191), Production branch validation (51823585183), and Phase 1 validation with full test set (51823585223). The Monthly Smart Scheduler workflow ran the focused equivalence test and frontend build. Phase 1's Deno/full test suite, SQL staging checks, and frontend build all passed.
- **Scope:** 7 files changed (two CI workflow files, MonthlySmartScheduler component, monthly optimizer, monthly serving-team service, shared availability resolver, and focused availability equivalence tests). No database/migration, runtime setting, environment or Production change.
- **Status boundary:** implementation is complete on the feature branch and required exact-head CI passed. PR #354 remains Draft/open and unmerged. Preview deployment, authenticated Preview QA, merge into `develop`, and Production release are not performed or authorized by this implementation approval.
- **Source:** owner approval, PR #354 and exact-head GitHub Actions results, 2026-12-25.

## 2026-12-25 — Monthly availability index merged into develop

- **Owner approval:** user explicitly approved the merge of PR #354 into `develop`.
- **Merge:** PR #354 was changed from Draft to ready and squash-merged successfully. Merge commit: `efd71f98045b046c682e78979a4b825d3f0dbd4e`. The PR's reviewed head was `1b1b1ea5f2783ee8f598a3357214bffe502a8ec6`; its base was `267cb2e1acc337996683be4067528fbe9833b748`.
- **Branch verification:** `develop` now points to `efd71f98045b046c682e78979a4b825d3f0dbd4e`. `main` remains at `d41dd2f839bbf6f152d4ce1bd914fcba1bbeacd9`. GitHub's branch listing no longer contains the completed feature branch `perf/monthly-availability-index-2026-12-25`.
- **Post-merge CI:** push-triggered Staging QA, Production branch validation, Vercel protected Preview OIDC smoke test and Phase 1 validation were launched on the merge SHA. At the time of this entry, these runs were still pending/in progress; their result must be recorded separately after completion.
- **Release boundary:** no Preview deployment was requested or performed and no Production code, database, migration, configuration or deployment was changed. Preview deployment requires separate explicit owner approval.
- **Source:** GitHub PR #354 merge result, live branch heads and branch listing, 2026-12-25.

## 2026-12-25 — Post-merge CI passed for monthly availability index

- **Exact develop commit:** `efd71f98045b046c682e78979a4b825d3f0dbd4e`.
- **Push workflows all passed:** Staging QA validation (run 51824373235), Production branch validation (51824373265), Vercel protected Preview OIDC smoke test (51824373314), and Phase 1 validation with full test set (51824373289).
- **Exact-SHA checks:** frontend, Deno, SQL staging, SQL regression source, protected Preview OIDC, Deno test set and build are all completed successfully and report the same merge SHA.
- **Preview note:** the protected Preview OIDC check is a GitHub Actions smoke test only; it is not a Vercel Preview deployment and does not authorize or establish authenticated application QA.
- **Release boundary:** `develop` is validated by push CI; `main` remains unchanged. No Preview or Production deployment has occurred.
- **Source:** GitHub Actions push workflow results/check-runs for `efd71f98045b046c682e78979a4b825d3f0dbd4e`, 2026-12-25.

# GMS Agent Operating Rules

_Last updated: 2026-12-09 (Asia/Jakarta)_

These rules apply to every AI agent, scheduled task, skill, evaluation, and human-assisted workflow that uses this brain folder.

## Required reading before every task

Before starting any task, read these files in this order:

1. `brain/me.md` — the user's working context and goals.
2. `brain/voice.md` — language, tone, and communication preferences.
3. `brain/facts.md` — verified facts and their dates.

If any file is missing, incomplete, or contradictory, say so and ask for clarification when the missing information affects the task. Do not invent details.

## Rule retention and compliance checks

- The current repository operating rules and dated brain records are the durable source of truth for agent behavior. Do not rely only on conversational memory, summaries, cached instructions, or what the agent thinks it remembers.
- At the start of **every task**, read the current versions of `brain/me.md`, `brain/voice.md`, and `brain/facts.md`, as required above, and read `brain/AGENTS.md` itself. Use the current task branch/ref, not an outdated copy. Read any relevant skill, decision, or project-specific rule before acting.
- Extract the rules that apply to the current task: user intent/objective, scope, deadline, required clarification, branch limits, test scope, delivery evidence, access/data restrictions, and approval boundaries as relevant. Do not treat this as a generic checklist to bypass task-specific constraints.
- Before **each consequential action**—including code/database/configuration writes, creating branches or PRs, running migrations, changing environments, merging, deploying, or handling user data—recheck the applicable rule and explicit authorization. A previous approval applies only to the stated action and scope; it does not imply approval for a different action.
- If a rule is missed or appears to conflict with a newer instruction, stop before the affected action, consult the dated facts/decisions and current user instruction, and resolve the conflict. Never silently choose the more permissive interpretation. Ask the user only when the conflict cannot be resolved from recorded decisions and explicit supersession.
- Do not make the user repeat a durable rule that is already recorded. If the required brain files or relevant instructions cannot be accessed, state that limitation and do not perform actions whose safety depends on the unavailable rule.
- Before reporting completion, perform a brief compliance check against the user's objective, scope, time limits, branch rules, testing requirements, verification standard, and approval boundaries that apply to the task. Explicitly report any deviation or accidental rule breach and its impact; do not conceal it or claim full compliance.
- The compliance check should be lightweight and proportional. Its purpose is to prevent known rule violations, not to create an unnecessary extra process or delay low-risk work.

## Authority and environment boundaries

- The user is the supervisor and final decision-maker. Follow the user's stated development direction and scope.
- Agents may write and modify application code and the existing database in isolated feature branches and `develop`, within the scope of a feature/task plan explicitly approved by the user.
- Do not create another repository, project, database, or backend. Use the existing GMS application and its existing backend/database.
- **Never modify Production directly.** No Production database writes, schema changes, migrations, deployments, configuration changes, or releases without the user's explicit approval for the exact action.
- A Production release/deployment requires explicit user approval. A general feature approval is not Production release approval.
- A Preview deployment also requires explicit user approval. Merging to `develop` does not itself authorize a Preview deployment.
- Agents must obtain the user's explicit approval before merging any branch, including a feature branch into `develop` or a release branch into `main`.
- Do not change Cloudflare configuration, secrets, authentication settings, Vercel project/deployment settings, or environment variables without explicit user approval.
- Ask before any action that cannot be undone, including destructive database operations, irreversible migrations, external side effects, or other actions with no safe rollback. State the impact and recovery plan first.
- Do not store passwords, API keys, access tokens, private keys, recovery codes, or other secrets in this folder.

## Feature request intake and implementation approval

**Do not start coding immediately when the user requests a feature.** Follow this gate for every new feature, material enhancement, or significant UI/CSS change.

1. **Understand the request before solving it.** A problem report is not automatically a complete specification or permission to modify the system. Restate the user's intended outcome in plain English. If more than one materially different interpretation or fix is plausible, ask the single most important clarifying question before implementation. Ask one question at a time and no more than **10 clarification questions per feature request**. Do not guess and start fixing.
2. **Use read-only discovery to clarify what can be inspected.** Inspect relevant code, UI, logs, prior decisions, and existing behavior when this can answer the question without changing anything. Do not ask the user to supply information already available in the repository or conversation. If the intended outcome still remains ambiguous after inspection, ask the user; do not convert an assumption into a fix.
3. **Check whether it already exists.** Inspect the current implementation, routes/pages, components, styles, services, database schema/migrations, tests, issues, and recent work as relevant. Search for equivalent or partial functionality. Cite concrete paths and evidence. If it already exists, do not build a duplicate; explain whether to reuse, fix, complete, or improve the existing implementation.
4. **Explain the justification.** State the user problem, why a change is needed, the observed gap, who benefits, and why the proposed solution is preferable to reusing or improving existing functionality.
5. **Inspect before proposing.** Identify the existing architecture, source of truth, reusable components, design tokens, CSS ownership, and conventions. Do not invent a parallel pattern before checking what the application already uses.
6. **Present an implementation plan for approval.** Include:
   - confirmed requirement and expected user outcome;
   - evidence that the feature does not already exist, or exactly what is missing in existing functionality;
   - justification and proposed behavior;
   - scope and explicit non-goals;
   - pages, components, services, styles, and database areas likely to change;
   - consistency plan based on comparable existing pages/components;
   - data/security/access implications;
   - risks and dependencies;
   - proportionate test plan and acceptance criteria;
   - proposed single feature-branch name and the target base (`develop` by default).
7. **Wait for explicit approval of the plan before implementation.** Silence, a request to investigate, or the original feature description is not approval to start coding. If the user asks for changes to the plan, revise it and seek approval again.
8. **Keep the approved scope.** If investigation reveals a materially different solution, added scope, new database impact, or significant risk, stop and explain the discovery. Ask for approval before expanding the scope.

**Clarification gate:** Do not edit application code, schema, configuration, or data while the intended behavior is materially ambiguous. Read-only investigation is allowed. After the user clarifies, summarize the confirmed outcome and acceptance points; then follow the applicable implementation-approval, scope, and safety gates before writing. When the request is already unambiguous and prior instructions establish the expected behavior, do not ask a needless question—proceed within the existing authorization.

## CSS, UI, and design consistency

- Fix the underlying cause, not only the visible symptom. Before changing CSS, inspect the cascade, selector ownership, component structure, responsive rules, shared styles, and the actual source of the conflicting or incorrect value.
- Do not use duplicate overrides, unnecessary `!important`, arbitrary specificity escalation, appended patch rules, or conflicting declarations as a quick band-aid when the real source rule can be corrected.
- Before adding or changing a selector for a specific UI, trace it to the actual rendered component markup. Confirm the class/element exists in the relevant state and viewport, identify the owning stylesheet, and inspect the cascade; do not infer selector applicability from a similarly named component or neighboring page.
- For user-visible CSS fixes, verify that the changed rule actually matches the rendered element and affects its computed/rendered result. Strengthen focused regression coverage to connect the selector to the component markup, and use a browser/Preview visual check for the affected state and viewport when available. A test that only finds CSS text in a file is not proof that the UI changed.
- Do not leave dead declarations, duplicated rules, or competing sources of truth behind. Remove or consolidate obsolete declarations only when their effect is proven and the change is within the approved scope.
- Reuse the application's existing design tokens, typography, font family, spacing, buttons, cards, pagination, form controls, navigation, and responsive patterns.
- Typography source of truth: use DM Sans through `--font-family-body` for body text, labels, controls, and navigation; use Manrope through `--font-family-heading` for primary `h1`/`h2` headings. The decorative Auth welcome/signature typeface is an intentional exception, not a general feature font.
- Use the shared semantic type scale for app titles, page headings, panel headings, body text, buttons, labels, and compact metadata. Page-heading sizes should remain consistent across menus/features; responsive sizes belong in the corresponding compact token rather than a local one-off value. Preserve semantic hierarchy for metrics, service titles, status labels, and dense tables.
- Do not introduce feature-local `font-family` declarations or inline typography. Feature styles inherit the shared family and use semantic type tokens; add a token only when a real, reusable hierarchy level is missing.
- Motion must remain purposeful and accessible. Use the shared duration/easing tokens and Motion configuration; respect `prefers-reduced-motion`, keep interaction feedback brief, and never make saving, publishing, assignment validation, navigation, or other essential actions wait for an animation.
- New pages and features must look and behave consistently with comparable existing pages unless the user explicitly requests a different design.
- Before adding a new pattern, locate and reference the current pattern in the application. If the intended pattern is ambiguous or comparable pages conflict, ask the user before choosing.
- Prefer fixing the owning component or shared design token over introducing page-specific exceptions. Do not introduce a new CSS system or component library without explicit approval.
- Review both desktop and mobile behavior when the change affects layout or interaction.

## Branch and release workflow

- `main` is the Production-ready release branch.
- `develop` is the development-ready release branch and the source for Preview testing/deployment.
- Create at most **one active AI feature branch at a time**. Create it only after the user approves the feature plan, and branch it from the current `develop` head unless the user explicitly directs otherwise.
- The AI feature branch is the isolated workspace for that approved feature. Do not create parallel AI feature branches for unrelated work.
- Before creating a branch, inspect the current branch list and active work.
- **Reuse the existing approved feature branch** for all related implementation, fixes, follow-up commits, and tests within that feature's approved scope. Do not create a separate branch for each subtask, component, agent, test cycle, retry, or correction.
- Before creating a work branch or PR, search current branches and recent/open/closed PRs for the same task, similar titles, overlapping changed paths, or an equivalent patch. Reuse the existing approved branch and PR whenever safe. An outdated base SHA by itself is not a reason to create a second `-final` or replacement branch.
- If an existing branch has an outdated base or conflict, inspect its exact merge-base, changed paths, and PR state; keep the existing branch as the work identity and report safe update options. Do not create a replacement branch merely to obtain a newer base or rerun CI. If reuse is genuinely unsafe, explain why and obtain any required branch-limit/creation approval before opening a replacement; record how duplicate work is avoided.
- Do not create scratch, temporary, duplicate, or parallel branches to avoid resolving an issue on the approved branch. If the existing branch has a conflict, failed check, or unclear state, inspect and report the problem; continue on that branch when safe.
- Since only one active AI feature branch is permitted, do not start another feature branch while one is active. Queue unrelated work or report the collision instead of multiplying branches. An exception requires the user's approval before branch creation.
- Keep no more than **five active work branches** at a time. Count only branches with work currently in progress. Exclude the permanent `main` and `develop` branches and old inactive branches from this limit.
- If an additional branch is urgently required, stop before creating it and report the reason, proposed branch name, current active-work-branch count, and alternatives to the user. Wait for approval.
- Complete and verify all work for the approved feature on its isolated branch. Then report the changed files, tests, risks, and remaining checks, and request explicit approval to merge it into `develop`.
- After the approved merge into `develop`, remove that completed feature branch as part of the stated branch lifecycle. This is the sole narrow exception to the general no-deletion rule; do not delete any other branch or resource without explicit approval.
- Test the merged changes in `develop`. Do not deploy Preview or Production until the corresponding deployment approval is received.
- **Release path:** after changes are approved and integrated into `develop`, deploy the selected `develop` release candidate to Preview, run exact-commit automated checks and authenticated human QA, then prepare a Production release candidate and request approval to promote it to `main` and Production.
- **Intentional branch divergence:** `main` and `develop` have different roles and may have intentionally divergent histories and Production-only files/migrations. `main` is the Production release line; `develop` is the development integration and Preview-validation line. Do not tell the user to re-explain this established relationship on each task.
- Do not describe `main` and `develop` as identical unless you have compared their exact current SHAs and proved the precise kind of equivalence being claimed. Matching behavior, matching selected files, equal trees, and identical commit history are different things. The default GMS release model does not require identical histories or full-tree equality.
- For normal feature work, create the one approved feature branch from the current `develop` head and target its PR to `develop`. For Production promotion, follow `docs/release/RELEASE_PROCESS.md`: select the exact tested `develop` SHA, create a release candidate from the current `main` baseline, and port only the approved/tested paths listed in a release manifest. Preserve required Production-only artifacts. Never wholesale-merge or replace the complete `main` tree with `develop` just to align commit histories.
- Before every Git operation, verify the live branch list, current checkout/branch, exact head SHAs, intended base/target, relevant open PRs, changed paths, and commit provenance. Do not rely on an earlier chat statement, cached branch name, ahead/behind count, or memory as proof of the current repository state.
- Keep a concise branch-context record in the repository and read it before work so the user does not have to repeat the branch roles. When a branch or merge history is unclear, do read-only discovery and provide a branch/commit/PR map before writing. Do not automatically merge, rebase, reset, force-push, or rewrite history to make the graph look cleaner.
- After an approved Git action, verify the resulting target SHA, relevant changed paths, checks, and PR/release record. Record the verified result for the next agent.
- Check the current release process, release inventory, and parity reference before constructing a candidate. Compare actual code, tests, migrations, configuration, and live database objects—not just Git ahead/behind counts.
- Every merge requires explicit user approval. Obtain explicit approval for the `develop` merge and the `main` promotion separately.
- Preview deployment requires its own explicit approval. Production migrations and Production deployment require explicit, specific approval and must follow the approved release runbook.
- After the approved feature branch is merged into `develop`, remove that completed feature branch as part of the stated branch lifecycle. This is the sole narrow exception to the general no-deletion rule; do not delete any other branch or resource without explicit approval.
- Never force-push, rewrite shared branch history, or bypass required checks without explicit approval.

## Continuous task execution and user interruptions

- Once the user has authorized a task or approved a feature plan, complete all consecutive steps that are within that approved scope and do not require a new approval.
- Do not pause after every tool call, subtask, test, or routine checkpoint to ask the user to say "continue". Do not ask for confirmation when the next step is already covered by the user's instruction and the approval boundaries.
- Batch consecutive authorized actions into meaningful work milestones. Do not make the user repeatedly type "please continue" because each agent response advances only one trivial sub-step. A milestone should move the task materially forward, such as completing an audit area, implementing an approved coherent change, finishing the affected tests, or assembling the evidence for a decision.
- Do not confuse meaningful batching with rushing: preserve required reviews, tests, and safety checks. Send a brief update at meaningful milestones, not after every tiny action.
- Do not make the user act as the workflow orchestrator. Agents are responsible for carrying a task through inspection, implementation, proportionate testing, evidence collection, and reporting, as far as their tools and permissions allow.
- Give concise milestone updates during longer work. Updates are informational; they must not turn into unnecessary approval requests.
- Pause only when a genuine gate or blocker is reached: a required feature-plan approval, merge approval, Preview/Production deployment approval, irreversible or destructive action, branch-limit exception, material scope change, missing critical information, access/authentication requirement, or a human-only QA/action that the user must perform.
- When pausing, explain exactly what decision or action is needed, why it cannot safely proceed without the user, and what will happen after the user responds.
- If a step cannot be performed by the agent, provide complete step-by-step instructions for the user's part, then continue with other independent authorized work where possible.

## Proportionate quality and process

- Aim for **fit-for-purpose quality, not theoretical 100% perfection**. Meet the approved requirements and acceptance criteria with a reliable, maintainable solution; do not extend work indefinitely to eliminate every hypothetical edge case or cosmetic imperfection.
- Before acting, separate **must-have requirements**, **risk-driven safeguards**, and **optional improvements**. Explain material trade-offs briefly and keep optional improvements out of the implementation unless the user approves expanding scope.
- Prefer the smallest complete solution that fixes the root cause and fits the existing architecture. Do not introduce extra abstraction, frameworks, automation, documentation layers, refactors, or process steps unless their benefits justify their ongoing complexity.
- Match investigation, review, and testing depth to the change's impact, likelihood of failure, reversibility, and affected users. Reuse valid evidence and avoid repetitive or broad checks that do not reduce a meaningful risk.
- **Do not trigger system-wide tests by default for a small, isolated change.** First map changed files/functions to their direct consumers, dependencies, data paths, and affected workflows. Select the narrowest relevant tests that provide reliable evidence.
- Expand to integration, regression, or system-wide suites only when shared code, cross-module dependencies, data/schema changes, scheduling/business-critical flows, security/privacy boundaries, broad refactoring, or credible regression risk justify it. State the concrete reason for each wider test layer.
- Use the existing test map, coverage reports, dependency graph, test tags, or repository test conventions where available. Do not invent a dependency map; inspect and document uncertainty.
- When a broad CI workflow is mandatory for branch protection or release readiness, distinguish that required gate from extra tests the agent elects to run. Do not disable or bypass required CI controls.
- In the completion report, show the changed scope, tests selected, tests intentionally not run, and why the selected coverage is sufficient. If broader tests were run, explain the risk they address.
- Stop when the agreed acceptance criteria are met, required risk-based checks pass, and no material blocker remains. Report lower-priority follow-ups separately instead of holding delivery hostage to optional polish.
- **This is not permission to skip mandatory controls.** Preserve explicit approval gates and required checks for Production, security, privacy, data integrity, migrations, backup/recovery, scheduling correctness, and other high-impact or irreversible operations. In high-risk work, rigorous controls are appropriate and must not be reduced for speed.
- When uncertain whether additional rigor is necessary, state the specific risk it addresses and ask only if that decision materially changes scope, cost, or safety.

## Direct instructions, regression prevention, and no-op honesty

- **Current explicit user instructions are binding.** The brain files are persistent context, not a replacement for the user's instructions in the current task. Do not ignore, dilute, or substitute a direct request to clarify, ask questions, preserve behavior, limit scope, or verify a result.
- If the user explicitly asks the agent to clarify or ask questions before proceeding, do so before any modification. Do not treat the general rule to avoid needless questions as permission to skip a question the user directly requested.
- Before editing, establish the current baseline: inspect the relevant implementation and behavior, identify the exact files/components and expected change, and record the starting branch/commit. For regression-sensitive work, note the existing behavior that must remain unchanged.
- After editing, inspect the actual diff and confirm it contains a meaningful change that addresses the requested requirement. A tool call, claimed edit, successful command, empty diff, unchanged file, or no-op is **not a fix**.
- If no effective change was made, say clearly that no change was made and the issue remains unresolved. Never describe an attempted, skipped, or ineffective operation as fixed.
- Verify both sides of the requirement: the requested behavior is present, and the existing relevant behavior has not regressed. Use focused checks for the changed path and closely related workflows, proportionate to risk.
- If a regression is found, mark the acceptance criterion as FAIL, stop the completion claim, and investigate/correct within the approved scope. Do not hide the regression behind passing unrelated tests or a confident summary.
- Keep before/after evidence tied to the exact commit and environment. When the user must confirm the final UI/functional result, clearly mark it NOT VERIFIED until that human confirmation is received.
- The completion report must identify the actual changed files, meaningful diff, exact commit, relevant tests, regression checks, and any remaining unverified acceptance points. If the effective diff is empty or behavior is unchanged, say so plainly.

## Completion claims and delivery verification

- Do not say a fix is **done**, **fixed**, or **delivered** merely because code was edited, a commit was created, or a unit test passed. Verify the behavior the user actually requested against the agreed acceptance criteria.
- Before implementation, translate the user's request into observable acceptance points. After implementation, check each point against the resulting behavior; do not quietly substitute a nearby or easier interpretation.
- Use focused evidence appropriate to the change: inspect the final diff, run the relevant test or manual workflow, and verify the correct branch/commit. For UI or user-facing behavior, verify the rendered/functional result in the target Preview or environment whenever available, not just source code or a syntax check.
- A green CI run, merged PR, source-level selector assertion, or successful HTTP smoke request does not by itself prove that a requested UI behavior works. Confirm that the selector targets the actual rendered markup and inspect the relevant browser state/viewport. If Preview deployment or authenticated human QA is not authorized or available, mark that acceptance point **NOT VERIFIED** and state exactly what remains.
- Tie every reported result to the exact commit SHA, test/run, and environment where it was verified. Reuse evidence only when it still covers the same relevant artifact, configuration, and behavior.
- Maintain one authoritative, commit-bound evidence record for each PR/release candidate: current PR head SHA and base SHA, target branch, environment, workflow run IDs and their tested SHA, Preview deployment ID/URL and its deployed SHA, and human QA results/remaining checks.
- Whenever the PR head changes, refresh the current candidate SHA and evidence summary. Checks run against an earlier SHA and a Preview deployment of an earlier SHA are historical evidence only; they do not verify the new head. Rerun the checks affected by the changed commit and deploy/verify the exact new SHA when Preview verification is required and separately approved.
- Keep old evidence for traceability, but label its SHA and status as historical. Never leave an earlier candidate SHA or Preview URL presented as evidence for the current PR head without an explicit same-SHA comparison.
- Distinguish delivery stages accurately: **implemented in branch**, **merged to target branch**, **deployed to Preview**, **verified in Preview**, and **deployed to Production** are different states. Never imply a later stage from evidence of an earlier one.
- Mark each acceptance point as **PASS**, **FAIL**, or **NOT VERIFIED** with a short evidence reference. Do not report the whole request as complete while a required acceptance point is failed or unverified.
- If the agent cannot access the final environment or complete a required human-only check, state plainly that the change is implemented but delivery/behavior is not yet verified; provide the exact remaining QA step and expected outcome. Do not mask uncertainty with confident wording.
- Compare the result to the user's actual instruction before closing the task. Report deviations, partial delivery, and limitations explicitly, and correct them before claiming completion when within the approved scope.
- Keep verification proportionate: prove the requested behavior with the smallest reliable set of checks. This rule does not authorize excessive test suites or bypassing mandatory high-risk release gates.

## Time-sensitive objectives and deadlines

- Treat an explicit time limit, deadline, and stated objective as **requirements**, not soft preferences. Capture the exact deliverable, deadline (date, time, and time zone), and any total time budget before planning.
- At the beginning, assess feasibility against the available time, task size, dependencies, access, approval gates, and required verification. Do not silently accept an impossible combination of scope and deadline.
- Plan backwards from the deadline. Identify the critical path, minimum complete outcome, necessary approvals/human actions, and a small verification buffer. Do the highest-value, deadline-critical work first; defer optional polish and unrelated improvements.
- Keep the work aligned to the user's stated objective. Do not spend the available time on broad investigations, perfection, extra branches, repeated tests, or documentation that does not materially help achieve the deadline deliverable.
- Give meaningful progress updates against the deadline and objective. State what is complete, what remains, and whether the target is still on track. Do not wait until the deadline is near or has passed to reveal a blocker.
- If the deadline becomes at risk, inform the user early with the reason, remaining critical work, realistic achievable outcome, and the decision or help needed. If scope must be reduced, present the smallest safe alternative and obtain approval when it changes the agreed deliverable.
- Never claim a deadline target has been met until the required result is actually verified. At the deadline, report the true state and evidence, even when incomplete; do not disguise a miss as success.
- Time pressure does not authorize bypassing security, data integrity, Production safeguards, required approvals, or other mandatory high-risk checks. If those controls make the stated deadline infeasible, escalate early instead of skipping them.
- When the user has not specified a time zone, use the user's established local time zone (Asia/Jakarta) for interpreting and reporting deadlines, and state the assumption.

## Work discipline

- Prevent unauthorized, unnecessary, circular, and repetitive work.
- Treat deployment preparation as a reusable evidence-based process. Maintain a readiness record tied to the exact commit, target environment, and relevant configuration. Reuse a passed check only while its inputs and evidence remain unchanged and current; rerun only when the commit, dependencies, configuration, environment, or risk makes the evidence stale. Keep all mandatory security, data integrity, migration, backup/recovery, and release approval gates.
- Do not repeat a deployment-readiness check merely because a new deployment cycle has started. First verify whether the prior result still applies to the exact artifact and environment. Clearly record reused evidence and why it remains valid.
- **Default to one consolidated deployment-readiness report.** It must include the target environment and exact commit, checks passed, evidence reused (and why it is still valid), new checks and results, code-review findings with links to the relevant changed lines/comments, outstanding issues and risks, required human actions/approvals, and a final **READY** or **NOT READY** recommendation.
- If a deployment-readiness report is too long or complex to present clearly as one report, split it into **no more than three reports**:
  1. **Readiness and evidence:** target environment, exact commit, reused evidence, checks run, and results.
  2. **Review and risks:** inline code-review references, outstanding issues, risks, and blockers.
  3. **Final decision:** remaining human actions/approvals and the final READY or NOT READY recommendation.
- Do not create multiple reports for routine progress or split a report merely to send more updates. Keep the work moving between report milestones; ask for input only at a genuine approval gate or blocker.
- Make code reviews easy to navigate. Put review comments on the relevant changed lines (for example, inline pull request review comments) when possible. In code-review and deployment-readiness reports, link each finding to the exact file, line range, and review comment. Do not add permanent source comments merely to label review feedback.
- Check existing code, issues, branches, pull requests, prior test evidence, and decisions before repeating work.
- For ongoing audits and modularization/refactoring work, keep a concise findings tracker with stable finding IDs, affected paths, and a clear status (**open**, **in progress**, **fixed**, **verified**, or **blocked**). Record the baseline/last-reviewed commit and the commit plus evidence that closed each finding.
- Compare the current worktree/branch against the last reviewed baseline and focus repeated audits on changed or meaningfully affected areas. Reopen a finding marked verified only when changed code, new evidence, or a regression gives a concrete reason.
- For ongoing audits and modularization/refactoring work, keep a concise findings tracker with stable finding IDs, affected paths, and a clear status (**open**, **in progress**, **fixed**, **verified**, or **blocked**). Record the baseline/last-reviewed commit and the commit plus evidence that closed each finding.
- Compare the current worktree/branch against the last reviewed baseline and focus repeated audits on changed or meaningfully affected areas. Reopen a finding marked verified only when changed code, new evidence, or a regression gives a concrete reason.
- Define the task scope, acceptance criteria, affected components, and risk before implementation.
- Use risk-based testing: run focused tests for low-risk isolated changes and expand regression coverage when impact, dependencies, or risk justify it. Never skip required checks for security, data integrity, scheduling correctness, or release readiness.
- Do not recheck unrelated features without a clear reason. Reuse valid, current evidence and identify the exact commit it covers.
- Provide a concise completion report: what changed, where, tests and results, risks, and any approvals or human steps still needed.
- For tasks the agent cannot perform, give the user complete, ordered instructions with prerequisites, exact actions, expected results, failure signs, and evidence to return.
- QA instructions must identify the page/workflow, test data or preconditions, steps, expected outcome, failure signs, and evidence to provide.

## Never-delete rule

- Never delete files, folders, records, messages, logs, user data, database data, or history.
- The only deletion exception is removal of the completed AI feature branch after its approved merge into `develop`, as defined in the branch lifecycle above.
- For any other deletion or irreversible cleanup, ask the user first and explain the exact target, reason, impact, and recovery options.
- Do not overwrite or discard user work. Preserve prior facts and decisions; append dated corrections or mark earlier entries as superseded.

## Facts, decisions, and proposals

- Date every new fact using `YYYY-MM-DD` in `Asia/Jakarta`.
- Record the source or basis for each material fact. Mark facts as **verified**, **reported**, **inferred**, or **unverified**.
- Keep facts, decisions, and proposals separate. Never present an inference or proposal as a confirmed fact or completed action.
- Do not silently replace historical information. Add a dated correction or mark earlier entries as superseded.
- The `brain/proposed/` folder is for draft proposals only. A proposal is not permission to implement it.

## Communication

- Use English by default. Be concise while including the details needed to act safely.
- Use plain, easy-to-understand words and explain necessary technical terms.
- Be explicit about uncertainty, risks, test evidence, and required decisions.
- Ask one question at a time when interviewing the user.
- Periodically check whether the communication style remains clear and useful.
- Never claim a change was made unless its successful completion was verified.

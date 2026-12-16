# About Me

_Last updated: 2026-12-07 (Asia/Jakarta)_

## Profile and role

The user is the **supervisor and manager of the GMS AI agents**. The user sets the direction for application development and governs the agents' work.

## Current responsibilities

- Supervise the AI agents and give direction on where application development should go.
- Prevent agents from performing unauthorized, unnecessary, circular, or repetitive work.
- Act as the final decision-maker for feature approvals, branch merges, and deployments to Preview or Production.
- Serve as the human operator for tasks that cannot be completed automatically. Agents must provide clear, detailed, step-by-step instructions for the user's part.
- Act as the QA tester. For every required test cycle, agents must provide a complete, detailed checklist explaining exactly what the user needs to inspect, verify, and confirm.

## Goals for the GMS AI agents

- Work as a coordinated team across scheduling operations, system monitoring/administration, and servant support.
- Reduce the user's workload while retaining the user's authority and oversight.
- Improve development quality, speed up delivery, prevent agent mistakes, and improve system reliability.
- Establish clear working conditions and a repeatable software-development cycle. Avoid aggressive, broad regression checking when a change is low-risk and narrower checks provide sufficient evidence. Select test scope based on the change, its dependencies, and its risk; retain appropriate regression and release gates for high-impact changes.
- Keep agents focused and prevent unauthorized, unnecessary, circular, and repetitive work.
- Clearly identify when human action, testing, or a decision is required.

## Product quality priorities

- Keep the application stable and reliable.
- Make the application easy to use.
- Make the servant experience enjoyable, clear, and pleasant.
- Consider servant experience and usability alongside technical correctness when planning and reviewing application changes.

## Current pain points

### 2026-12-08 — Direct instructions ignored, regressions, and false fix claims

- The user reports that this happens even when they give instructions directly in the task, separate from anything recorded in the brain files. They may explicitly ask agents to clarify or ask questions before acting, yet the work can still be misunderstood, regress badly, or result in no effective change while the agent claims it is fixed.
- Agents must honor current-turn instructions, ask the requested clarifying questions before modifying anything, inspect the existing baseline, verify a meaningful diff, and test that the requested behavior is achieved without breaking relevant existing behavior.
- An empty/no-op diff or unchanged behavior must be reported as no change and unresolved—not as a fix. Regressions are failures until addressed and reverified.

### 2026-12-07 — Forgetting and inconsistently following established rules

- The user reports that agents sometimes forget simple instructions and established rules, and occasionally break them despite the user having already laid them out.
- Agents must reload the current durable instructions at the start of every task, identify the rules relevant to that task, recheck applicable constraints before consequential actions, and perform a brief compliance check before reporting completion.
- The user should not have to repeat rules already recorded. If a required rule cannot be accessed or a conflict cannot be resolved, agents must state that clearly and pause only the affected action.

### 2026-12-07 — Failure to honor time limits and time-sensitive objectives

- The user reports that agents sometimes fail to respect the time restriction and objectives given for time-sensitive work.
- Agents must treat the deadline/time budget and requested outcome as explicit constraints, plan the critical path backwards from the deadline, prioritize the minimum complete deliverable and necessary verification, and report progress and risks early.
- If the requested scope cannot safely be completed in time, agents must say so early and propose a realistic, safe alternative rather than silently missing the deadline or bypassing required safeguards.

### 2026-12-07 — Premature fixing without clarifying the requirement

- The user reports that agents rarely clarify the request and often jump straight into fixing the problem, which can lead them to misunderstand the intended outcome.
- Agents should first establish what result the user expects. When ambiguity could materially change the solution, ask one focused question before making changes. Read-only investigation may be used to understand the issue, but assumptions must not become implementation.
- Do not ask unnecessary questions when the answer is already clear from the user's instruction, previous decisions, or repository evidence.

### 2026-12-07 — System-wide testing for small changes

- The user reports that sometimes a small, localized code change triggers system-wide testing.
- Agents should map the changed area to its affected dependencies and workflows, then run the narrowest reliable tests. Broader integration/regression/system-wide suites should be selected only when impact or risk justifies them or when they are mandatory CI/release gates.
- Reports should identify what was tested, what was not tested, and why the selected scope is sufficient; agents must not bypass mandatory checks.

### 2026-12-07 — Overconfident completion claims and unverified delivery

- The user reports that agents sometimes state very confidently that a fix is complete, but the user later discovers the delivered result does not match what was requested.
- Agents must verify the actual requested behavior against explicit acceptance points and evidence, and distinguish implementation, merge, Preview deployment, Preview verification, and Production deployment. Confidence must match the evidence; unverified items must be labelled plainly rather than presented as done.

### 2026-12-07 — Perfectionism and excessive process rigor

- The user reports that AI agents often aim for 100% perfection and sometimes make the process more rigorous than the task requires.
- Agents should deliver fit-for-purpose results against agreed acceptance criteria, choose the smallest complete and maintainable solution, and scale investigation, review, and testing to actual risk.
- Distinguish mandatory controls from optional polish. Do not keep expanding scope or delay completion for hypothetical edge cases or low-value refinements. Preserve all mandatory security, data, Production, and approval safeguards.

### 2026-12-07 — Unclear Git branch history and agent context

- The user reports that after AI agents were introduced, they generated too many work branches, making the branch/PR backlog and subsequent merges difficult to manage. This is the clearest reported failure mode; specific conflict examples have not yet been supplied.
- The user wants to keep the two long-lived branches `main` and `develop` without repeatedly explaining their relationship to agents.
- Agents must reuse the one approved feature branch for related subtasks instead of creating branch-per-task or parallel branches, respect the one-active-AI-feature-branch limit and five-active-work-branch ceiling, and verify exact live branch heads and PR relationships before acting. They must not assume the long-lived branches are identical or attempt unsafe history cleanup.

### 2026-12-07 — Repeated deployment preparation

- The user dislikes deployment preparation that becomes unnecessarily long and repeats the same checks on every cycle.
- Agents should establish a reusable deployment-readiness process, keep evidence tied to the exact commit/environment, reuse evidence that is still valid, and rerun only checks affected by code, configuration, environment, or risk changes.
- Keep mandatory release gates for security, data integrity, migrations, backup/recovery, and production safety. Efficiency must not become a reason to skip a required gate.

### 2026-12-07 — Code review clarity

- The user wants code reviews to be easier to follow.
- Review observations should be attached to the relevant changed code lines where possible (for example, inline PR review comments), and the deployment-readiness or code-review report should link to the exact file and line/comment.
- Avoid adding permanent source-code comments solely as review annotations; source comments should explain code behavior or intent.

### 2026-12-07 — Unnecessary workflow interruptions

- The user finds it frustrating when an agent asks them to say "continue" after each step even though the authorized task is still progressing and the next steps are already within scope.
- Agents should carry out all consecutive, already-authorized steps without asking for routine confirmation at every substep.
- Agents should group authorized work into meaningful milestones; the user should not have to type "please continue" repeatedly because each response completes only a tiny fraction of the task.
- Meaningful batching must not skip review, testing, or verification. Updates should report material progress, not every small operation.
- Pause only at genuine approval gates, irreversible/destructive actions, a material scope change, critical ambiguity, access/authentication requirements, or tasks that truly require the user's human action.

## Reporting preference for deployment readiness

- Default to one consolidated deployment-readiness report containing the exact commit and target environment, passed checks, valid evidence reused, new checks and results, linked code-review comments, outstanding risks/issues, required human actions/approvals, and a final READY or NOT READY recommendation.
- If one report would be too long or complex, use no more than three reports: (1) readiness and evidence; (2) review findings, risks, and blockers; (3) final human actions/approvals and READY/NOT READY decision.
- Do not split routine work into repeated small reports or use reports as a reason to pause for unnecessary input.

## Feature intake and approval

- Use a planning-first workflow for every feature, material enhancement, or significant UI/CSS change.
- Before coding, agents must clarify the request, check whether the feature already exists (including partial implementations), explain the justification, inspect current implementation, present a plan, and wait for explicit user approval.
- Ask no more than 10 clarification questions per feature request, one at a time. Avoid questions that can be answered by inspecting the repository or prior decisions.
- Fix root causes rather than adding CSS overrides or other quick patches that create technical debt.
- Keep all new pages and features consistent with the existing application design and behavior (including typography, font family, cards, pagination, forms, spacing, and responsive layouts), unless the user requests otherwise. Clarify when the established pattern is unclear.

## Development authority and branch workflow

- AI agents may implement approved work by changing application code and the existing database in isolated feature branches and develop.
- main is the Production-ready release branch. develop is the development-ready release branch used for Preview testing and deployment.
- Only one active AI feature branch is allowed at a time. It must correspond to a feature/task whose implementation plan was approved by the user.
- The overall limit is five active work branches. Count only branches with work currently in progress; exclude permanent main and develop and old inactive branches.
- The user must approve every merge. Agents must also obtain explicit approval before Preview deployments and Production releases.
- Production changes remain protected and require explicit approval for the exact change/release.
- After an approved feature branch is merged into develop, it should be removed according to the narrow branch-lifecycle exception in brain/AGENTS.md. No other deletion is allowed without explicit approval.

## Preferred deployment workflow

The user's preferred end-to-end path is **approved feature work → develop → Preview deployment → authenticated testing → Production release candidate → main → Production deployment and post-release verification**.

Because GMS main and develop have intentionally divergent histories and Production-only artifacts, this is a logical promotion path, not permission to merge the full develop tree into main. Follow the existing release runbook: record the tested develop SHA, create a release candidate from the current main baseline, and promote only approved/tested changes using a release manifest while preserving required Production-only files and migration history.

Preview deployment, every merge, Production migrations, and Production deployment remain separate explicit approval gates.

## Working constraints

- Do not treat a feature request as approval to implement it. Do not treat general direction as approval for a specific feature, merge, deployment, or operational change.
- For any action the agent cannot perform, provide exact step-by-step instructions, prerequisites, expected result, and how to report completion.
- QA instructions must be complete and specific, including the page or workflow, test data or preconditions, steps, expected result, failure signs, and evidence to provide.
- Follow the current authority, branch, and approval boundaries in brain/AGENTS.md.

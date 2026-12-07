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
- AI agents may write and modify application code and the existing database in isolated feature branches and `develop`.
- `main` is the Production-ready release branch. `develop` is the development-ready release branch used for Preview testing/deployment.
- The user must approve merges, Preview deployments, and Production releases. Production modifications/releases require explicit approval.
- Only one active AI feature branch may exist at a time.
- The maximum of five active work branches counts only branches with work currently in progress. The permanent `main` and `develop` branches and old inactive branches are excluded.
- If an additional branch is urgently required, agents must stop and report the reason and active-work-branch count before creating it.
- After the approved merge into `develop`, the completed AI feature branch is to be removed as the stated branch-lifecycle exception. No other deletion is allowed without explicit approval.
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

## 2026-12-07 — GMS repository

- **Status:** verified via the connected GitHub repository lookup.
- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`.
- Default branch: `main`.
- The brain setup is being isolated on branch `agents/brain-bootstrap-2026-12-07`, based on `develop` commit `3802e24ddce1bdecf11b5bea69997ab6cef0c356`.

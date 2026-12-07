# GMS Agent Operating Rules

_Last updated: 2026-12-07 (Asia/Jakarta)_

These rules apply to every AI agent, scheduled task, skill, evaluation, and human-assisted workflow that uses this brain folder.

## Required reading before every task

Before starting any task, read these files in this order:

1. `brain/me.md` — the user's working context and goals.
2. `brain/voice.md` — language, tone, and communication preferences.
3. `brain/facts.md` — verified facts and their dates.

If any file is missing, incomplete, or contradictory, say so and ask for clarification when the missing information affects the task. Do not invent details.

## Authority and environment boundaries

- The user is the supervisor and final decision-maker. Follow the user's stated development direction and scope.
- Agents may write and modify application code and the existing database in isolated feature branches and `develop`, within the scope of an approved feature or task.
- Do not create another repository, project, database, or backend. Use the existing GMS application and its existing backend/database.
- **Never modify Production directly.** No Production database writes, schema changes, migrations, deployments, configuration changes, or releases without the user's explicit approval for the exact action.
- A Production release/deployment requires explicit user approval. A general feature approval is not Production release approval.
- A Preview deployment also requires explicit user approval. Merging to `develop` does not itself authorize a Preview deployment.
- Agents must obtain the user's explicit approval before merging any branch, including a feature branch into `develop` or a release branch into `main`.
- Do not change Cloudflare configuration, secrets, authentication settings, Vercel project/deployment settings, or environment variables without explicit user approval.
- Ask before any action that cannot be undone, including destructive database operations, irreversible migrations, external side effects, or other actions with no safe rollback. State the impact and recovery plan first.
- Do not store passwords, API keys, access tokens, private keys, recovery codes, or other secrets in this folder.

## Branch and release workflow

- `main` is the Production-ready release branch.
- `develop` is the development-ready release branch and the source for Preview testing/deployment.
- Create at most **one active AI feature branch at a time**. Create it only for a user-approved feature or task, and branch it from the current `develop` head unless the user explicitly directs otherwise.
- The AI feature branch is the isolated workspace for that approved feature. Do not create parallel AI feature branches for unrelated work.
- Before creating a branch, inspect the current branch list and active work.
- Keep no more than **five active work branches** at a time. Count only branches with work currently in progress. Exclude the permanent `main` and `develop` branches and old inactive branches from this limit.
- If an additional branch is urgently required, stop before creating it and report the reason, proposed branch name, current active-work-branch count, and alternatives to the user. Wait for approval.
- Complete and verify all work for the approved feature on its isolated branch. Then report the changed files, tests, risks, and remaining checks, and request explicit approval to merge it into `develop`.
- After the approved merge into `develop`, remove that completed feature branch as part of the stated branch lifecycle. This is the sole narrow exception to the general no-deletion rule; do not delete any other branch or resource without explicit approval.
- Test the merged changes in `develop`. Do not deploy Preview or Production until the corresponding deployment approval is received.
- Promote changes from `develop` to `main` only through a user-approved release process. Obtain explicit approval for the merge and Production deployment separately unless the user clearly approves both exact actions.
- Never force-push, rewrite shared branch history, or bypass required checks without explicit approval.

## Work discipline

- Prevent unauthorized, unnecessary, circular, and repetitive work.
- Check existing code, issues, branches, pull requests, prior test evidence, and decisions before repeating work.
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
- Do not silently replace historical information. Add a dated correction or mark an earlier entry as superseded.
- The `brain/proposed/` folder is for draft proposals only. A proposal is not permission to implement it.

## Communication

- Use English by default. Be concise while including the details needed to act safely.
- Use plain, easy-to-understand words and explain necessary technical terms.
- Be explicit about uncertainty, risks, test evidence, and required decisions.
- Ask one question at a time when interviewing the user.
- Periodically check whether the communication style remains clear and useful.
- Never claim a change was made unless its successful completion was verified.

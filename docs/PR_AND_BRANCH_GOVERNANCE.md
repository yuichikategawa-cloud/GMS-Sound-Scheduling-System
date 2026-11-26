# Pull Request and Branch Governance

This document defines the routine limits and housekeeping rules for pull requests and Git branches in the GMS Sound Scheduling System repository. These rules support a small, reviewable integration queue and safe branch hygiene without weakening the project's release controls.

## Pull request limits

- Keep no more than **3 open pull requests** in the repository at a time during normal development. Draft pull requests count toward this limit.
- Before opening another pull request at the limit, finish, merge, or close an existing pull request where appropriate. Do not keep duplicate or superseded pull requests open.
- Prefer one focused pull request per coherent workstream. Split work only when the changes can be reviewed and integrated independently.
- Keep pull requests bounded and reviewable. State the purpose, scope, test/verification performed, risk, and any migration or deployment implications in the description.
- An exception may be made for an urgent security fix, production hotfix, or explicitly coordinated release. Record the reason in the pull request description and keep the exception limited to the work that requires it.
- The pull request limit is a workflow control, not permission to bypass review, CI, branch protection, or release approval requirements.

## Periodic branch review

- Review repository branches **weekly**, preferably at the end of the working week, and additionally at the end of a major workstream or release.
- The review should identify merged branches, branches associated with closed pull requests, stale branches, superseded branches, and branches with active or unreconciled work.
- For each deletion candidate, record at least: branch name, current head SHA, associated pull request (if any), merge/close status, whether it contains commits or file changes not present in the intended target branch, and the reason to keep or delete it.
- Recheck the branch head and pull request state immediately before deletion. A prior inventory is not sufficient evidence for a later deletion.

## Safe branch deletion criteria

A branch may be deleted only after its status and contents have been verified:

1. **Merged branch:** confirm the associated pull request is merged into the intended target, and confirm the branch's required code, tests, migrations, and workflow changes are present in that target.
2. **Closed, unmerged branch:** confirm every unique commit and required change has either been integrated elsewhere or is intentionally abandoned. If the intent or disposition of any unique work is unclear, retain the branch and ask for confirmation.
3. **Superseded branch:** confirm the replacement branch or pull request contains all required work, including relevant tests, migrations, and CI/configuration changes.
4. **Stale branch:** age alone is not a deletion reason. Inspect its commits and diff against the appropriate base before deciding.

Do not delete a branch merely because its pull request is closed, because its changes appear similar to another branch, or because it has not had recent activity.

## Branches to preserve

- Never delete `main` or `develop`.
- Preserve protected release, production, maintenance, and history/archive branches unless an explicitly authorized repository-maintenance decision says otherwise.
- Preserve branches tied to active pull requests, active work, unresolved reviews, or unreconciled commits.
- When uncertain whether a branch is disposable, keep it until its contents and ownership are clarified.

## Production and database release guardrails

Branch cleanup and pull request limits are housekeeping rules only. They do not authorize a production deployment, production database change, schema change, or migration.

- `main` remains the Production baseline and `develop` remains the integration branch.
- Production remains release-gated. No Production deployment, database change, or migration may proceed without the user's explicit approval.
- Continue to follow the project's migration reconciliation and drift-only requirements. Never reapply migrations already recorded in Production.
- A documentation or branch-maintenance pull request must not be treated as approval for unrelated code deployment or database operations.

## Review outcome

At each weekly review, leave a concise record in the relevant maintenance pull request or project work log summarizing:
- the review date;
- open pull request count and any documented exception;
- branches reviewed and branches deleted or retained;
- verification performed for each deletion; and
- unresolved branches requiring follow-up.

These rules should be revisited if repository activity or team size changes materially. Any change to the normal open-PR limit or cleanup cadence should be documented rather than applied informally.

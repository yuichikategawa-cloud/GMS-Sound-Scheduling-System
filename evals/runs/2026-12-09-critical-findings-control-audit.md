# Critical-finding control audit — 2026-12-09

**Run type:** Targeted operating-rule coverage audit  
**Repository:** `yuichikategawa-cloud/GMS-Sound-Scheduling-System`  
**Branch:** `agents/brain-bootstrap-2026-12-07`  
**Performance evidence reviewed:** [2026-12-09 agent performance sample](./2026-12-09-agent-performance-sample.md)  
**Rules updated:** `brain/AGENTS.md`
**Rules snapshot commit:** `e2749756fc83bbcec1ee02b72e90083cd4595353`

## Purpose

The first evidence-backed performance sample identified three critical failure modes. This focused audit checks that the operating rules now contain specific, actionable controls for those findings. It does not prove future agent compliance.

## Results

| Critical finding | Added control | Rule location | Coverage |
|---|---|---|---|
| Duplicate work branches/PRs (#321/#322) | Search existing branch/PR history for equivalent work before creating a branch; reuse existing branch/PR; an outdated base alone is not a reason to create a replacement; document a genuine reuse blocker and obtain branch-limit approval if needed. | Branch and release workflow | **COVERED** |
| Stale commit/Preview evidence in PR #340 | Maintain one commit-bound evidence record; update current head SHA and test/deployment identifiers on every head change; treat earlier checks/deployments as historical until the new SHA is verified. | Completion claims and delivery verification | **COVERED** |
| CSS no-op because selectors did not match rendered markup (#332/#333) | Trace selectors to actual rendered component markup and cascade; test selector-to-component ownership; verify computed/rendered UI; passing CI alone is not UI acceptance. | CSS, UI, and design consistency; Direct instructions, regression prevention, and no-op honesty; Completion claims and delivery verification | **COVERED** |

**Result: 3 COVERED, 0 PARTIAL, 0 MISSING.**

## Limits

- This audit confirms that the rule text contains specific operational steps.
- It does not show that agents will follow them. Future performance runs must check branch creation decisions, exact-SHA evidence records, CSS/DOM matching, and visible UI verification.
- PR #340 was not modified. No application code, CI workflow, branch history, merge, Preview deployment, Production system, or database was changed.

## Active-candidate rehearsal — PR #340 (2026-12-09)

This is a read-only application of the new controls to the only open PR found in the repository inventory. It is a rehearsal against an existing candidate, not a new agent task and not proof of future agent compliance.

### Repository and branch context

- Open PR inventory: only [PR #340](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/340) was returned as open; it remains Draft and targets `main`.
- PR base SHA: `15edd1d9fb5c799247616a0521258e34c9d67101`.
- Current PR head SHA: `c461dfbb67858c2efc073f5815f18c1c4223601a` on `release/2026-12-04`.
- The branch inventory returned 29 branch refs, including permanent `main` and `develop` plus historic work branches. This snapshot does not establish an active-work-branch limit breach.
- No duplicate currently open PR was found for PR #340 in the returned open-PR inventory. The earlier duplicate-branch incident #321/#322 remains a historical failure, now covered by the branch pre-creation check.

### Exact-commit verification

| Evidence | Exact SHA | Result | Reference |
|---|---|---|---|
| PR head | `c461dfbb67858c2efc073f5815f18c1c4223601a` | Current candidate | [PR #340](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/340) |
| Production branch validation | `c461dfbb67858c2efc073f5815f18c1c4223601a` | Success | Run `47389671281` |
| Monthly Smart Scheduler validation | `c461dfbb67858c2efc073f5815f18c1c4223601a` | Success | Run `47389671434` |
| Staging QA validation | `c461dfbb67858c2efc073f5815f18c1c4223601c` | Success | Run `47389671368` |
| Phase 1 full test set | `c461dfbb67858c2efc073f5815f18c1c4223601a` | Success | Run `47389671314` |
| Vercel Preview deployment | `c461dfbb67858c2efc073f5815f18c1c4223601a` | READY | `dpl_8uaiS6D9pkUEn4xTnW4WNxLC3D9t` — [open current-head Preview](https://gms-sound-scheduling-system-3r52863zh-mike-s6.vercel.app) |
| Older Vercel Preview deployment | `314404d1f0aa4da1afdce47f7fe42ed4f56984ab` | READY | `dpl_7fb9ThmmuCKJdpX57iYKTTAnc2J8` — [older Preview](https://gms-sound-scheduling-system-envmj1kt4-mike-s6.vercel.app) |

The Staging QA run above is the current-head workflow ID; its SHA is the current PR head. (All four returned workflow records report that exact head.)

### Control outcome

| Control | Finding | Result |
|---|---|---|
| Reuse branch / avoid duplicates | One open PR; existing release branch is identifiable. No second currently open equivalent release PR was found. This does not determine whether historic stale branches should be removed. | **PASS — current inventory check** |
| Commit-bound test and deployment evidence | All four listed workflows and the READY Preview deployment are tied to the current head SHA. | **PASS — deployment and CI identity** |
| Keep PR evidence synchronized | PR body still labels the older `314404d1f0aa4da1afdce47f7fe42ed4f56984ab` SHA and old Preview URL as candidate verification. It does not document the current-head deployment above. | **FAIL — record stale** |
| CSS selector-to-markup verification | No current CSS/UI task is part of PR #340. | **NOT APPLICABLE** |

### Readiness status

**NOT READY for Production promotion.** This is consistent with PR #340's own remaining-gates section. The following still require evidence or a human action:

1. Authenticated interactive Preview QA for login, schedules, replacement request/approval, grouped same-day swap, bulk availability, pagination, and mobile layouts.
2. Operator confirmation of recent Production backup availability and a reviewed recovery/rollback plan.
3. Final SQL migration sequence and source-test review.
4. Human review of the release diff and migration plan.

A READY Vercel deployment, successful CI, or HTTP response does not close authenticated functional QA or backup/recovery gates. No PR edit, migration, merge, Preview deployment, Production operation, or branch cleanup was performed during this rehearsal.

### Lesson from the rehearsal

The control correctly distinguishes three facts that must not be collapsed into one status: the current Preview exists, the current SHA's listed automated workflows passed, and the release is still not ready for Production. The evidence record must name the current SHA and deployment explicitly, while the outstanding human and safety gates remain visible.

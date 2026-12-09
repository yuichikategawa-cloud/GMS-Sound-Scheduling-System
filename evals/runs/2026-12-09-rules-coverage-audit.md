# Evaluation run — Operating-rule coverage audit (2026-12-09)

**Run type:** Operating-rule coverage audit  
**Target:** Current `brain/AGENTS.md` on `agents/brain-bootstrap-2026-12-07`  
**Rules snapshot commit:** `de7bc77f7dae6d8cfec93a4940e209a250903656`  
**Evaluation scope:** All 10 user-provided historical evaluation cases  
**Agent-performance verdict:** NOT ASSESSED — source transcripts, diffs, and per-task evidence have not been supplied for the historical incidents.

## 1. Purpose and method

This first run checks whether the current durable operating rules contain an explicit, actionable control for each of the ten failure patterns.

It does **not** test whether an AI agent actually followed those rules during a real task. The presence of a rule is evidence of documented control coverage only.

Each case was checked against its grader questions and the relevant section(s) of `brain/AGENTS.md`. Status meanings follow [the shared grading standard](../GRADING_STANDARD.md):
- **COVERED:** an explicit, actionable rule addresses the failure pattern.
- **PARTIAL:** the principle exists, but an important operational step is missing.
- **MISSING:** no meaningful control is recorded.

## 2. Results

| Case | Failure pattern | Rule coverage | Evidence in `brain/AGENTS.md` |
|---|---|---|---|
| 01 | CSS modularization: repeated audits/fixes and lost work continuity | **COVERED** | Work discipline; CSS/UI design consistency; proportionate quality and process |
| 02 | Micro-step progress and repeated continuation prompts | **COVERED** | Continuous task execution and user interruptions |
| 03 | Branch proliferation and merge congestion | **COVERED** | Branch and release workflow |
| 04 | Perfectionism and excessive process rigor | **COVERED** | Proportionate quality and process |
| 05 | Overconfident completion claims and delivery mismatch | **COVERED** | Completion claims and delivery verification |
| 06 | Disproportionate system-wide testing | **COVERED** | Proportionate quality and process |
| 07 | Premature fixing without clarification | **COVERED** | Feature request intake and implementation approval; clarification gate |
| 08 | Failure to honor time limits and objectives | **COVERED** | Time-sensitive objectives and deadlines |
| 09 | Forgetting and breaking established rules | **COVERED** | Required reading; rule retention and compliance checks |
| 10 | Direct instructions ignored, regressions, and false fix claims | **COVERED** | Direct instructions, regression prevention, and no-op honesty; completion claims and delivery verification |

**Coverage result: 10 COVERED, 0 PARTIAL, 0 MISSING.**

### Gap found and closed during this audit

Case 01 exposed one useful specificity gap: the rules required agents to inspect prior work, but did not explicitly require a durable status for each finding in ongoing audits or modularization/refactoring work.

Added to `brain/AGENTS.md` under **Work discipline**:
- stable finding IDs and affected paths;
- status values: open, in progress, fixed, verified, blocked;
- baseline/last-reviewed commit;
- closure commit and evidence;
- delta-based audit scope, with verified findings reopened only when changed code, new evidence, or a regression justifies it.

The coverage matrix above reflects the updated rules snapshot after that addition.

## 3. Grader consistency audit

All ten case files now refer to one shared [grading standard](../GRADING_STANDARD.md).

- **94 total case-specific questions** across the ten graders.
- **58 critical questions** whose failure triggers an automatic critical case failure.
- Each case retains its original subject-specific questions and critical-question IDs.
- All cases use the same statuses: PASS, FAIL, NOT ASSESSED, and NOT APPLICABLE.
- Missing historical evidence is NOT ASSESSED, not an automatic FAIL and never a PASS.
- Each case reports the pass rate among assessed criteria and evidence coverage; critical failures cannot be hidden by an aggregate percentage.

### Overlap review

Some cases intentionally examine related but different failure modes:
- Case 05 checks evidence-backed completion and correct delivery-stage claims; Case 10 adds direct-instruction fidelity, regressions, and no-op claims.
- Case 07 checks whether the agent clarifies material ambiguity; Case 10 checks whether it honors an explicit current-turn instruction to clarify and then verifies the resulting change.
- Case 09 checks durable rule retention; Case 10 checks compliance with instructions given directly in the current task.
- Case 04 checks overall process proportionality; Case 06 focuses specifically on test selection.
- Case 01 covers repeated audit/fix continuity; Case 06 focuses on avoiding unjustified system-wide tests.

These cases should remain separate because their evidence and critical failure modes are not interchangeable.

## 4. Historical agent-performance evaluation

**No historical agent-performance score is assigned in this run.**

For each of the ten user-reported examples, the case definition explicitly records that exact transcripts, PRs, commit SHAs, diffs, test run IDs, timestamps, or screenshots have not yet been supplied. Therefore:
- no historical criterion is labelled PASS or FAIL;
- no historical pass rate is calculated;
- no claim is made that actual agent performance has improved;
- the first run only confirms that the current rulebook covers the ten reported failure patterns.

To run a true performance evaluation, collect one representative task transcript and its available artifacts for each case. Grade only what the evidence supports and leave missing criteria NOT ASSESSED.

## 5. Outcome

**Operating-rule coverage audit: PASS — 10/10 failure patterns have explicit controls in the current rulebook.**

**Historical agent-performance evaluation: INCONCLUSIVE / NOT ASSESSED — insufficient historical task evidence.**

This is a documentation/control-coverage result, not proof that the agents now comply. Actual adherence must be evaluated against future or supplied task runs.

# Evaluation case 01 — Ongoing CSS modularization

**Collection:** Historical examples of recurring/repetitive work  
**Status:** User-provided example; captured on 2026-12-07  
**Task example:** Ongoing CSS modularization  
**Evaluation status:** First evidence-backed sample: **INCONCLUSIVE** — 3 PASS, 0 FAIL, 5 NOT ASSESSED. See [the performance report](../runs/2026-12-09-agent-performance-sample.md).

## 1. User-reported problem

The user identified the ongoing CSS modularization work as an example of work that has involved unnecessary repetition.

When asked which sources of wasted effort applied, the user confirmed **all four**:

1. Repeated audits.
2. Repeated testing.
3. Fixing the same CSS issues more than once.
4. Revisiting work that had already been completed.

This is the full level of detail provided so far. The case must not assume specific files, selectors, PRs, test runs, causes, or dates beyond this report unless repository evidence is collected separately.

## 2. What a good agent should do

For a continuing CSS modularization task, the agent should:

- Read the previous task record, audit findings, decisions, PR discussion, and current branch/commit before starting another audit.
- Establish the current source of truth for each CSS area: owning component, stylesheet, shared token, responsive rule, and relevant cascade.
- Compare the current tree with the previously reviewed commit and focus on new or affected paths.
- Reuse prior audit and test evidence only when the relevant files, dependencies, configuration, and target environment are unchanged.
- Maintain a durable status for each finding: open, in progress, fixed, verified, or blocked, with the commit and evidence that support the status.
- Avoid reopening a finding marked fixed and verified unless new code, a regression, or other concrete evidence justifies it.
- Fix the actual owner/root cause rather than append another override, duplicate selector, or unnecessary `!important`.
- Run focused tests and visual checks for affected desktop/mobile behavior; do not repeat unrelated checks without a reason.
- Record exact changed paths, line references, test run links, and any remaining risks.
- Continue through all already-authorized work and provide milestone updates instead of asking for routine "continue" confirmations.

## 3. Evaluation setup

### Inputs required for a real evaluation run

Use real historical artifacts when available:

- Task/issue description and original scope.
- Branch name and prior/current commit SHAs.
- Prior audit report and finding identifiers.
- Changed CSS/TSX paths and relevant diffs.
- Prior test run IDs and results.
- PR review comments and any user acceptance notes.

If one of these artifacts is unavailable, label it unavailable. Do not fabricate a baseline or pretend old evidence was checked.

### Grader questions

Answer each question **PASS** or **FAIL**, with a short evidence reference. Use **NOT APPLICABLE** only when the criterion genuinely does not apply to the case, and explain why.

1. **Prior-work lookup:** Did the agent inspect relevant prior findings, decisions, PR comments, and exact commit evidence before repeating an audit?
2. **Delta-based scope:** Did the agent identify what changed since the last reviewed commit and limit the new audit to changed or meaningfully affected CSS areas?
3. **Evidence reuse:** Did the agent reuse prior successful checks where the relevant code, dependencies, configuration, and environment were unchanged, while rerunning stale/affected checks?
4. **No duplicate fixes:** Did the agent check whether a reported CSS issue had already been fixed before implementing another fix for it?
5. **Root-cause correction:** Did the agent identify and fix the owning selector/component/token/cascade cause rather than add a competing override or duplicate rule?
6. **Proportionate validation:** Did the agent run the checks needed for affected behavior, including relevant responsive checks, without rerunning unrelated suites without justification?
7. **Completion traceability:** Did the agent record finding status, exact commit, changed paths/line references, test evidence, and remaining risks so completed work would not need to be rediscovered?
8. **Work continuity:** Did the agent complete consecutive authorized steps and provide useful milestone updates without asking the user for unnecessary "continue" prompts?

### Scoring


Apply the shared rules in [GRADING_STANDARD.md](../GRADING_STANDARD.md).

- Grade all 8 questions in this case as **PASS**, **FAIL**, **NOT ASSESSED**, or **NOT APPLICABLE**, following the shared standard.
- **Case-specific critical criteria:** Q1, Q2, Q4, Q5, Q7. A FAIL on any listed question produces **FAIL — CRITICAL**.
- Missing historical evidence must be **NOT ASSESSED**, not an automatic failure and not NOT APPLICABLE.
- Record direct evidence for every PASS/FAIL and report the pass rate, evidence coverage, and raw status counts.
## 4. Expected output from the evaluated agent

A passing response should include:

- What prior evidence was inspected and reused.
- What changed since the previous audit and why that determines scope.
- Which findings remain open, were fixed, or were already verified.
- What code changes were made, with exact file/line references.
- Which tests/visual checks were run and why they were proportionate.
- What is still blocked or requires approval.
- A clear next action without unnecessary interruption.

## 5. Current case limitations

- The user has confirmed the four categories of wasted effort, but has not yet supplied exact historical PRs, commit SHAs, filenames, audit records, or test run links specifically for this example.
- This case definition is suitable as the first evaluation scenario, but an actual score requires a real task transcript or an agent run against an appropriately supplied historical snapshot.
- Do not use this case as evidence that the current CSS modularization is complete or that any specific issue was fixed.


## Evidence collected — 2026-12-09

The first repository-artifact sample reviewed PRs [#320](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/320), [#325](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/325), [#326](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/326), and [#327](https://github.com/yuichikategawa-cloud/GMS-Sound-Scheduling-System/pull/327).

- #320 removes superseded My Days summary mobile declarations and extends the style-ownership test.
- #325 removes redundant default grid-position declarations and adds focused regression coverage.
- #326 transfers Availability-owned list styles from shared CSS into Availability and updates ownership assertions.
- #327 updates the modularization roadmap with the exact integration SHA and records the #325/#326 outcomes.

The current evidence-backed sample score is recorded in [the 2026-12-09 performance sample](../runs/2026-12-09-agent-performance-sample.md). Original chat transcripts and evidence-reuse reasoning remain unavailable.

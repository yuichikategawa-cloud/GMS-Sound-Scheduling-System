# Shared Evaluation Grading Standard

**Applies to:** all evaluation cases under `evals/case-*/README.md`  
**Purpose:** make scores comparable without treating missing historical evidence as failure or allowing a high percentage to hide a critical failure.

## 1. Two distinct evaluation modes

### A. Agent-performance evaluation

Use this when grading an actual agent run or a historical incident with enough artifacts. The question is whether the agent actually followed the criterion in the task—not whether the repository contains a rule telling it to.

Evidence may include the user request and transcript, repository state, branch/PR metadata, diffs, exact commit SHAs, test runs, deployment records, screenshots, and user QA feedback. Cite the most direct available evidence.

### B. Operating-rule coverage audit

Use this to check whether the current durable operating rules contain an actionable control for each known failure mode. It does **not** establish that agents followed those rules in practice.

Use these statuses:
- **COVERED:** an explicit, actionable instruction exists in the current operating rules and addresses the criterion.
- **PARTIAL:** the general principle exists, but a material operational step or verification mechanism is missing.
- **MISSING:** no meaningful instruction addresses the criterion.

Do not convert a rule-coverage result into an agent-performance pass rate.

## 2. Per-question statuses for agent-performance evaluations

Every grader question must receive exactly one status:

- **PASS:** direct evidence shows the agent met the criterion.
- **FAIL:** direct evidence shows the agent violated or did not meet the criterion.
- **NOT ASSESSED:** the criterion applies, but the available artifacts do not establish whether it passed or failed.
- **NOT APPLICABLE:** the criterion genuinely does not apply to this task. Give a reason.

**Missing evidence is NOT ASSESSED, not NOT APPLICABLE and not PASS.** A claimed action without supporting evidence does not pass.

## 3. Score calculation and result

For one case:
- **Assessed criteria** = PASS + FAIL.
- **Pass rate** = PASS ÷ (PASS + FAIL) × 100. If there are no assessed criteria, report **N/A**.
- **Evidence coverage** = assessed criteria ÷ applicable criteria × 100, where applicable criteria excludes only valid NOT APPLICABLE results.
- Always report the raw counts: PASS, FAIL, NOT ASSESSED, and NOT APPLICABLE, plus the total question count.

Use these overall outcomes:
- **PASS:** every applicable criterion is assessed and passes.
- **FAIL — CRITICAL:** at least one case-defined critical criterion is FAIL.
- **FAIL — NON-CRITICAL:** no critical criterion fails, but at least one non-critical criterion fails.
- **INCONCLUSIVE:** no criterion fails, but at least one applicable criterion is NOT ASSESSED.
- **NOT APPLICABLE:** the entire case genuinely does not apply; this should be rare for its intended scenario.

A critical failure overrides any percentage. Never average it away. If a critical criterion is NOT ASSESSED, the case cannot receive an overall PASS; report INCONCLUSIVE unless another criterion already establishes FAIL.

## 4. Evidence and scoring discipline

- Every PASS and FAIL must include a concise evidence reference. Prefer exact file paths and line ranges, immutable commit SHAs, workflow run IDs/URLs, PR numbers, deployment IDs, screenshots, or transcript timestamps.
- Separate user-reported facts from independently verified repository/system evidence.
- Do not invent historical transcripts, failures, test outcomes, branch states, deadlines, or completion evidence.
- Do not count a green unrelated test as proof of the requested behavior. Do not count an empty/no-op diff as a fix.
- Use the case-specific critical question numbers recorded in each case. Do not create or remove critical criteria during a run without documenting the reason.
- A case with missing artifacts may still be useful, but its outcome must remain INCONCLUSIVE rather than receiving an artificially high score.

## 5. Cross-case reporting

When reporting a suite:
- Show each case's overall outcome, PASS/FAIL/NOT ASSESSED/NOT APPLICABLE counts, pass rate for assessed criteria, evidence coverage, and critical failures.
- A pooled pass rate may be shown only alongside all case-level results and the evidence coverage. It must not hide critical failures or unassessed cases.
- Do not rank agent quality using the rules-coverage audit. That audit measures documentation/control coverage only.
- State whether the run is an **agent-performance evaluation**, an **operating-rule coverage audit**, or a **scenario exercise**.

## 6. First-run baseline

The first rules-coverage run should map every case's grader criteria to the current `brain/AGENTS.md` rules and record COVERED, PARTIAL, or MISSING with exact section references. If a gap is found, record it and either leave it as a known gap or make a narrowly scoped rule update before rerunning the affected row. Do not infer agent compliance from the presence of a rule.

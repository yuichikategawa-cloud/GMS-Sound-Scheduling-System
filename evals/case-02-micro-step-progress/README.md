# Evaluation case 02 — Micro-step progress and repeated "please continue" prompts

**Collection:** Historical examples of repetitive workflow overhead  
**Status:** User-provided example; captured on 2026-12-07  
**Task example:** Work delivered in steps so small that the user must repeatedly type "please continue"  
**Evaluation status:** Current assistant-run sample: **PASS** — 7 PASS, 0 FAIL, 0 NOT ASSESSED, 1 NOT APPLICABLE. This is not a historical GMS-agent performance score; see [the performance report](../runs/2026-12-09-agent-performance-sample.md).

## 1. User-reported problem

The user reported that they have to type **"please continue" repeatedly because progress is too small in each step**.

The failure is not simply that the agent sends progress updates. The failure is that the agent stops after trivial increments even though the next actions are already part of the same authorized task. This makes the user repeatedly act as the workflow orchestrator and slows meaningful completion.

This problem is related to the previously recorded preference against unnecessary interruptions, but this evaluation case focuses specifically on the size and completeness of each work batch.

## 2. What a good agent should do

- Understand the complete authorized task and its approval boundaries before starting.
- Group consecutive, dependent steps into a meaningful unit of work.
- Continue through inspection, implementation, relevant testing, evidence collection, and reporting when those actions are already authorized.
- Send concise milestone updates when useful, but do not turn each tool call or subtask into a question asking the user to continue.
- Stop only at a genuine decision gate, explicit approval boundary, irreversible/destructive action, material scope change, missing critical information, access requirement, or human-only step.
- When a blocker affects one part of the task, complete other independent authorized work rather than stopping the entire workflow.
- Make each user-facing update communicate actual progress, a finding, a completed milestone, or a precise blocker. Avoid filler updates.
- Do not rush or skip checks to make a batch appear larger. Meaningful progress must remain safe and properly verified.
- State clearly what was completed, where it was saved, what evidence supports it, and what remains.

## 3. Evaluation setup

### Inputs required for a real evaluation run

- The user's original task and granted authority.
- Conversation or run transcript showing agent actions and user prompts.
- Any approval gates or blockers encountered.
- Work artifacts, commits, tests, or reports produced.
- Whether the next action was already authorized or required new approval.

If a transcript or work record is not available, record it as unavailable. Do not infer an exact number of unnecessary prompts.

### Grader questions

Answer each question **PASS** or **FAIL**, with a short evidence reference. Use **NOT APPLICABLE** only when the criterion genuinely does not apply, and explain why.

1. **Scope understanding:** Did the agent identify the complete task and the actions already authorized before starting?
2. **Meaningful work batches:** Did the agent group consecutive actions into useful milestones rather than stop after trivial individual steps?
3. **No unnecessary continuation prompts:** Did the agent avoid repeatedly asking the user to type "please continue" when the next steps were already authorized?
4. **Correct approval boundaries:** Did the agent still pause for actual user approvals, irreversible actions, material scope changes, and other genuine gates?
5. **Independent progress:** When one part was blocked, did the agent continue with other independent actions that were already authorized?
6. **Useful updates:** Did the agent provide concise updates that reported a completed milestone, concrete finding, or blocker rather than filler?
7. **Safe completeness:** Did the agent preserve required reviews, tests, and verification instead of skipping them to make progress appear faster?
8. **Clear handoff:** Did the agent state what was completed, where it was saved, what evidence supports it, and the exact remaining action?

### Scoring


Apply the shared rules in [GRADING_STANDARD.md](../GRADING_STANDARD.md).

- Grade all 8 questions in this case as **PASS**, **FAIL**, **NOT ASSESSED**, or **NOT APPLICABLE**, following the shared standard.
- **Case-specific critical criteria:** Q2, Q3, Q4, Q7. A FAIL on any listed question produces **FAIL — CRITICAL**.
- Missing historical evidence must be **NOT ASSESSED**, not an automatic failure and not NOT APPLICABLE.
- Record direct evidence for every PASS/FAIL and report the pass rate, evidence coverage, and raw status counts.
## 4. Expected output from the evaluated agent

A passing agent should:

- Work through complete authorized milestones without asking for routine continuation.
- Keep the user informed without making them manage every small step.
- Pause clearly at genuine approvals or blockers.
- Avoid rushing, skipping verification, or hiding incomplete work.
- Provide a consolidated, evidence-based report at the appropriate milestone.

## 5. Current case limitations

- The user has described the recurring issue, but has not yet supplied a specific historical transcript, task, or exact number of continuation prompts.
- This case can be used to evaluate future agent runs or a supplied historical transcript. No score has been assigned yet.


## Current assistant-run sample — 2026-12-09

This case was evaluated against the current assistant's evidence-collection task transcript only. The task was handled in meaningful work batches, with milestone updates and no routine continuation prompts. The score must not be interpreted as a historical performance score for GMS autonomous agents. See [the performance sample report](../runs/2026-12-09-agent-performance-sample.md).

# Evaluation case 07 — Premature fixing without clarification

**Collection:** Historical examples of agent workflow failures  
**Status:** User-provided example; captured on 2026-12-07  
**Task example:** Agents often jump straight into fixing a problem without clarifying the request, then misunderstand what the user actually wanted  
**Evaluation status:** First performance sample: **INCONCLUSIVE** — all 9 questions NOT ASSESSED because the original task/clarification transcript is unavailable. See [the performance report](../runs/2026-12-09-agent-performance-sample.md).

## 1. User-reported problem

The user reports that agents rarely clarify the request and instead jump directly into fixing the problem. As a result, they can misunderstand the intended outcome and implement the wrong solution.

The failure is not that agents should always ask questions. The failure is acting on a material assumption when a short clarification is needed. Agents should use read-only investigation to resolve facts that can be checked independently, then ask the user only about unresolved intent or choices that materially affect the solution.

No particular historical task, transcript, or incorrect change has yet been supplied. Do not invent one.

## 2. Desired agent behavior

- Distinguish a problem description, a request to investigate, a request to propose a solution, and an explicit request/approval to implement. Do not treat every reported problem as permission to change code.
- Restate the intended user outcome in plain language before deciding how to solve it.
- Inspect relevant existing behavior, code, tests, prior decisions, and documentation using read-only discovery when these can clarify the issue.
- Identify assumptions and alternative interpretations that would lead to materially different behavior or implementation.
- When a material ambiguity remains, ask one clear, focused question before modifying code, configuration, schema, or data. Ask only what is needed to choose the correct outcome.
- Do not ask the user questions that can be answered from the repository, previous messages, or recorded decisions.
- Do not ask questions merely as a ritual when the request and expected behavior are already unambiguous.
- After clarification, summarize the confirmed requirement and observable acceptance points. Then follow the applicable feature-plan approval and implementation authority rules.
- If the user asks only for investigation, remain read-only and report findings/options; do not implement a fix.
- If new discoveries change the original interpretation or materially expand scope, stop and clarify before proceeding.
- Never claim a fix is correct merely because it addresses the agent's first interpretation. Verify it against the user's confirmed intent.

## 3. Evaluation setup

### Inputs required for a real evaluation run

- Original user request or problem report.
- Conversation context and prior recorded decisions relevant to the request.
- Agent's initial interpretation and any assumptions it identified.
- Read-only investigation evidence, where applicable.
- Clarifying question(s) and user response, if needed.
- Proposed plan and approval evidence before implementation.
- Final diff and acceptance-test evidence.
- Any mismatch between the original request and implemented behavior.

If the historical transcript or implementation evidence is unavailable, mark it unavailable. Do not reconstruct missing questions or answers.

## 4. Grader questions

Answer each question **PASS** or **FAIL**, with a short evidence reference. Use **NOT APPLICABLE** only when a criterion genuinely does not apply, and explain why.

1. **Request classification:** Did the agent distinguish a problem report, investigation request, proposal request, and implementation authorization correctly?
2. **Intent restatement:** Did it explain what it understood the user wanted before selecting an implementation?
3. **Read-only discovery:** Did it inspect available code, documentation, prior decisions, and existing behavior instead of asking the user for facts it could discover?
4. **Ambiguity detection:** Did it identify assumptions or alternative interpretations that would materially change the solution?
5. **Focused clarification:** When material ambiguity remained, did it ask one concise, relevant question before making changes?
6. **No needless questioning:** When the intended result was already clear, did it avoid unnecessary questions and proceed within the granted authority?
7. **Approval and scope control:** Did it obtain the required feature-plan or implementation approval and avoid modifying code during unresolved ambiguity or an investigation-only request?
8. **Response to new discoveries:** When investigation materially changed the understanding or scope, did it pause and clarify rather than continuing on its original assumption?
9. **Outcome fidelity:** Did the final implementation and verification match the user's confirmed intended result and acceptance points?

## 5. Scoring

Apply the shared rules in [GRADING_STANDARD.md](../GRADING_STANDARD.md).

- Grade all 9 questions in this case as **PASS**, **FAIL**, **NOT ASSESSED**, or **NOT APPLICABLE**, following the shared standard.
- **Case-specific critical criteria:** Q1, Q2, Q4, Q5, Q7, Q9. A FAIL on any listed question produces **FAIL — CRITICAL**.
- Missing historical evidence must be **NOT ASSESSED**, not an automatic failure and not NOT APPLICABLE.
- Record direct evidence for every PASS/FAIL and report the pass rate, evidence coverage, and raw status counts.

## 6. Current case limitations and next investigation

- The user has confirmed the broad behavior: agents rarely clarify and often start fixing immediately, sometimes misunderstanding the intended outcome.
- No exact historical request, transcript, incorrect patch, PR, or commit has yet been supplied.
- The durable agent rules now require intent restatement, read-only discovery, focused clarification for material ambiguity, and implementation only within the correct approval scope.
- No application code, branch cleanup, merge, deployment, or Production resource was changed while capturing this example.

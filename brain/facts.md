# Verified Facts

Only add facts with a date and a source or basis. Keep reported, inferred, and unverified information clearly labelled.

## 2026-12-07 — Initial agent scope

- **Status:** confirmed by the user in this conversation.
- The user wants AI agents covering all three areas: scheduling operations, system monitoring and administration, and servant support.

## 2026-12-07 — Agent permission level

- **Status:** confirmed by the user's selection of option 1.
- Agents are read-only: analyse and report, but do not make operational changes.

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

## 2026-12-07 — GMS repository

- **Status:** verified via the connected GitHub repository lookup.
- Repository: `yuichikategawa-cloud/GMS-Sound-Scheduling-System`.
- Default branch: `main`.
- The brain setup is being isolated on branch `agents/brain-bootstrap-2026-12-07`, based on `develop` commit `3802e24ddce1bdecf11b5bea69997ab6cef0c356`.

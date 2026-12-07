# Decisions Log

Append new decisions with a date. Do not erase or silently rewrite earlier decisions.

## 2026-12-07 — AI agent coverage

- **Decision:** Build coordinated AI agents for all three areas: scheduling operations, monitoring/administration, and servant support.
- **Source:** User confirmed "All three" in this conversation.

## 2026-12-07 — Agent authority

- **Decision:** Read-only. Agents may inspect, analyse, answer, and recommend; they may not change operational GMS data or configuration.
- **Source:** User selected option 1 (read-only).
- **Implementation:** Agent-wide guardrails are in `brain/AGENTS.md`.

## 2026-12-07 — Isolated documentation setup

- **Decision:** Create the brain workspace on `agents/brain-bootstrap-2026-12-07`, branched from `develop`.
- **Boundary:** No Production change, deployment, migration, merge, or database write is part of this setup.

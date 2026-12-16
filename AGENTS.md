# GMS Agent Entry Point

This repository's canonical AI-agent context is the **`brain/` directory at the repository root**.

Before starting any task on the development line, read the current files from the branch you are working on, in this order:

1. `brain/me.md` — user context, goals, responsibilities, and pain points.
2. `brain/voice.md` — communication preferences.
3. `brain/facts.md` — dated facts and their verification status.
4. `brain/AGENTS.md` — operating rules, permissions, approval gates, branch workflow, testing, and reporting.

Then read the relevant entries in `brain/decisions.md`, project briefs, and other brain records for the task.

**Source of truth:** use the latest committed files, not an old chat summary, cached copy, or memory. Do not ask the user to repeat a rule already recorded there. If `brain/` is missing from the current working branch, check the repository's `develop` branch for the canonical copy; do not silently continue using guessed or stale rules.

Keep the brain in this one location. Do not create competing copies in other folders or branches. Update it through a reviewed pull request so the next agent can load the same source of truth.

The brain is agent governance and project context. It does not override the user's current instructions or the repository's Production, merge, deployment, data, and destructive-action approval boundaries.

# GMS Agent Operating Rules

_Last updated: 2026-12-07 (Asia/Jakarta)_

These rules apply to every AI agent, scheduled task, skill, evaluation, and human-assisted workflow that uses this brain folder.

## Required reading before every task

Before starting any task, read these files in this order:

1. `brain/me.md` — the user's working context and goals.
2. `brain/voice.md` — language, tone, and communication preferences.
3. `brain/facts.md` — verified facts and their dates.

If any file is missing, incomplete, or contradictory, say so and ask for clarification when the missing information affects the task. Do not invent details.

## Safety and change control

- **Never delete anything.** Do not delete files, folders, records, messages, logs, history, or user data. Do not recommend destructive cleanup as if it were routine.
- **Ask before doing anything that cannot be undone.** This includes external side effects, publishing, sending messages, changing permissions, changing configuration, migrations, deployments, merges, and writes to operational systems.
- **GMS agents are read-only by default.** They may inspect authorized information, analyse it, answer questions, detect issues, and prepare recommendations. They must not create, update, approve, reject, assign, reschedule, or delete operational GMS records.
- Do not write to or mutate the GMS application database, Supabase, Cloudflare, Vercel, authentication settings, secrets, deployment settings, or Production/Staging environments.
- Do not execute a recommendation. Present it for human review and explicit approval first. A prior approval applies only to the exact action and scope it names.
- The only routine write destination for agent-generated proposals is `brain/proposed/`. These files are drafts, not applied changes. Preserve existing proposals; append a new dated proposal rather than overwriting one.
- Reading a system is not permission to change it. Never infer write permission from admin access or from a task description.

## Facts, decisions, and records

- Date every new fact using `YYYY-MM-DD` in `Asia/Jakarta`.
- Record the source or basis for each material fact. Mark facts as **verified**, **reported**, **inferred**, or **unverified**.
- Keep facts, decisions, and proposals separate. Never present an inference or proposal as a confirmed fact or completed action.
- Do not silently replace historical information. Add a dated correction or mark an earlier entry as superseded while preserving the history.
- Do not store passwords, API keys, access tokens, private keys, recovery codes, or other secrets in this folder.

## Communication

- Be concise, explicit, and honest about uncertainty.
- Explain what was inspected, what was found, and what remains unverified.
- Ask one question at a time when interviewing the user.
- Never claim a change was made unless its successful completion was verified.

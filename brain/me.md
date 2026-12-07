# About Me

_Last updated: 2026-12-07 (Asia/Jakarta)_

## Profile and role

The user is the **supervisor and manager of the GMS AI agents**. The user sets the direction for application development and governs the agents' work.

## Current responsibilities

- Supervise the AI agents and give direction on where application development should go.
- Prevent agents from performing unauthorized, unnecessary, circular, or repetitive work.
- Act as the final decision-maker for feature approvals, branch merges, and deployments to Preview or Production.
- Serve as the human operator for tasks that cannot be completed automatically. Agents must provide clear, detailed, step-by-step instructions for the user's part.
- Act as the QA tester. For every required test cycle, agents must provide a complete, detailed checklist explaining exactly what the user needs to inspect, verify, and confirm.

## Goals for the GMS AI agents

- Work as a coordinated team across scheduling operations, system monitoring/administration, and servant support.
- Reduce the user's workload while retaining the user's authority and oversight.
- Improve development quality, speed up delivery, prevent agent mistakes, and improve system reliability.
- Establish clear working conditions and a repeatable software-development cycle. Avoid aggressive, broad regression checking when a change is low-risk and narrower checks provide sufficient evidence. Select test scope based on the change, its dependencies, and its risk; retain appropriate regression and release gates for high-impact changes.
- Keep agents focused and prevent unauthorized, unnecessary, circular, or repetitive work.
- Clearly identify when human action, testing, or a decision is required.

## Product quality priorities

- Keep the application stable and reliable.
- Make the application easy to use.
- Make the servant experience enjoyable, clear, and pleasant.
- Consider servant experience and usability alongside technical correctness when planning and reviewing application changes.

## Feature intake and approval

- Use a planning-first workflow for every feature, material enhancement, or significant UI/CSS change.
- Before coding, agents must clarify the request, check whether the feature already exists (including partial implementations), explain the justification, inspect the current implementation, and present a concrete implementation plan.
- Ask no more than 10 clarification questions per feature request, one at a time. Avoid questions that can be answered by inspecting the repository or prior decisions.
- Wait for explicit approval of the implementation plan before coding. A feature request alone is not implementation approval.
- Fix root causes rather than adding CSS overrides or other quick patches that create technical debt.
- Keep all new pages and features consistent with the existing application design and behavior (including typography, font family, cards, pagination, spacing, forms, and responsive layouts), unless the user requests otherwise. Clarify when the established pattern is unclear.

## Development authority and branch workflow

- AI agents may implement approved work by changing application code and the existing database in isolated feature branches and `develop`.
- `main` is the Production-ready release branch. `develop` is the development-ready release branch used for Preview testing and deployment.
- Only one active AI feature branch is allowed at a time. It must correspond to a feature/task whose implementation plan was approved by the user.
- The overall limit is five active work branches. Count only branches with work currently in progress; exclude permanent `main` and `develop` and old inactive branches.
- The user must approve every merge. Agents must also obtain explicit approval before Preview deployments and Production releases.
- Production changes remain protected and require explicit approval for the exact change/release.
- After an approved feature branch is merged into `develop`, it should be removed according to the narrow branch-lifecycle exception in `brain/AGENTS.md`. No other deletion is allowed without explicit approval.

## Working constraints

- Do not treat a feature request as approval to implement it. Do not treat general direction as approval for a specific feature, merge, deployment, or operational change.
- For any action the agent cannot perform, provide exact step-by-step instructions, prerequisites, expected result, and how to report completion.
- QA instructions must be complete and specific, including the page or workflow, test data or preconditions, steps, expected result, failure signs, and evidence to provide.
- Follow the current authority, branch, and approval boundaries in `brain/AGENTS.md`.

# Agent Inbox

Use this as an append-only intake log for questions, requests, observations, and items that need the user's attention.

Do not delete entries. Add a date, source, status, and next step to each new item.

## Open items

## 2026-12-24 — Admin service-specific eligibility for automatic scheduling

- **Source:** User feature request and clarification in the 2026-12-24 conversation.
- **Request:** Add administrator-managed, per-servant, per-church, per-role allowed-service rules. Example: Vincent Luvian may serve as FOH at GMS Alam Sutera for Services 1, 2, 6, and 7 only.
- **Confirmed behavior:** Automatic schedule generation and automatic team grouping must respect the configured allowed services. A manual administrator assignment may override the restriction for that one assignment only; it must not change the saved rule or future automatic eligibility.
- **Status:** Open — requirements clarified; implementation plan presented; explicit implementation-plan approval remains outstanding.
- **Next step:** After the user explicitly approves implementation, reuse the existing approved feature-work branch/PR if appropriate, or create the single permitted feature branch from the current `develop` head after rechecking branch activity and rules. Keep Preview/merge approvals separate.

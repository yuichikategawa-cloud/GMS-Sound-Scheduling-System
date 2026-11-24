# Servant Record Merge and Deletion Rules

These rules govern the administrator-only servant merge and inactive-servant deletion workflows.

## Merge duplicate servant records

1. **Identity and authority**
   - An administrator must independently verify that both records represent the same person and explicitly confirm this in the merge dialog. The database refuses execution unless this confirmation is passed.
   - Both records must exist, be active, and have separate linked login accounts.
   - The administrator explicitly chooses the primary record. Its personal and CG profile information remains authoritative.

2. **Assignments and qualifications**
   - Assignments move from the duplicate to the primary record without changing assignment IDs or confirmation statuses.
   - Church-specific qualifications are consolidated without widening a servant's permitted roles at any church.
   - Pending serving requests, cross-church same-day conflicts, overlapping services, eligibility conflicts, and availability conflicts block the merge.

3. **Future availability and preferences — administrator review**
   - The preview lists future dated availability, current/future recurring availability rules, and active future serving preferences separately.
   - Nothing in these three categories is transferred by default.
   - The administrator may select individual records in each category for transfer to the primary servant.
   - Historical dated availability, expired recurring rules, and inactive/expired preferences are not offered as future-transfer choices.
   - Unselected records remain attached to the duplicate servant row, which is deactivated and retained for traceability.
   - The database revalidates every selected ID, date window, duplicate-date conflict, recurring-rule conflict, and resulting assignment eligibility inside the same transaction. Any failure rolls the entire merge back.
   - The audit trail records the exact IDs and counts transferred.

4. **Login accounts**
   - Both Auth accounts and profile rows are retained.
   - The duplicate servant row is deactivated, not deleted. Its login remains linked to that inactive row for traceability.

## Delete an inactive servant record

1. Only administrators can preview or execute deletion.
2. The servant must already be inactive.
3. Any assignment history blocks deletion, regardless of assignment status.
4. Any serving-request history blocks deletion, whether the servant was the requester, target, or replacement.
5. The administrator reviews the dependent-record counts and types the word DELETE before execution.
6. The database rechecks all guards and writes the audit record in the same transaction.
7. Only the servant row and its servant-owned configuration are removed: dated availability, recurring rules, serving preferences, and church-specific qualifications.
8. The Auth user and profile are retained. The account is not disabled, deleted, or automatically reactivated; its existing Auth status is unchanged.
9. Retained servant-role accounts with no servant row are shown in the admin directory as **Not linked to servant**.

## Release and database handling

- The new migrations must be reviewed and tested on Staging before any Production application.
- Do not apply these migrations or perform live merges/deletions as part of code review.
- Compare Staging and Production migration history/schema as part of the next release reconciliation. Migration drift is a tracked verification item, not an automatic blocker by itself; escalate only a confirmed functional, data-integrity, or security risk.

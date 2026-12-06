# Movement access history and revocation — draft notes

Status: desktop and mobile references are drafts awaiting review. They extend the assignment flow and are not locked.

## Mobbin patterns considered

- [Notion Removing a member](https://mobbin.com/flows/8449d0f1-05f5-4656-b45a-e5507e29d9c4) shows member removal as a dedicated access-management action rather than an incidental row click. The proposed Dynamic Solvents flow identifies the affected movement and recipient before revocation.
- [GitHub Editing member privileges](https://mobbin.com/flows/f4602ae6-b399-4f24-b784-ca700ae6eda8) makes the account and current permission context visible while changing access. Here, the summary repeats the job, movement, recipient and link state before the destructive action.
- [incident.io task assignment](https://mobbin.com/screens/f10501c5-9f0a-4800-8229-4becaefeb170) scopes a consequential action to the selected task. Dynamic Solvents keeps revocation scoped to one movement's assignment link/session.

## Product behavior represented

- Access history distinguishes opened, not opened, expired and revoked entries; only active links offer revocation.
- Every row and review step names the job and movement, recipient, and current access state. Do not show the actual one-time token.
- Confirmation states that revocation stops further use of the task link and active session; a new assignment is required to restore access.
- The saved outcome confirms revocation while keeping already-submitted assignment reports available for staff review. It does not imply a movement status change.
- Names, job IDs, movement IDs, and relative expiries are synthetic.

## References

- [Access history — desktop](workspace-movement-access-history-desktop-draft-v1.png) and [mobile](workspace-movement-access-history-mobile-draft-v1.png)
- [Revoke review — desktop](workspace-movement-access-revoke-review-desktop-draft-v1.png) and [mobile](workspace-movement-access-revoke-review-mobile-draft-v1.png)
- [Revoked outcome — desktop](workspace-movement-access-revoked-desktop-draft-v1.png) and [mobile](workspace-movement-access-revoked-mobile-draft-v1.png)

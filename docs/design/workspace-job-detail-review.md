# Job detail view — review draft

Status: Approved by the user on 2026-09-25; locked in [workspace-job-detail-lock.md](approved/workspace-job-detail-lock.md). Product UI remains unimplemented.

## Candidate

- [Job detail concept](concepts/workspace-job-detail-review-v1.png)
- Viewport: 1440 × 1024.
- Sample record: DS-SYN-2048 / Synthetic Client A. All displayed records are synthetic.

## Flow reference

[Snowflake — Resolving a case on Mobbin](https://mobbin.com/flows/d341d10e-c8da-48c7-a17c-ac4f16ba57d5) shows three stages: the record and action remain together; a confirmation names the selected record and action; the updated status and success message make completion visible. Apply the sequence to Dynamic Solvents’ own job and movement terminology without copying Snowflake’s visual identity.

This draft is the normal job-detail state before opening a consequential-action review. It keeps the selected job, movement, stops, readiness fact, charges, and documents in context. Dispatch review/confirmation and its success or conflict states are separate views to design and approve afterward.

## Approved constraints

- Sidebar matches the locked Operations Controller view: Overview remains active for the nested job route; no extra Jobs destination is added.
- Profile appears only in the sidebar footer; no top-right profile or signed-in email.
- Sign out is solid red without glow. Rectangular controls and cards use the approved soft rectangular corners.
- The user approved the visible stop and readiness details, owner information, charges, and document empty state as part of this view.

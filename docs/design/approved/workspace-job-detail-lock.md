# Job detail view — design lock

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked references

- [Desktop job detail](workspace-job-detail-desktop-v1.png) — 1440 × 1024.
- [Mobile job detail](workspace-job-detail-mobile-v1.png) — 390 × 844.

These references show the normal Ready state for synthetic job DS-SYN-2048 / Synthetic Client A. The desktop view presents the job, movement, stops, readiness, charges, and documents. The mobile view prioritizes job identity, status, cargo/ownership, movement stops, readiness, and the primary “Review and dispatch” action; supporting details continue below the viewport.

## Shared locked rules

- Keep Overview active for nested job routes; use the approved Operations Controller navigation.
- Show the profile only in the side navigation; no top-right profile or duplicate email.
- Use the approved flat red Sign out button and 6–8 px soft rectangular corners.
- Use synthetic records only. Do not add dates, deadlines, risk scores, or other unsupported data.
- Dispatch review, success, conflict, and recovery remain separate approved states, documented in [the mobile dispatch-flow lock](workspace-dispatch-flow-mobile-lock.md).

Treat both images as visual acceptance references. Do not implement until remaining role-specific pages and states are reviewed and locked.

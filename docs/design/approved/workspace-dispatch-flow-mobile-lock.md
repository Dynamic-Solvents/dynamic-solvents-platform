# Dispatch flow — mobile design lock

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked views

- [Dispatch review](workspace-dispatch-review-mobile-v1.png) — mobile viewport, 390 × 844. The staff member reviews job DS-SYN-2048, its route, movement stops, owners, and readiness evidence before confirming dispatch.
- [Dispatch success](workspace-dispatch-success-mobile-v1.png) — mobile viewport, 390 × 844. Confirms that dispatch was recorded for DS-SYN-2048 and offers a clear return to the job.

All record values are synthetic. The record → review → success sequence follows the previously reviewed [Snowflake case-resolution flow on Mobbin](https://mobbin.com/flows/d341d10e-c8da-48c7-a17c-ac4f16ba57d5), retaining Dynamic Solvents terminology and visual identity.

## Rules carried into these views

- Keep the selected job and readiness evidence visible during action review.
- Make the confirmed record and completed action explicit in the success state.
- Preserve the approved mobile palette, typography, spacing, and soft rectangular control corners; keep profile details out of the top bar.
- Use only the synthetic facts shown in the approved references. Do not add deadlines, risk scores, or other unverified data.
- Treat the approved images as the visual acceptance reference for any later implementation. Do not implement until remaining role-specific pages and states have been designed, reviewed, and locked.

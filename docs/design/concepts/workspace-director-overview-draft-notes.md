# Director overview — draft

Status: Draft desktop/mobile overview for Administrator, Portal Administrator, and Director/manager review. Not implemented.

## References

- [Desktop](workspace-director-overview-desktop-draft-v1.png)
- [Mobile](workspace-director-overview-mobile-draft-v1.png)

## Mobbin patterns

- [7shifts — view logs](https://mobbin.com/screens/7a7a5f8f-ef1b-462d-855e-355e10a294bc): compact summary metrics followed by focused operational sections; adapt the scannable grouping, not sales or labor analytics.
- [Deel — compliance documents](https://mobbin.com/screens/9f5af254-f966-4810-adbb-c428854523e3): show status and evidence completeness in a filterable list; adapt reviewable rows, not worker-document concepts.

## Data and permission rules

- This page is limited to Administrator, Portal Administrator and Director/manager, scoped to the authenticated organization.
- The current data supports open jobs and loaded counts, ready/dispatched movement totals, assigned registered-vehicle counts, currently recorded driver absences, active subcontractor grants, and completed movements without a verified completion report.
- Committed movement dates are unavailable; do not show overdue counts or on-time percentages. Cost rates/time rules are unavailable; do not estimate cost exposure. Vehicle registration does not independently establish physical availability.
- Synthetic labels and examples in the images are layout placeholders, not real organizations or work records. The current API caps loaded rows, so any summary needs a visible completeness warning when a limit is reached.
- Keep staff-only movement/evidence information inside the role-gated director page. Do not display exact GPS or client-only/public milestone data here.

## Remaining states

Access denied, initial loading, query error/retry, partial data/row-limit warning, empty open work, no active grants, no evidence gaps and a clean fully loaded report need desktop/mobile references.

# Sources — matching context added

Status: Desktop and mobile concepts are drafts awaiting user review. This design is not approved and must not be implemented until the user locks it and all in-scope views and states are approved.

## Draft references

- [Desktop draft](workspace-source-row-context-added-desktop-draft-v1.png)
- [Mobile draft](workspace-source-row-context-added-mobile-draft-v1.png)

## Purpose and behavior

Show the successful outcome after an Operations Controller adds matching context to an existing job from the no-eligible-job-match state. The context was saved, but the source row remains `Pending`; the context update does not link the source row or verify a movement fact. Keep the source row and saved job context in separate cards. The green check confirms only that the context save succeeded. Do not show green match checks beside the identifiers.

Keep the raw `AT TERMINAL` marker on the source-row card as unverified. Show the saved identifiers against the selected job, `DS-SYN-2048`, using synthetic values: container `DSYN7654321`, terminal `CAPE TOWN`, booking `BK-SYN-2081`, and visit `VIS-SYN-8851`. After explaining that a separate review is still required, make `Return to row review` the primary action. The existing pending-row review then shows any eligible candidate for a separate comparison and confirmation.

## Mobbin research and applied patterns

The following desktop web flows were inspected screen by screen:

- [ClickUp — Linking a task](https://mobbin.com/flows/97fc84b0-4ba6-4f52-ab12-ba7cc83f41cf): the flow gives immediate save feedback while keeping the parent list in view. Applied as a clear success panel and a direct return to the source-row review.
- [ClickUp — Adding a relationship](https://mobbin.com/flows/480e4e9b-ed90-4220-bb39-95ef8da3a39f): the selected relationship becomes visible in the task detail. Applied by showing the saved job context and its values on the outcome screen.
- [Fibery — Adding a database](https://mobbin.com/flows/b3a0a3c3-7e68-4638-9fb8-72a86010e1ea): choosing an existing relation is distinct from seeing the resulting relationship. Applied by separating the saved-context confirmation from the pending source-row decision.
- [Jira — Adding a linked task](https://mobbin.com/flows/af2a8d04-dc76-4d39-9a50-1d2d880ebb0d): the linked item appears within its parent record after saving. Applied by keeping the context's parent job visible, without implying that the report row itself is already linked.

Mobbin informs interaction only. Dynamic Solvents terminology, permissions, evidence rules and visual identity take precedence.

## Visual direction and ImageGen prompt set

Built with the ImageGen built-in tool using the approved no-match and row-review references. The prompt set asked for:

- A 1440 × 1024 desktop screen and a full-page narrow mobile screen for the Operations Controller's successful context-save state.
- The approved Sources shell with no top-right profile, black or near-black main copy, cobalt interaction accents, green save feedback, amber Pending/unverified markers, and soft rectangular controls.
- Separate source-row and saved-job-context cards, exact synthetic identifiers, and a clear next step back to row review.
- A success message that confirms only the context save, explicitly says the row still needs review, and does not claim a match or verified fact.

## Review focus

Confirm the success state cannot be mistaken for a confirmed match; `Pending` and the unverified raw marker remain visible and distinct; saved job context is easy to inspect; no identifier is marked as a confirmed match; the primary action returns to a separate review; and the black-text rule and mobile hierarchy are clear.

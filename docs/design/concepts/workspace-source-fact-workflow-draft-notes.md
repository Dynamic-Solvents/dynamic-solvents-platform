# Source fact and report-revision drafts

Status: New desktop and mobile references are unapproved design drafts. These screens do not authorize product implementation; each image remains open for the user's batch review. Synthetic record values only.

## References

- Verify a movement fact: [desktop v2](workspace-source-verify-fact-desktop-draft-v2.png), [mobile v1](workspace-source-verify-fact-mobile-draft-v1.png).
- Saved carrier-release fact: [desktop v2](workspace-source-fact-saved-desktop-draft-v2.png), [mobile v2](workspace-source-fact-saved-mobile-draft-v2.png).
- Director Manager revocation review: [desktop v1](workspace-source-revoke-fact-desktop-draft-v1.png), [mobile v1](workspace-source-revoke-fact-mobile-draft-v1.png).
- Revocation audit outcome: [desktop v1](workspace-source-revoke-fact-saved-desktop-draft-v1.png), [mobile v1](workspace-source-revoke-fact-saved-mobile-draft-v1.png).
- Revised current report and superseded prior row: [desktop v1](workspace-source-revised-report-desktop-draft-v1.png), [mobile v2](workspace-source-revised-report-mobile-draft-v2.png).

## Record and permission boundaries

The fact-verification form is for an Operations Controller, Administrator, Director Manager, or portal administrator, and starts with its explicit comparison acknowledgement unchecked. It shows a clean report, a currently matched row, a planned movement, exact evidence and its document locator. Saving records only the selected fact, not the raw AT TERMINAL marker. The fact record also updates its linked readiness evidence; readiness still depends on all applicable required facts and is separate from dispatch or completion.

Only an Administrator, Director Manager, or portal administrator can revoke a verified fact. The Director Manager example shows the permitted manager navigation, excludes Careers and Staff Access, leaves the source-row match unchanged, requires a reason of at least 10 characters, and starts with the acknowledgement unchecked. The saved outcome preserves the reason and actor in the audit record and states that the revoked fact is removed from readiness evidence without guessing the movement's resulting readiness status.

The report-revision view shows a newer matched row superseding its predecessor. The old fact stays in history but no longer supports current readiness; it is not mislabeled as revoked. Both old and current raw source markers stay explicitly unverified, and the current row still requires a separate evidence-backed fact review.

## Mobbin interaction research

The following web flows were opened and inspected through their screen previews:

- [Base44 — Adding a fact to memory](https://mobbin.com/flows/8977db99-bd78-4354-ab7b-ce735f506a47): a focused entry form is followed by a visible saved fact and update feedback. Applied as an exact fact/evidence record and a distinct saved outcome.
- [Airtable — Editing a field](https://mobbin.com/flows/c3a8dc38-f0db-452f-85d5-c578e1bf13d2): the value is edited in its record context and a completion signal confirms the update. Applied as a source row and movement context that remain visible across review and save.
- [Linear — Adding a status](https://mobbin.com/flows/4677eaad-e0aa-4508-8923-bee5b412622d): state selection is explicit and the chosen value becomes visible after the interaction. Applied as an explicit fact type, a review acknowledgement, and a distinct result.
- [Zendesk — Adding an internal note](https://mobbin.com/flows/c7019717-8944-4045-9fe5-6c861a2d6f3b): the note's internal visibility is clearly labeled while the ticket context remains on screen. Applied only as a context-retention pattern; Dynamic Solvents evidence and source records remain distinct.
- [Notion — Removing a member](https://mobbin.com/flows/8449d0f1-05f5-4656-b45a-e5507e29d9c4): a reason is requested before the removal proceeds and the updated member list confirms the result. Applied to a required revocation reason and a separate audit outcome.
- [GitHub — Pull request detail](https://mobbin.com/flows/8498f34f-54fc-416a-8b10-5a4d6ffdb453): the file comparison distinguishes the earlier and changed values and keeps review context beside the diff. Applied to the prior/current source-row comparison.

Mobbin informs interaction only. Dynamic Solvents terminology, roles, source provenance, evidence constraints, and visual identity take precedence.

## Review focus

Check that (1) the verification checkbox is empty before the operator acts, (2) only supported facts can be selected and their effect on readiness evidence is described accurately, (3) only manager roles see revocation, (4) the reason and its audit trail are retained, (5) fact revocation does not change the row match, and (6) the superseded row remains distinguishable from the current matched row and unverified raw markers.

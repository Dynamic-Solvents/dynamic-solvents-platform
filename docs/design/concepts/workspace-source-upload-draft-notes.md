# Source upload and extraction drafts

Status: All new images are design drafts for the user's later batch review. The approved Sources overview remains unchanged. Synthetic file names and report rows only.

## References

- Operations Controller row actions: [desktop](workspace-source-controller-actions-desktop-draft-v1.png), [mobile](workspace-source-controller-actions-mobile-draft-v1.png).
- Upload PDF form: [desktop](workspace-source-upload-desktop-draft-v1.png), [mobile](workspace-source-upload-mobile-draft-v1.png).
- Queued, awaiting security scan: [desktop](workspace-source-queued-desktop-draft-v1.png), [mobile](workspace-source-queued-mobile-draft-v1.png).
- Clean scan and extraction completed: [desktop](workspace-source-scan-results-desktop-draft-v1.png), [mobile](workspace-source-scan-results-mobile-draft-v1.png).

## Behavior and permissions

The controller source view shows standard staff navigation only. The Operations Controller can view and record supported movement facts, but cannot revoke one; manager-only destinations and controls are omitted. The source row, job context, raw AT TERMINAL marker, verified fact, and available action menu stay separate.

The upload route accepts a PDF under 10 MB and a source name of 2–120 characters. After submission, the report begins in quarantine while waiting for an asynchronous security scan and parser run. There is no reliable percentage or ETA, so the queued state shows an indeterminate sequence rather than invented progress. It is unavailable for row matching or fact verification until scan and extraction finish.

The completed sample shows a clean file scan and a parser result of 38 / 38 expected rows. Scan cleanliness says nothing about source facts: extracted rows remain unverified until staff separately reviews and matches them. The scanned PDF becomes available only after the clean-scan state.

## Mobbin interaction research

- [Dropbox — Adding a file](https://mobbin.com/flows/9874f832-eee0-4de0-869a-0c423f27b9cb): the flow keeps upload feedback distinct from later file actions and shows a clear completion notification. Applied as an upload-accepted state that still says “Awaiting scan”, with subsequent extraction shown separately.
- [HubSpot — Importing a file](https://mobbin.com/flows/76a881cf-e903-4eaf-bb60-f7a779cd06c2), [Attio — Importing a CSV](https://mobbin.com/flows/2c5ec636-6d46-416e-b798-ae09d51881c3), and [AirOps — Importing a file](https://mobbin.com/flows/ac5f9ffc-1236-4aea-8ae9-0341fbaab55f): the project’s locked Sources overview applied their focused intake-to-review progression. The new upload screens preserve the separation between intake, scan, extraction, and human review.
- [GitHub — Editing member privileges](https://mobbin.com/flows/f4602ae6-b399-4f24-b784-ca700ae6eda8): the visible control sits inside the relevant access context. Applied as role-specific source actions and navigation, without copying GitHub visuals.

Mobbin informs interaction only. Dynamic Solvents' vocabulary, role access, file limits, and verification rules take precedence.

## Review focus

Check that the chosen file and source name are clear before submission; upload success is not scan success; the queued state exposes no unsupported retry or percentage; scan results remain distinct from source-row and movement-fact verification; and the Operations Controller menu excludes manager-only actions.

# Source upload and parsing recovery drafts

Status: These desktop/mobile references remain unapproved drafts for the user's later batch review. Synthetic reports only.

## References

- Upload network outcome with preserved values and retry: [desktop](workspace-source-upload-retry-desktop-draft-v1.png), [mobile](workspace-source-upload-retry-mobile-draft-v1.png).
- Security scan rejected: [desktop](workspace-source-scan-rejected-desktop-draft-v1.png), [mobile](workspace-source-scan-rejected-mobile-draft-v1.png).
- Clean PDF with an unsupported layout: [desktop](workspace-source-invalid-format-desktop-draft-v1.png), [mobile](workspace-source-invalid-format-mobile-draft-v1.png).
- Clean PDF with incomplete extraction: [desktop](workspace-source-incomplete-extraction-desktop-draft-v1.png), [mobile](workspace-source-incomplete-extraction-mobile-draft-v1.png).

## State and recovery boundaries

The network-error form preserves the source name and selected PDF, and does not claim whether the server accepted the upload. It offers a safe retry of the same file plus a route to check the report list; duplicate file content resolves to the existing report instead of creating another import.

A rejected scan never exposes the source PDF or extracted rows and cannot proceed to row matching or fact verification. The user can upload a corrected PDF. The design does not reveal a scanner signature or imply misconduct.

A clean scan paired with an invalid parser result is distinct from a rejected scan. For an unsupported report layout, there are no extracted rows and normal row matching is unavailable. Since the file is clean, staff can still open the PDF and manually record a supported fact only after checking an exact quote against an active matching movement. In an incomplete extraction, 36 of 38 rows were extracted; row matching stays blocked until the report is complete. Manual fact entry still requires exact PDF evidence and an active matching movement; it does not add or repair parsed rows.

## Mobbin interaction research

- [Dropbox — Adding a file](https://mobbin.com/flows/9874f832-eee0-4de0-869a-0c423f27b9cb): upload acceptance is a separate state from the resulting file details. Applied as an explicit queued/awaiting-scan confirmation.
- [HubSpot — Importing a file](https://mobbin.com/flows/76a881cf-e903-4eaf-bb60-f7a779cd06c2), [Attio — Importing a CSV](https://mobbin.com/flows/2c5ec636-6d46-416e-b798-ae09d51881c3), and [AirOps — Importing a file](https://mobbin.com/flows/ac5f9ffc-1236-4aea-8ae9-0341fbaab55f): the Sources overview's accepted import-to-review progression remains the model for the new recovery states.

Mobbin informs interaction only. The project's file validation, parser status, role access and evidence rules define actual behavior.

## Review focus

Check that an ambiguous network result is not presented as a definite failure, the same file is safely retryable, scan rejection reveals no document content, a clean scan is never confused with parse completeness or fact verification, and manual evidence cannot be mistaken for row repair.

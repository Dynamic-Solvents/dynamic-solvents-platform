# Private operations documents — draft

Status: Draft for batch review. These references are not locked and do not implement the UI.

## References

- [Upload and mixed status list, desktop](workspace-private-documents-desktop-draft-v1.png) and [mobile](workspace-private-documents-mobile-draft-v1.png).
- [Queued after upload, desktop](workspace-private-documents-queued-desktop-draft-v1.png) and [mobile](workspace-private-documents-queued-mobile-draft-v1.png).
- [Rejected scan, desktop](workspace-private-documents-rejected-desktop-draft-v1.png) and [mobile](workspace-private-documents-rejected-mobile-draft-v1.png).
- [Verification saved, desktop](workspace-private-documents-verified-desktop-draft-v1.png) and [mobile](workspace-private-documents-verified-mobile-draft-v1.png).
- [Network retry with file retained, desktop](workspace-private-documents-retry-desktop-draft-v1.png) and [mobile](workspace-private-documents-retry-mobile-draft-v1.png).

## Product rules

- Upload only PDF, JPEG or PNG up to 5 MB and link it to a selected job. New files are quarantined until a trusted scanner records `clean` or `rejected`.
- A clean scan allows internal viewing and makes a source eligible for staff verification. It is not evidence that the file's content is factually correct.
- A rejected file is not viewable or verifiable; the supported recovery is a new permitted upload. Do not suggest rescan or download of that record.
- `needs_review` and `verified` are staff-review states. Verification is explicit and applies only to staff use; it does not itself publish or share a file with a client.
- On upload network failure, retain job and selected file, explain that no upload is confirmed, and let the user resubmit the same form. Keep other documents unchanged.

## Mobbin comparison

- [Twenty — file tab and attached record](https://mobbin.com/flows/02fe6350-15df-449d-8533-596ff9e19f4a): use a clear record context and a distinct empty-files affordance.
- [Aboard — add a document](https://mobbin.com/flows/2a8aa10c-b286-40cc-91cd-e6f8ee22c1b5): use a bounded upload interaction and visible saved confirmation.
- [Pipedrive — uploaded file on a record](https://mobbin.com/flows/50b4956c-d3ce-4614-a150-553ac6e41764): keep the file attached to its record and show it in the activity/file history.

Do not copy billing, marketing, or unrelated personnel-document behavior from these references. Dynamic Solvents privacy and scan rules take precedence.

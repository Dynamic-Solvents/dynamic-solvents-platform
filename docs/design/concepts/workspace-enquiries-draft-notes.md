# Enquiries — draft additions

Status: Draft references for later batch review. Existing approved queue, assignment, and staff-detail images remain unchanged.

## New references

- Staff status update saved, showing an Awaiting customer example and a visibly private note: [desktop](workspace-enquiry-status-saved-desktop-draft-v1.png), [mobile](workspace-enquiry-status-saved-mobile-draft-v1.png).
- Manager closed an enquiry with the Resolved outcome and can reopen it: [desktop](workspace-enquiry-closed-desktop-draft-v1.png), [mobile](workspace-enquiry-closed-mobile-draft-v1.png). The same outcome layout covers the existing Declined and Spam outcomes.
- Convert enquiry to draft job: [form desktop](workspace-enquiry-convert-form-desktop-draft-v1.png), [form mobile](workspace-enquiry-convert-form-mobile-draft-v1.png); [review desktop](workspace-enquiry-convert-review-desktop-draft-v1.png), [review mobile](workspace-enquiry-convert-review-mobile-draft-v1.png); [created desktop](workspace-enquiry-converted-desktop-draft-v1.png), [created mobile](workspace-enquiry-converted-mobile-draft-v1.png).
- Configure triage ownership, temporary duty cover, holiday-calendar coverage, and first-response reminders: [desktop](workspace-enquiry-triage-settings-desktop-draft-v1.png), [mobile](workspace-enquiry-triage-settings-mobile-draft-v1.png); saved state: [desktop](workspace-enquiry-triage-saved-desktop-draft-v1.png), [mobile](workspace-enquiry-triage-saved-mobile-draft-v1.png).

## Mobbin comparison

- [Klaviyo — helpdesk conversation](https://mobbin.com/screens/8f7ead49-4c06-4459-b340-dbfd6a8f7834): keep the selected enquiry, owner, chronological activity, and private staff note as distinct pieces of context. Adapt the explicit internal-note boundary; do not copy customer-support messaging features.
- [Zoho CRM — connected records](https://mobbin.com/flows/301a78fd-d586-457c-875d-b26146922ee6): retain a clear source record context and show the newly created linked record after conversion. Dynamic Solvents uses its draft-job data contract, not CRM deal fields.
- [Calendly — availability settings](https://mobbin.com/screens/3f9991d6-756e-4c76-89cf-deb95c8079b8): group time-bound settings separately from recurring availability. Here, the relevant controls are optional enquiry cover dates and a reviewed public-holiday calendar; do not copy weekly working hours.

## Verified interaction and data rules

- Managers are Administrators, Portal Administrators, and Director / manager accounts. Staff without those roles see only their assigned enquiries. Manager triage permissions can also be granted by the configured triage owner.
- Current internal commands support assignment, private notes, in-progress, awaiting-customer, closed (Resolved, Declined, or Spam), reopen, and conversion. Awaiting customer and close require notes; assignment, progress, awaiting customer, and reopen require a future follow-up. Reopen requires an owner and follow-up.
- Enquiry command updates are version-checked. The API returns a conflict message when a record changes or an action is no longer allowed. The design should refresh and show current data before another save; do not silently replay a stale command.
- Enquiry closure and status notes update staff records. They do not send a message to the requester. Private notes remain visually distinguished from the original requester message, including on mobile.
- Conversion creates a linked DRAFT job, not an accepted or dispatched job. The current job payload includes client name, optional customer reference, service, direction, cargo summary, primary and backup owners, pickup name/address, delivery name/address, and a required conversion note. Staff must confirm requester-supplied values before creating the draft.
- Triage configuration has a primary and backup owner, optional time-bounded cover, an explicitly reviewed South African public-holiday calendar, and an optional first-response reminder setting. Reminders apply to new unassigned enquiries after two working hours and only run when the notification worker is active. Keep the setting off until both are verified.

## Still to draft

- Empty, loading, and failure states for the admin queue and staff assigned-only queue.
- Assignment network retry and version-conflict recovery; preserve form values and require a fresh review after a conflict.
- Triage settings load/validation/network failure and changed-record recovery.
- The UI's current network rejection path can remain stuck on “Saving…”. Design the future settled failure state with preserved input and retry; implementation remains deferred.

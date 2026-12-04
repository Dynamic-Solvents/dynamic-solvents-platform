# Client publication and sharing — draft

Status: Draft for the user's later batch review. These references do not authorize UI implementation or publication.

## Draft references

- Link a submitted request to an accepted job: [desktop form](workspace-client-request-link-form-desktop-draft-v1.png), [mobile form](workspace-client-request-link-form-mobile-draft-v1.png), [desktop review](workspace-client-request-link-review-desktop-draft-v1.png), [mobile review](workspace-client-request-link-review-mobile-draft-v1.png), [desktop linked outcome](workspace-client-request-linked-desktop-draft-v1.png), [mobile linked outcome](workspace-client-request-linked-mobile-draft-v1.png).
- Publish a milestone without an ETA: [desktop](workspace-client-milestone-desktop-draft-v1.png), [mobile](workspace-client-milestone-mobile-draft-v1.png).
- Publish a milestone with a staff-confirmed ETA: [desktop](workspace-client-milestone-confirmed-eta-desktop-draft-v1.png), [mobile](workspace-client-milestone-confirmed-eta-mobile-draft-v1.png).
- Review and publish a milestone: [desktop](workspace-client-milestone-review-desktop-draft-v1.png), [mobile](workspace-client-milestone-review-mobile-draft-v1.png); saved outcome: [desktop](workspace-client-update-published-desktop-draft-v1.png), [mobile](workspace-client-update-published-mobile-draft-v1.png).
- Client-visible document access: [desktop list](workspace-client-shared-documents-desktop-draft-v1.png), [mobile list](workspace-client-shared-documents-mobile-draft-v1.png).
- Share one verified document: [desktop form](workspace-client-share-document-desktop-draft-v1.png), [mobile form](workspace-client-share-document-mobile-draft-v1.png); [desktop review](workspace-client-share-review-desktop-draft-v1.png), [mobile review](workspace-client-share-review-mobile-draft-v1.png); [desktop saved](workspace-client-share-saved-desktop-draft-v1.png), [mobile saved](workspace-client-share-saved-mobile-draft-v1.png).
- Revoke a document share: [desktop review](workspace-client-share-revoke-review-desktop-draft-v1.png), [mobile review](workspace-client-share-revoke-review-mobile-draft-v1.png); [desktop saved](workspace-client-share-revoked-desktop-draft-v1.png), [mobile saved](workspace-client-share-revoked-mobile-draft-v1.png).

## Mobbin comparison

- [Jobber — creating a request](https://mobbin.com/flows/13bc2f40-c708-4405-89a3-3a6e72376e07): inspected the request entry, submitted state, and return to the request list. Retain the clear form-to-confirmation progression. Dynamic Solvents' client request is currently a free-text details field; do not copy Jobber's addresses, availability dates, photos, or service selections.
- [incident.io — publishing an update](https://mobbin.com/flows/6ad75ddb-18b4-41de-9e2d-6a749f6c82c3): use the draft/review/publish sequence and preview the exact customer-visible message before publishing.
- [WRITER — sharing a document](https://mobbin.com/flows/5c93a298-2173-4d9e-a351-ea2cab081b69): use an explicit audience choice and a saved confirmation. Dynamic Solvents has only the linked client-organisation audience for this action.
- [Cake Equity — sharing a document](https://mobbin.com/flows/6ddf894c-1cc6-4c29-be8d-45eedb29d9ea): keep the selected file and current access context together, with a visible access list.
- [Square — turning on attachment visibility](https://mobbin.com/flows/23b89728-b8f0-4586-960d-cc937b06f604): make the visibility change legible and confirm the saved result. Adapt the explicit confirmation to per-file, per-job client sharing.

## Product rules and implementation dependencies

- Request linking uses a submitted client request, its organisation, and an accepted job from the same operator organisation. Show all three during review. Linking does not send a client invitation. The success action may open the linked job; the request becomes accepted/linked through the existing command path.
- A client milestone is a staff-written label. A confirmed ETA is optional and must be explicitly set by staff; show no ETA when none is provided. Do not infer progress, event date, milestone type, risk, or deadline. Before publishing, preview exactly the client-visible label and optional ETA.
- Sharing requires a verified document whose security scan is clean and a job already linked to the selected client organisation. Review shows exactly one client-facing file name and the organisation audience. It must not add team members, role scopes, or email/notification claims. Revoking removes the client-portal share; the verified source remains in Private documents.
- Client views contain only accepted linked jobs, published milestones, staff-confirmed ETAs, and explicitly shared documents. Do not expose internal notes, charges, driver details, or exact location.
- The current operations client GET returns active organisations and recent requests; it does not return active document shares or verified-document choices. A scoped read for available clean verified documents and active shares is needed for the designed list, picker, and revoke flow. Never ask a user to type an opaque document/share ID.
- The existing client page/API reads published updates and active document shares, but the staff UI still needs a loading, empty, failure, retry, and version-conflict treatment before these views are ready to implement.

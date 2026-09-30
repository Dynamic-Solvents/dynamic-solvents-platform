# Navis access and integration feasibility

Research date: 22 September 2026. Scope: Dynamic Solvents using Transnet Port Terminals (TPT) Navis data. Public-source research and local code inspection only; no application submitted or external resources modified.

## Decision

Technically feasible, with access and commercial qualification still unconfirmed. Dynamic Solvents' trucking/logistics activities fit a published TPT Navis access category. No minimum fleet size, turnover or container volume was found in the public access form. This does not establish entitlement to an API or EDI feed.

The latest project planning conversation (thread `01a0c787-8cb6-74e0-a078-8af920543fbf`, 22 September 2026) supplies the operating profile below. This supersedes the earlier assessment that business scale and portal access were entirely unknown. TPT must still confirm API/EDI entitlement and commercial terms.

### Confirmed operating profile from the user's prior answers

- Five drivers, typically one on leave: approximately four available in normal planning, not a fixed capacity limit.
- Five other team members: Francis, Chijioke, Chijioke's wife, Susan and the user. Three administrators, with both directors also having administrative powers.
- Approximately 10 jobs in quiet weeks and 50–70 jobs per week at peak; overflow goes to subcontractors.
- A working Navis portal login already exists. Report exports were believed to be PDFs, and an actual Navis PDF was subsequently supplied.
- Existing vehicle tracking uses GPS-Server Mobile under Ezitrack Server 4.34. API permissions remain unverified.
- Prior analysis in that conversation extracted 87 container rows from `mt itt.pdf`, matching its report total, without OCR. It identified gate/terminal-related information, holds and uncertain dates. This is a prior documented extraction result, not a new extraction performed for this assessment.
- A supplied client instruction (`CPT8006642.pdf`) demonstrates a multi-stop reefer movement and that jobs can precede container-number assignment.

The weekly figures describe work volume; do not label them TEU or confirmed container counts. A four-week illustration is 40 jobs at the quiet-week rate or 200–280 at the peak-week rate, not a measured monthly average. Likewise, neither the newer 87-row report nor the older 22-container sample proves weekly/monthly throughput. Exact terminal scope, customer/transporter account details and peak concurrently tracked containers remain unverified.

## Verified requirements and limitations

| Access route | Public evidence | Qualification assessment |
| --- | --- | --- |
| Navis user access | TPT's form includes **Trucking Company / Appointments**. It requests company and user details, designation, contacts, terminals/access requested, user and supervisor signatures, and security/personal-information consent. | Business-category fit is plausible. No scale minimum appears. TPT must approve access. |
| Community Access Portal | Guide describes TPT-call-centre-issued credentials, facility/yard selection, pre-advised units, truck gate transactions and vessel visits. | Useful operational visibility; a portal login does not establish API or unattended-access permission. |
| Direct API | Kaleris documents N4 APIs through EVP; Port Houston publishes an actual SOAP appointment interface using terminal-issued EVP and N4 credentials. | Technical capability proven elsewhere; no public TPT API contract, endpoint, onboarding specification, pricing or service commitment was verified. |
| EDI | TPT describes outbound gate-out confirmations to clients and third parties. Its historical agreement specifies a written agreement, agreed formats, transmission arrangements, logging/storage and security controls. | Credible alternative. Obtain current agreement, Technical Annex, outbound catalogue and customer eligibility. Not every EDI message is available to every participant. |
| Report import / scheduled export | The user has working Navis access and supplied a PDF; the prior planning conversation records successful text extraction of all 87 rows. | Manual PDF intake is a concrete pilot candidate. Scheduled delivery, unattended access, future format stability and full coverage remain unconfirmed. |

No general credit-account prerequisite for read-only Navis/API access was verified. No requirement to join a Kaleris partner programme was verified. Neither absence establishes an exemption: ask TPT which account relationship and cargo-owner/shipping-line authority apply.

## How to integrate with this system

Recommended first delivery: one-terminal, read-only pilot for authorised containers, using the supported API, outbound EDI or structured report that TPT actually offers.

1. Agree the interface and sample payloads. Start with discharge, availability/holds, gate movements and last-free dates only where supplied and defined by TPT. Treat appointment creation as a later, separately authorised workflow.
2. Build a server-side adapter with credentials stored as secrets. Preserve original payloads and source timestamps, validate schema and identifiers, and record each import's outcome. Transport, authentication and deployment choices depend on TPT's actual specification.
3. Map records into the existing `ExternalEvent` model and SQL `external_events` table. Use `sourceSystem: transnet` and the real channel. Match by container plus terminal and booking/bill/voyage context; ambiguous matches require review.
4. Reconcile duplicates, corrections, cancellations and late events before updating a shipment projection. Record sync state and runs; show feed age, failures and unresolved conflicts in the portal.
5. Add shipment queries and a read-only timeline to the operational UI. Compare the pilot against the existing manual process before enabling automated operational decisions or alerts.

Existing foundations:

- `lib/operations/types.ts`: source channels, terminal events, provenance and correction metadata.
- `lib/operations/external-events.ts`: container validation, source authority and reconciliation helpers.
- `lib/operations/outbox.ts`: retry/escalation and feed-health domain helpers.
- `supabase/migrations/202609110001_external_event_automation_foundation.sql`: external-event persistence, deduplication indexes and adapter sync state/run tables.

This is not a completed connector. `app/operations/OperationsPortal.tsx` currently renders an authenticated empty workspace; the Worker has no scheduled ingestion handler. Persistent orchestration, adapter transport, shipment matching/projection, UI and operational monitoring still need implementation and integration tests. Local files do not prove migration deployment or live service readiness.

Before automatic readiness/dispatch, address the existing code gaps: vessel-only event comparison lacks distinct vessel identity, and the SQL readiness command does not enforce the domain's full import/export prerequisites. Validate multi-record payload deduplication and correction/cancellation behaviour against actual samples. Terminal availability must not substitute for customs clearance or carrier release.

## Scale and commercial decision

There is no public evidence that this five-driver business handling approximately 10 to 70 jobs weekly is too small to apply. Its existing portal login establishes that user access is already available, but does not extend that permission to an API or unattended collection. A focused report-import pilot is proportionate to this operating scale; direct API/EDI affordability and approval remain unconfirmed. Compare measured manual time saved with onboarding, feed, hosting, maintenance and support costs; do not invent vendor prices. Assess avoided delay/storage costs separately using actual records.

Start with existing authorised reports if a direct feed has substantial fixed costs. Keep the same event model so a later approved API/EDI transport can replace report intake without redesigning shipment workflows. Set polling frequency only after TPT confirms limits and required freshness.

## Information required for a definitive qualification decision

Already supplied by Dynamic Solvents: staffing, approximate weekly work range, subcontracting, working Navis access and a representative PDF. Do not ask for these again. Remaining application details can be completed from business records when needed: exact terminal scope, account/transporter identifier, authority for relevant cargo and measured container counts if TPT requests them. These do not block a process enquiry or a report-import pilot design.

From TPT:

1. Can a trucking company obtain outbound read-only API or EDI access for its authorised containers, and through which division/contact?
2. What customer/transporter registration, contracts and cargo-owner/line authorisations are mandatory?
3. Are there minimum volumes, setup/subscription/per-message fees or approval lead times?
4. What current schemas, supported outbound events, samples and test environment are available?
5. What credentials, network controls, rate limits, automation permissions, retention and redistribution rules apply?
6. If direct integration is unavailable, can TPT supply scheduled CSV/XLS/XML reports or approved exports?

The existing `docs/transnet/transnet-engagement-pack.md` already contains the broader request matrix; complete its business and volume fields and add the explicit minimum-volume/fee questions above. The TPT library publishes `tptcallcentre@transnet.net`. No enquiry was sent.

## Primary sources and evidence limits

- [TPT Navis External User Access Form, September 2021](https://www.transnet.net/getFile.ashx?id=5830): published trucking category, fields and access conditions; not an API contract.
- [TPT CAP guide, May 2019](https://www.transnet.net/getFile.ashx?id=5826): credentials and interactive portal functions.
- [TPT document library](https://www.transnet.net/SubsiteRender.aspx?id=24811824): still lists these older documents and the customer contact. Reconfirm operational requirements despite continued publication.
- [Kaleris N4/EVP announcement](https://kaleris.com/news/northport-partners-with-kaleris-to-enhance-terminal-operating-system/): vendor evidence that APIs exist.
- [Port Houston appointment API, July 2025](https://porthouston.com/wp-content/uploads/2025/07/AppoinmentPayloads.pdf): concrete terminal-issued API credentials and SOAP integration, page 1. This is not Transnet's endpoint or permission model.
- [TPT EDI overview](https://www.transnetportterminals.net/About/Pages/EDI.aspx?SortDir=Desc&SortField=Modified&View=%7Bef243caa-9c88-4c02-abbc-82618e33e846%7D): outbound gate-out confirmations to clients/third parties. Evidence was available through search-index content; direct retrieval timed out.
- [TPT 2022–2023 SOP and EDI agreement](https://www.transnet.net/getFile.ashx?id=6851): Appendix G, pages 51–53; historical requirements, not a current contract.

Do not implement against third-party example Navis specifications using `navis.example.com`; they are not verified TPT interfaces.

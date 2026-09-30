# Transnet Operational Data Access and Integration Request Pack

**Prepared for:** Transnet Port Terminals and, where applicable, Transnet National Ports Authority and Transnet Freight Rail  
**Applicant:** Dynamic Solvents  
**Status:** Complete all fields marked `[COMPLETE]` before sending  
**Date:** `[COMPLETE: DD Month YYYY]`

## How to use this pack

1. Dynamic Solvents completes the business questionnaire and names an authorised business owner and technical contact.
2. Send the letter and attach the completed data matrix and outbound-event checklist.
3. Ask Transnet to identify the correct operating division and integration owner if the first recipient is not responsible for all requested data.
4. Record the submission date and use the follow-up timetable in this pack.
5. Do not start an unattended portal integration until Transnet has provided written permission, applicable terms, representative samples and access requirements.

This request does not assume that Transnet offers a public API. It asks Transnet to confirm which supported channel can provide each required fact and whether the channel is suitable for automated, authorised business use.

## Ready to send request letter

**Subject:** Request for supported operational data access and integration options for Dynamic Solvents

Dear Transnet Port Terminals Customer Interaction Centre and Integration Team,

Dynamic Solvents is developing an internal shipment-control system to reduce manual data capture and operational error. We request guidance on the supported way to receive the terminal, vessel, truck and container information listed in the attached matrix.

We are not assuming the availability of a public API. Please confirm the most appropriate supported channel for our use case, including any outbound EDI service, secure machine feed, scheduled report or export, authorised notification subscription, or customer portal capability. Where the requested information belongs to another Transnet operating division, please identify the correct owner or forward this request to the appropriate team.

Our preferred outcome is an authorised, structured outbound feed that preserves provider identifiers, event timestamps, amendments and cancellations. If a structured feed is not available, we would like to discuss scheduled CSV, XLS or XML delivery through an approved SFTP location or dedicated mailbox. If only portal access is available, please confirm the supported export facilities and whether unattended read-only retrieval using a dedicated least-privilege account is permitted under Transnet's terms. Dynamic Solvents will not bypass multifactor authentication, CAPTCHA or other access controls.

Please provide or identify the current versions of the following:

- EDI Agreement, Technical Annex, interface catalogue and message implementation guides;
- supported inbound and outbound EDI messages, with the direction and business purpose of each message clearly identified;
- API or secure machine-feed options, if any;
- eligibility and onboarding requirements for Navis, the Community Access Portal, GCOS, IPMS and DTMS;
- scheduled CSV, XLS, XML or PDF reports and supported email or notification subscriptions;
- SFTP, secure mailbox or other approved delivery mechanisms;
- sample files or payloads, data dictionary, code lists and schema versions;
- sandbox, testing, certification and production-onboarding process;
- authentication, certificate, service-account and IP allow-listing requirements;
- rate limits, normal update frequency, availability commitments and planned-downtime notices;
- correction, cancellation, replay, acknowledgement and duplicate-message behaviour;
- pricing, lead times, support arrangements and escalation contacts; and
- rules governing automated or unattended access.

It is important that the response distinguishes information Transnet can send to us from instructions or messages that Transnet only receives from customers or shipping lines. For each requested outbound event in the attachment, please mark whether it is available, the supplying system, the delivery channel, the expected latency and the authoritative timestamp.

Dynamic Solvents intends to retain an immutable audit record of received data, apply role-based access, encrypt data in transit and at rest, and operate in accordance with applicable POPIA obligations and agreed Transnet terms. We will finalise the detailed retention period and security exchange with Transnet during onboarding.

Our completed business profile and requested data matrix are attached below. We would appreciate an acknowledgement of this request and the name of the responsible business and technical contacts.

Yours faithfully,

`[COMPLETE: authorised signatory name]`  
`[COMPLETE: title]`  
Dynamic Solvents  
`[COMPLETE: email]`  
`[COMPLETE: telephone]`  
`[COMPLETE: Transnet customer/account number, if applicable]`

## Business questionnaire to complete before sending

### Organisation and authority

- Registered entity name: `[COMPLETE]`
- Trading name: `Dynamic Solvents`
- Registration number: `[COMPLETE]`
- Transnet customer/account number or customer relationship: `[COMPLETE or state Not yet allocated]`
- Contract, permit or facility references relevant to this request: `[COMPLETE or state None]`
- Authorised business owner, title, email and telephone: `[COMPLETE]`
- Technical contact, title, email and telephone: `[COMPLETE]`
- Information-security or POPIA contact, title, email and telephone: `[COMPLETE]`
- Shipping line, clearing agent or logistics partners authorised to participate: `[COMPLETE or state None]`

### Operational scope

- Ports in scope: `[COMPLETE: select Cape Town, Durban, Ngqura, Port Elizabeth, East London, Richards Bay, Saldanha and/or other]`
- Terminals and facilities in scope: `[COMPLETE]`
- Transnet operating divisions believed to be in scope: `[COMPLETE: TPT, TNPA, TFR]`
- Movement direction: `[COMPLETE: imports, exports, transhipments]`
- Cargo types: `[COMPLETE: containers, tank containers, bulk, break-bulk, automotive and/or other]`
- Container types and sizes: `[COMPLETE]`
- Dangerous-goods classes, if applicable: `[COMPLETE or state Not applicable]`
- Typical shipping lines and services: `[COMPLETE]`
- Current manual sources used to obtain Transnet information: `[COMPLETE]`

### Volumes and service expectation

- Average active shipments at one time: `[COMPLETE]`
- Average containers or cargo units per month: `[COMPLETE]`
- Expected peak active shipments: `[COMPLETE]`
- Expected peak containers or cargo units per day: `[COMPLETE]`
- Preferred event delivery: `[COMPLETE: push as events occur, scheduled batch, or both]`
- Desired operational update frequency: `[COMPLETE]`
- Maximum acceptable event latency by criticality: `[COMPLETE]`
- Desired history at onboarding: `[COMPLETE: date range or number of months]`
- Expected number of authorised users: `[COMPLETE]`
- If polling is the only supported method, proposed polling window and frequency: `[COMPLETE after Transnet guidance]`

### Security privacy and retention

- Proposed hosting environment and region: `[COMPLETE]`
- Encryption in transit and at rest: `[COMPLETE]`
- Identity provider and access-control approach: `[COMPLETE]`
- Audit-log approach: `Append-only source and processing history; confirm implementation owner before production`
- Proposed raw-data retention period: `[COMPLETE subject to Transnet terms and legal review]`
- Proposed derived operational-data retention period: `[COMPLETE subject to legal review]`
- Personal information expected in the feed: `[COMPLETE after sample review]`
- Cross-border processing or storage: `[COMPLETE]`
- Security assurance documents available on request: `[COMPLETE]`
- Incident-reporting contact and procedure: `[COMPLETE]`

## Technical data matrix for Transnet completion

Transnet should complete the last five columns. `Required` means the internal workflow cannot safely infer the fact from another status. The requested latency is a Dynamic Solvents requirement to complete before submission, not a representation of an existing Transnet service level.

| Domain | Required data | Purpose | Priority | Requested latency | Available | Source system | Delivery channel and format | Authoritative timestamp and timezone | Notes limits and charges |
|---|---|---|---|---|---|---|---|---|---|
| Identity | Container or cargo-unit number | Primary unit matching and validation | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Identity | Booking or order reference | Strengthen matching and export control | Required when applicable | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Identity | Bill of lading reference | Strengthen import matching | Required when applicable | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Location | Port terminal facility and stack identifiers | Determine operational location and applicable rules | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Vessel | Vessel name IMO voyage and service | Match marine movement to cargo | Required when applicable | `[COMPLETE]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` |
| Vessel | ETA actual arrival berth and actual departure | Planning and delay alerts | Required when applicable | `[COMPLETE]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` |
| Import | Discharge planned and actual | Establish terminal custody and import sequence | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Import | Import completion date or time | Operational planning | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Import | Terminal available or unavailable status with reason | Collection readiness component | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Must not be treated as customs or carrier release |
| Controls | Terminal hold type reason applied time and release time | Prevent invalid dispatch and explain blockers | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Must identify Transnet-owned versus externally-originated hold where possible |
| Deadlines | Storage commencement last-free date/time and amendment | Avoid storage exposure and detect earlier deadlines | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Include governing tariff/rule reference and calendar basis |
| Deadlines | Storage or overstay status and charge basis | Financial control and escalation | Required if supplied | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Export | Stack opening and closing date/time and amendment | Export delivery planning | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Include reason and prior value when amended |
| Export | Export pre-advice accepted rejected or amended | Prevent failed terminal delivery | Required when applicable | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Truck | Appointment identifier slot status creation amendment and cancellation | Dispatch control | Required where appointments apply | `[COMPLETE]` | `[TPT]` | `[TPT or DTMS]` | `[TPT or DTMS]` | `[TPT or DTMS]` | `[TPT or DTMS]` |
| Gate | Truck or container gate-in planned and actual | Custody and sequence control | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Include lane/facility if supplied |
| Gate | Truck or container gate-out planned and actual | Collection or delivery confirmation | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Include equipment-interchange or autogate evidence reference if supplied |
| Load | Container loaded vessel/voyage or shut out | Export completion and exception handling | Required when applicable | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | Include reason and replacement voyage if available |
| Exceptions | Vessel rollover terminal closure wind weather congestion or incident notice | Operational alerts | Required if available | `[COMPLETE]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` | `[TPT or TNPA]` | Identify affected terminal/vessel/time window |
| Event control | Provider event/message ID event type and status | Idempotency and audit | Required for machine feed | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Event control | Actual estimated or planned qualifier | Prevent estimates replacing actual facts | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Event control | Amendment cancellation reversal and superseded-message reference | Preserve corrections without rewriting history | Required for machine feed | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |
| Event control | Publication time transmission time and source timezone | Freshness and service monitoring | Required | `[COMPLETE]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` | `[TPT]` |

## Outbound event checklist for Transnet completion

For each row, Transnet should tick `Sent by Transnet`, `Received by Transnet only` or `Not supported`. If sent, provide the source system, message/report name, format, trigger, normal latency, correction method and sample.

| Requested operational event | Sent by Transnet | Received by Transnet only | Not supported | Source message/report and trigger | Normal latency | Correction cancellation and replay method | Sample supplied |
|---|---:|---:|---:|---|---|---|---:|
| Container discharged | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Container available | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Container made unavailable | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Terminal hold applied | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Terminal hold released | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Stack opening published or amended | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Stack closing published or amended | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Truck appointment created | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Truck appointment amended | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Truck appointment cancelled | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Container or truck gate-in | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Container or truck gate-out | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Container loaded | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Container shut out | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Vessel ETA changed | `[ ]` | `[ ]` | `[ ]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[ ]` |
| Vessel arrived or berthed | `[ ]` | `[ ]` | `[ ]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[ ]` |
| Vessel departed | `[ ]` | `[ ]` | `[ ]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[ ]` |
| Vessel or cargo rolled | `[ ]` | `[ ]` | `[ ]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[ ]` |
| Last-free or storage deadline published or changed | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Storage commenced | `[ ]` | `[ ]` | `[ ]` | `[TPT]` | `[TPT]` | `[TPT]` | `[ ]` |
| Terminal exception disruption or incident | `[ ]` | `[ ]` | `[ ]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[TPT/TNPA]` | `[ ]` |

## Interface and onboarding questionnaire for Transnet

Please answer for every interface or report offered:

1. What is the service name, owning division and business owner?
2. Is the channel API, EDI, SFTP, email, portal export, notification or interactive portal only?
3. Is it outbound from Transnet, inbound to Transnet or bidirectional?
4. Which customer roles and contracts are eligible?
5. Which ports, terminals, cargo types and event types are covered?
6. Is the feed event-driven, full snapshot, delta report or customer-initiated query?
7. What are the schema, data dictionary, code list and version policy?
8. How are unique messages, duplicate deliveries, sequence, acknowledgements, corrections, cancellations and replay handled?
9. Which timestamp is operationally authoritative and what timezone is used?
10. What are the expected latency, operating hours, maintenance windows and service levels?
11. What authentication, certificate, VPN, IP allow-listing, service account and key-rotation controls apply?
12. Is a sandbox available, and what testing or certification is required?
13. Can representative masked samples be supplied before design approval?
14. What rate limits, file-size limits, retention limits and usage restrictions apply?
15. What pricing, onboarding lead time, support channel and escalation route apply?
16. Can Transnet send scheduled structured exports to an approved SFTP endpoint or dedicated mailbox?
17. If only a portal is available, what export facilities exist and is unattended read-only access expressly permitted?
18. How will Transnet notify Dynamic Solvents of outages, missing feeds, schema changes and service retirement?

## Response classification and decision record

Classify only after receiving Transnet's written response, samples and terms. Choose the highest supported class that covers the required shipment-level events.

| Class | Confirmed Transnet offering | Evidence required before classification | Dynamic Solvents next action |
|---|---|---|---|
| A | Supported API or outbound EDI | Current agreement/terms, technical specification, event catalogue, samples, sandbox or test process, security requirements | Design and certify an adapter against the confirmed interface |
| B | Scheduled structured report or feed | Written delivery commitment, sample CSV/XLS/XML, field dictionary, schedule, secure transport and correction behaviour | Build controlled SFTP or mailbox intake with schema and freshness monitoring |
| C | Supported portal export or notification only | Written description, sample export/notification, publication frequency, access terms and automation limitations | Ingest official exports and notifications; retain human review for missing critical facts |
| D | Interactive portal access only | Portal entitlement and written rules for unattended access, including MFA/CAPTCHA and rate limits | Use manual retrieval unless Transnet expressly authorises conservative read-only automation |
| E | No usable access | Written refusal, unavailable-field list or completed escalation record | Use approved carrier feeds, official public notices and prefilled staff verification; label all inferred facts accurately |

**Decision date:** `[COMPLETE]`  
**Classification:** `[COMPLETE: A, B, C, D or E]`  
**Transnet evidence references:** `[COMPLETE]`  
**Decision owner:** `[COMPLETE]`  
**Approved implementation route:** `[COMPLETE]`  
**Unresolved gaps and authoritative alternative sources:** `[COMPLETE]`

## Follow up and escalation timetable

Count business days from the date Transnet acknowledges or receives the request. Record every interaction and attachment in the project evidence register.

| Timing | Action | Required record |
|---|---|---|
| Day 0 | Send the completed letter, matrix and checklist; request acknowledgement and named owners | Sent email, attachments, recipients, submission time and any case/reference number |
| By business day 3 | Confirm receipt if no acknowledgement has arrived | Receipt confirmation or follow-up email |
| Business day 10 | Send a concise written follow-up requesting status, missing inputs and expected response date | Follow-up email and revised expected date |
| Business day 20 | Escalate through the Dynamic Solvents Transnet customer manager/account contact and the TPT National Customer Interaction Centre | Escalation email, call reference, named owner and commitments |
| Business day 30 | Prepare a management decision using the best supported class A-E and documented fallback sources | Signed decision record, risk acceptance and next-step owner |
| After any response | Check completeness against every matrix row and checklist event; request written clarification for blanks or ambiguous direction | Gap list and clarification response |

The official TPT document library currently publishes `tptcallcentre@transnet.net` and links to TPT contact numbers. Confirm the intended recipients and addresses immediately before sending; use an established account manager where available.

## Internal completion gate

Do not approve a Transnet-specific production adapter until all items below are satisfied:

- `[ ]` Business questionnaire is complete and approved by an authorised Dynamic Solvents owner.
- `[ ]` Transnet has confirmed the responsible operating division and contacts.
- `[ ]` The interface direction is explicit; outbound events are not confused with customer-to-Transnet messages.
- `[ ]` Current terms, technical specification, samples and code lists have been received.
- `[ ]` Required fields and known gaps have named authoritative sources.
- `[ ]` Security, POPIA, retention, credentials and incident contacts are approved.
- `[ ]` Service levels, latency, outages, schema-change and retirement processes are documented.
- `[ ]` Testing, certification, commercial terms and production support are agreed.
- `[ ]` Portal automation, if considered, has specific written authorisation and does not bypass access controls.

## Official Transnet source basis

These sources establish that the request is directed at documented Transnet customer channels. They do not prove that Dynamic Solvents is entitled to every requested field or that a complete outbound API exists. Entitlement, current specifications and delivery commitments must come from Transnet's written response.

1. [Transnet Port Terminals document library](https://www.transnet.net/SubsiteRender.aspx?id=24811824) - lists current TPT terms, Navis and Community Access Portal user guides and access forms, container appointment material, EDI documents and operational reports. Accessed 11 September 2026.
2. [Transnet Port Terminals Track and Trace and vessel updates](https://www.transnet.net/SubsiteRender.aspx?id=8185344) - identifies Navis and GCOS enquiry portals, DTMS truck bookings and published terminal vessel updates. Accessed 11 September 2026.
3. [Transnet National Ports Authority Integrated Port Management System](https://ipms.transnet.net/Account/Login) - describes IPMS as providing real-time operational information and structured capture, processing, notification and sharing among authorised port users. Accessed 11 September 2026.
4. [Transnet Driver Truck Management System](https://dtmsapp.transnet.net/Login) - provides an authenticated DTMS sign-in and a registration route for trucking companies. Accessed 11 September 2026.
5. [Transnet Port Terminals National Customer Interaction Centre and published services](https://www.transnet.net/getFile.ashx?id=3479) - lists vessel updates, stack dates, import completion dates, bulk container tracking, terminal updates, incidents, reports and truck appointments among Customer Interaction Centre services. Confirm current contact details and terms before relying on the publication.
6. [Transnet Port Terminals container operating procedures and EDI agreement published for 2022-2023](https://www.transnet.net/getFile.ashx?id=6851) - documents an EDI framework and operational container processes. It is historical evidence of structured exchange, not a current implementation contract; request the current EDI Agreement, Technical Annex and message guides.

## Important source boundaries

- Transnet terminal availability or removal of a terminal hold does not by itself prove shipping-line release.
- Transnet terminal information does not by itself prove SARS customs or other-government-agency clearance.
- Shipping-line detention and demurrage clocks require the carrier's authoritative rules and data; Transnet storage information should remain separately attributed.
- Public vessel updates and aggregate unit-volume reports may support situational awareness, but they are not substitutes for a contracted shipment-level event source.
- AIS data can support inferred vessel movement only and must not be presented as a confirmed Transnet terminal event.

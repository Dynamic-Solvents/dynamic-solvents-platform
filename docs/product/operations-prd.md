# Dynamic Solvents operations platform — PRD

Version: 1.0 | Date: 22 September 2026

Status: product direction agreed in discovery; requirements documented for implementation. This document does not assert that integrations, operational rules or production readiness have been verified. Proposed pilot targets and launch gates below remain explicit.

Implementation sequence: [delivery plan](operations-delivery-plan.md).

## 1. Product outcome

Give Dynamic Solvents one accountable record of each accepted transport instruction, its movements, assignments, requirements, documents and outcome. Reduce repeated spreadsheet/message updates and status chasing while preserving staff control of acceptance, dispatch and closure.

The first release covers containerised deliveries, bulk loads, reefers, bonded and non-bonded cargo, imports/exports and dangerous goods, reflecting the public website. Cargo requirements may overlap: an export can also be a reefer or bonded movement. Terminal integration applies where relevant; it must not be required for an ordinary non-container delivery.

The system prepares work automatically and directs attention to exceptions. It does not autonomously accept customer work, declare cargo legally released, assign a driver, dispatch a vehicle or close a movement.

### Confirmed operating context

- Five drivers; typically one is on leave. Actual availability must be recorded rather than hard-coded as four drivers.
- Five office users: the requester, Susan and Chijioke's wife are administrators; Francis and Chijioke are directors with full administrative powers.
- Reported volume ranges from approximately 10 to 50–70 jobs per week. The precise unit of this count is not established; it must not be equated with container rows or trips.
- Overflow is assigned to subcontractors. Dynamic Solvents retains an internal owner for that work.
- Current coordination uses spreadsheets and messages. Drivers mostly use Android smartphones.
- Existing tracking is GPS Server Mobile / GPS-Server.net through Ezitrack Server 4.34. Truck count, account entitlement and integration coverage are unverified.
- Staff have a Navis portal login. Exported reports are available, with PDF demonstrated by the supplied sample. Permission and technical suitability for unattended retrieval remain unverified.

### Confirmed first-release choices

- Clients view their own shipment progress, approved documents and supported arrival estimates, and submit requests for staff acceptance.
- Exact GPS remains internal. Client-facing progress does not expose the rest of the fleet or personal driver details.
- Subcontractors receive scoped job links, not a full company-management portal.
- Portal and email notifications first; automated WhatsApp is deferred.
- Reefer handling instructions, required temperatures, checks and reported exceptions are in scope. Continuous temperature telemetry is deferred.
- Administrators manage vacancies on the public careers page.
- Capture agreed charges and operational cost exposure; full accounting, payroll and workshop management are deferred.

## 2. Evidence and research limits

### Supplied Navis report: mt itt.pdf

The three-page report titled “Units assigned to trucking company” is a snapshot generated on 10 September 2026 at 19:22. Text extraction recovered 87 distinct container rows, matching the printed total: 11 Inbound, 75 Yard and one Departed. There are 71 `!BLOCK RELEASE` values and 16 `null` hold values; 11 rows have `--no time` in the last-free field and 16 last-free values have a trailing `!`.

It exposes container identifiers, vessel visit, vessel name, terminal, in/out dates, last-free date, equipment ISO code, freight kind, category, line operator, position slot, transition status and hold text. This proves text extraction feasibility for this sample only. It does not prove that all 87 rows are accepted Dynamic Solvents jobs, that `null` means released, or that the report is current.

### Supplied work order: CPT8006642.pdf

The two-page transportation work order assigns Dynamic Solvents a reefer movement with a depot origin, customer stop and terminal destination. It includes booking/voyage references, equipment requirements, cargo and weight details, charge lines and special handling instructions. The container/equipment number is blank. Celsius and Fahrenheit fields both display `0.0`; operational interpretation requires confirmation. The customer-stop address is not sufficiently precise for dispatch without enrichment.

Consequences: allow draft work before the container is assigned, support multiple stops, retain the original source, verify ambiguous instructions and keep commercial details private. These two PDFs describe different cases and must not be linked merely because both were supplied during discovery.

### Existing implementation

The project has React/TypeScript, Supabase identity helpers, shipment/event types and migrations. The current operations screen is an authenticated empty workspace with invitations; careers is a static empty state. Existing shipment types assume import/export, so general road movements need an explicit extension.

The [12 September audit](../release/project-audit-2026-09-12.md) records implementation and verification gaps. Recheck its findings against current code; do not treat historical findings or old passing tests as current production evidence. Existing role and status vocabulary must be reconciled before new persistence work.

### Market evidence

| Reference | Relevant evidence | Product decision |
| --- | --- | --- |
| [Soloplan CarLo](https://www.soloplan.com/transport-management-software/) | Integrated planning, dispatch, telematics and document workflows | Commercial benchmark for workflow coverage and total ownership cost |
| [Ditat](https://www.ditat.com/) | Dispatch, driver/customer portals and integration facilities | Reference for keeping execution and documents tied to the transport job |
| [GoComet](https://www.gocomet.com/products/logistics-control-tower) | Shipment visibility and exception management | Possible later source of supplementary ocean events; no assumed terminal-release authority |
| [GPS-Server API documentation access](https://docs.gps-server.net/FAQ/FAQ.html) | API documentation available through server administration from version 4.1 | Investigate existing tracking before replacing equipment |
| [GPS-Server privileges](https://docs.gps-server.net/control_panel/privileges.html) | API access and configurable daily API/webhook limits | Prove account access and request budget before promising refresh frequency |
| [Transnet tracking and bookings](https://www.transnet.net/SubsiteRender.aspx?id=8185344) | Separate enquiry and truck-booking systems | Keep terminal observation separate from appointment/dispatch actions |
| [Odoo recruitment](https://www.odoo.com/documentation/18.0/applications/hr/recruitment/new_job.html) | Administrative vacancy creation and website publication | Model a small publishing workflow within this portal |

Sources were consulted during September 2026 discovery. Vendor documentation is not proof of account entitlement or deployment-specific behaviour. No staff observation sessions, customer interviews, commercial demonstrations or vendor quotes have been completed. Usability and savings expectations are hypotheses to validate in the pilot.

## 3. Users and authority

| Role | Read access | Allowed actions |
| --- | --- | --- |
| Administrator | All internal operational, commercial and recruitment records | Manage users, clients, fleet, availability, jobs, evidence, publishing and configuration; approve operations |
| Director | Administrator access plus director overview | All administrator actions and oversight |
| Driver | Current assigned work, necessary stop/contact/handling details, own submitted evidence | Acknowledge assignment; submit progress, checks, problems and evidence |
| Subcontractor recipient | Only work and actions granted by an active scoped link | Acknowledge assigned work; submit progress, problems and evidence |
| Client member | Client-safe records for their organisation and explicitly shared documents | Submit requests; view accepted work and approved progress/documents |
| Public visitor/applicant | Published vacancies and public site content | Submit an application to an open vacancy |

Use individual identities; never infer authority from a display name. Map existing memberships explicitly to capabilities without automatically upgrading legacy staff/manager roles. Director capabilities must be enforced consistently in UI, server commands and database access.

Every accepted job has a primary internal owner and a distinct active backup. Reassignment and absence handover are audited. Administrators and directors may record exceptions with reasons; an override must not fabricate customs clearance or bypass mandatory cargo safeguards.

External users never receive internal base-table access. Link access is time-limited, revocable and assignment-scoped. Reassignment, cancellation, completion or expiry ends its active permission. Commercial source documents are internal by default, even when attached to a client-visible job.

## 4. First-release requirements

### R01 — Intake and shared job record

- Accept manual entry, uploaded client instructions and client-portal requests. Provide a staff intake queue for existing website enquiries. Authorised inbound email ingestion is part of integration delivery once mailbox access is established.
- Extract draft values from recognised documents and show their source alongside fields requiring confirmation. Use deterministic text extraction for the supplied formats; use OCR only when needed and reviewed. AI suggestions are not operational evidence by themselves.
- A client instruction contains one or more movements; a movement has ordered stops and optional container/cargo items. Split or partial completion remains visible at both levels.
- Support missing container numbers while planning. Obtain the references, destination detail, contacts and cargo checks required for the specific movement before dispatch.
- Distinguish request, draft, accepted work, rejection and cancellation. A client request or unmatched Navis row never silently becomes accepted work.
- Match repeated imports by stable document/source references and content fingerprints. Re-importing the same work order is idempotent; an amended document creates a reviewable revision.
- Capture agreed charges with currency and source; record amendments separately. Do not assume different currency totals are amounts to add together.

### R02 — Dispatch and movement execution

- Show an action board for today's work, unassigned movements, missing prerequisites, deadlines, incidents and missing evidence. Every exception identifies its owner and next action.
- Plan around driver leave/unavailability, actual vehicle/equipment availability and existing assignments. Block overlapping active assignments unless an authorised user resolves the conflict with a recorded reason.
- Assign either an internal driver/vehicle or a subcontractor/contact to each movement. Keep assignment history when work transfers between them.
- Apply movement-specific readiness checklists. Import, export, bulk, reefer, bonded and dangerous-goods requirements are composable. Staff approval precedes dispatch; terminal-only checks are not forced onto non-terminal work.
- Preserve release, collection appointment, customs and other prerequisites as separate facts. “In yard”, a cleared-looking field or a map location is insufficient proof of readiness.
- Execution progresses through planned, awaiting prerequisites, ready, dispatched, in progress, completion reported and closed; cancellation is explicit. Translate existing legacy shipment states through a reviewed mapping rather than silently renaming stored values.
- Closure requires accepted evidence for the movement and completion of required actions. An authorised missing-evidence exception records a reason and remains visible in reporting. Closure of one movement cannot close unfinished siblings.

### R03 — Driver and subcontractor workflow

- Provide a responsive, installable mobile web experience, prioritising Android. No native app or phone background-location dependency in v1.
- Show current work, ordered stops, operational contacts and special handling instructions. Actions include acknowledge, arrived, collected, report problem and submit completion evidence. Driver reports remain distinguishable from verified completion.
- Capture photographs/documents and reefer checks with observed time, units and reporter. Missing required checks remain outstanding.
- Queue offline submissions and clearly label pending, failed and synced states. Retry with stable identifiers; never silently lose or duplicate a submission.
- Revalidate assignment authority on sync. Evidence from a revoked/reassigned task must not change its state automatically; provide a clear recovery route through operations staff.
- Subcontractor links expose only the assigned scope. Staff can distribute links through existing communications during v1; automatic WhatsApp sending is not required.
- Track subcontractor response, movement progress and evidence. Without a valid telemetry source, show reported progress rather than an invented vehicle position.

### R04 — Documents and audit history

- Store source documents and evidence privately, linked to the relevant instruction/movement/stop. Record source, receipt time, original document time where available and verification history.
- Validate and quarantine uploads, scan before viewing/sharing, and authorise every download. Share selected clean documents explicitly; do not automatically expose raw work orders with rates or unrelated contacts.
- Corrections preserve history. Audit acceptance, assignments, readiness, dispatch, closure, overrides, access changes and vacancy publication.
- Keep recruitment files separate from transport documents and use restricted retention rules by record class.

### R05 — Navis and external observations

- Stage 1 supports uploaded reports. Stage 2 automates permitted export retrieval after access testing. Prefer structured exports if available; otherwise parse PDF text, falling back to OCR/review where required.
- Match observations against accepted work using terminal/visit and booking/container context. Container number alone is insufficient across reused equipment and different voyages. Ambiguous and unmatched records enter a review queue.
- Store report time, retrieval time, source identifiers, raw field values and reconciliation results. Preserve markers such as `!`, `null` and `--no time`; their semantics must be validated before they influence readiness or deadlines.
- Check report completeness, page continuity where provided, row count and duplicate rows. Flag count mismatches or changed layouts. Absence from a subsequent report is not proof of departure or delivery.
- Handle duplicate, corrected, stale and out-of-order observations without reverting newer verified facts. Conflicting readiness/hold information requires staff review and must remain visible.
- A date-only last-free value does not establish an exact cut-off time. Preserve it as a date until terminal/timezone rules are confirmed. Keep storage, demurrage and detention clocks distinct.
- Failed logins, download failures, changed report formats and reconciliation errors surface as integration issues. Retain the last successful observation with a stale label; never fabricate a successful refresh.
- Do not automate terminal bookings or writes in v1. Unattended access must be permitted; stop for authentication challenges rather than circumventing them.

### R06 — Fleet visibility

- Integrate Ezitrack through an authorised server-side adapter, contingent on account entitlement and supported endpoints. Validate vehicle identifiers against the fleet inventory before linking to movements.
- Internal map/list shows latest reported position, source timestamp, last successful sync and freshness. Relate location to the assignment valid at the observation time.
- Vehicle location is not proof of driver identity, collection, cargo temperature or delivery. Keep sensor-supported facts and staff-reported facts separate.
- Determine refresh cadence after verifying account rate limits, bulk-fetch support, device reporting interval and any webhook entitlement. Polling faster than the tracker reports must not imply more accurate data.
- Default client ETA to a staff-confirmed estimate with its update time. Automated ETA remains disabled until a source and accuracy checks are established. Show unavailable estimates honestly.
- GPS-Server documentation does not establish Ezitrack's exact integration or redistribution permissions. Confirm internal display rights and data handling before live use.

### R07 — Ownership, alerts and director reporting

- Use the portal as the task/acknowledgement record. Send minimal email notifications linking to authenticated details.
- Routine changes stay in activity feeds; actionable urgent exceptions notify the responsible owner. Preserve the existing 15-minute critical acknowledgement policy for the initial implementation and validate its duty coverage before live use.
- Escalate unacknowledged critical issues to the active backup and then the on-duty director at subsequent 15-minute intervals. Do not route to absent staff; designate the duty roster before activating this policy.
- An email accepted by a provider is not an acknowledgement. Persist retries, delivery failures and escalation attempts; expose unresolved failures to staff. Retain the existing phone escalation process during the pilot.
- Director overview includes open/overdue movements, capacity and leave, subcontracted work, overdue acknowledgements, missing evidence, service timeliness and estimated deadline-related exposure.
- Compute timeliness against committed dates where present; report missing dates and denominators. Display insufficient data instead of invented performance percentages.
- Operational cost estimates require verified rates and time rules and are labelled estimates. Do not claim job profit without complete cost inputs.

### R08 — Client portal

- Invite named members into client organisations. Enforce organisation and document-sharing boundaries on every read and write.
- Show requests, accepted movements, public milestones, supported ETA, source freshness where relevant and approved documents.
- Allow new requests and clarification details; staff acceptance controls operational commitment. No automatic price/capacity promise.
- Exclude internal notes, supplier prices, driver personal data, unrelated movement history and exact GPS coordinates from client projections.

### R09 — Careers publishing and applications

- Administrators and directors create, preview, publish, edit, close and archive vacancies. Fields include title, location, employment type, description, requirements and optional closing date.
- Public careers listings read published/open vacancies from a safe projection. Publication or closure updates listings within 60 seconds without a code deployment; closed links show a closed state and stop accepting applications.
- Support name, contact details, CV and optional cover note, with a privacy notice. Restrict submissions to open vacancies; validate and scan attachments.
- Keep a private applicant queue with received, reviewing, shortlisted, declined and hired stages. Applicant acknowledgements use the email outbox; no automated hiring decisions.
- Empty vacancies are a truthful public state. Do not expose applicant lists through public APIs or transport-job access.

## 5. Architecture and interface direction

Extend the existing TypeScript application as a modular system using Supabase Postgres, Auth and private Storage. Use one canonical operational database, not separate records per role. Build role-specific projections over shared records. Continue existing public-site hosting until deployment verification establishes a concrete need to change it.

Keep operational commands server-authorised and transactional. Persist the command result, audit entry and notification-outbox work together. Use idempotency and version checks to prevent retries or concurrent dispatch edits from corrupting assignments. Browser clients receive scoped data rather than unrestricted table writes.

New/extended domain concepts: client request/instruction, movement, stop, cargo requirements, equipment/container reference, assignment history, availability, subcontractor grant, document/evidence, external observation, integration run, deadline, task/alert, vacancy and application. Extend direction beyond import/export to domestic/general road work. Do not collapse instruction, movement, container and trip into one identifier.

Interface responsibilities:

| Interface | Contract |
| --- | --- |
| Staff commands | Accept/revise/cancel work; plan/assign/dispatch movements; verify evidence; close with version, actor and audit history |
| Driver/subcontractor submissions | Scope-bound progress, checks and evidence; observed time plus server receipt time; idempotent retry |
| Integration adapters | Receive/import source data into staged observations; authenticate, fingerprint, reconcile and report freshness/failure |
| Client projection | Organisation-scoped safe reads and request submission; never direct internal-job mutation |
| Public careers | Published vacancy reads and validated application submission; private administrative publishing |
| Background workers | Durable extraction, reconciliation, notifications and escalation; monitored retries and failure queues |

Use a separately deployed browser worker if required for permitted Navis retrieval; it must not run inside an end-user request or require a staff laptop to remain open. Initially evaluate Playwright for normal browser controls, retaining PDF upload as the supported fallback. Selection of a paid worker host waits for access proof and spending approval.

Persist offline mobile updates locally with minimal data; clear local caches on logout and expire cached assignment access. Server-side revocation always controls subsequent writes. Do not promise remote deletion of data on a disconnected phone.

Maintain separate development/staging/production environments, privileged MFA, private uploads, least-privilege service credentials and tested restoration. Resolve privacy notices, retention, vendor handling and driver tracking notices before live processing; preserve the existing [security runbook](../portal-security-and-popia.md) and explicitly reconcile obsolete channel/role assumptions.

## 6. Acceptance and pilot measurement

Functional acceptance applies before a feature is enabled for real operations:

| ID | Scenario and required result |
| --- | --- |
| A01 | Import the supplied Navis format: 87 rows reconcile to the printed total; unknown hold/date markers remain explicit; no report row auto-creates an accepted job. |
| A02 | Re-import a work order/report and retry after a lost response: no duplicate accepted instruction, observation, assignment or notification. |
| A03 | Work order with a blank container number, multi-stop route and contradictory temperature fields: draft succeeds; unresolved required dispatch details block dispatch. |
| A04 | Complete a bulk/non-container movement without a Navis record; apply appropriate cargo checks rather than import-only prerequisites. |
| A05 | Driver leave, vehicle conflict, reassignment and subcontractor handover preserve ownership/history and revoke old submission authority. |
| A06 | Android loses connectivity while capturing evidence: pending state is clear, retry is recoverable and successful sync creates one submission. |
| A07 | Different client, unrelated driver, expired/revoked link and unauthorised direct URL/API access receive no protected records or files. |
| A08 | Yard status, null hold, geofence arrival or a driver completion report alone cannot close or release a movement. |
| A09 | Report layout changes, older reports, missing rows, source conflicts, expired Navis session and offline GPS produce review/stale states, never fictitious progress. |
| A10 | Critical alert remains unacknowledged: owner/backup/director escalation follows the duty policy; email delivery failure is observable and retry does not duplicate the task. |
| A11 | Publish/edit/close a vacancy: public listings update within 60 seconds; closed jobs reject applications; applicant files remain private. |
| A12 | Close one of several movements: unfinished siblings remain open and the overall instruction shows partial completion. |
| A13 | Customer views a job backed by a commercial work order: internal rates/notes and exact GPS are absent unless a separately reviewed document is explicitly shared. |
| A14 | Clean database setup, existing-membership migration, backup restore and rollback exercise succeed without broadening access or losing operational history. |

Pilot proposal: two internal drivers, one subcontractor contact, one client organisation and the office team. Run for at least two working weeks and 20 completed movements, extending if volumes are low. Keep the existing process available as fallback and reconcile daily during the pilot.

Proposed success targets, not measured results:

- 100% of accepted pilot jobs have active primary and backup owners.
- 100% of closed pilot movements have accepted evidence or an explicitly recorded authorised exception.
- Zero confirmed cross-client/assignment data exposure, lost accepted commands or duplicate accepted jobs.
- At least 90% of pilot movements have evidence submitted by the end of the next working day after completion.
- At least 30% less median staff administration time per comparable movement, measured against a small pre-pilot baseline; also record status-chasing contacts and repeated entry.
- Healthy pilot operation must include recovery from a source outage, offline driver update and notification failure, not only successful demonstrations.

Technical correctness and access controls are launch blockers. Efficiency targets guide improvements and must be reported with sample size; failure to reach a savings target must not be hidden by selecting favourable cases.

## 7. Delivery boundaries and validation gates

Included: operational execution, driver/subcontractor updates, client visibility/requests, careers/applications, source ingestion, internal fleet visibility, basic charge capture and verified deadline exposure.

Deferred: payroll, full accounting/invoicing, workshop inventory, autonomous dispatch, automatic terminal booking, native driver apps, continuous reefer telemetry, public live maps, automated WhatsApp and a full subcontractor business portal.

| Gate | Evidence required | Work that can proceed beforehand |
| --- | --- | --- |
| Ezitrack | Provider/owner confirms API access, limits, identifiers, available fields and permitted display; controlled read test succeeds | Fleet registry, assignment workflow and clearly labelled manual updates |
| Navis automation | Permitted account use, secure access route, export steps, sample variants and unattended-session behaviour validated | Uploaded-report ingestion and reconciliation |
| Operating policy | Named duty roster; cargo-specific readiness/closure rules; report marker meanings and tariff/cut-off sources confirmed | Draft intake and configurable checklists; no unsupported automatic readiness |
| Pilot infrastructure | Company-owned accounts, sender/domain access, paid-service budget, monitoring, data handling and tested backup/restore | Local development and synthetic fixtures |
| Production release | Acceptance cases, security fixes, user onboarding, fallback drill and explicit release approval | Staged verification and controlled pilot preparation |

A gate blocks only dependent capabilities. No purchase, production deployment or provider write is authorised merely by this PRD. The budget, exact fleet inventory and access secrets need not be embedded in the document; maintain sensitive setup information separately.

## 8. Assumptions and defaults

- Responsive web/PWA delivery, staff-confirmed ETA, private internal GPS and app/email alerts are the initial technical/product defaults.
- South African operations display local business time; store event timestamps with their timezone/UTC interpretation. Retain date-only source fields without inventing a time. Confirm any cross-border or terminal-specific rules.
- Existing 15-minute critical-alert policy and provisional recovery objectives remain subject to a costed operational readiness exercise; do not silently weaken existing controls.
- Forecasts and cost exposure are labelled estimates. Missing authoritative data remains unknown.
- Normal staff use is designed for the stated 10-person internal team with variable jobs and overflow. Capacity tests must include multiple movements per instruction and the supplied 87-row report rather than assuming one row equals one weekly job.
- Build implementation begins from verified current code and preserves unrelated user changes. No unverified existing foundation is counted as a delivered feature.

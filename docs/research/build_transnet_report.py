from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE

OUT = r"C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\docs\research\Transnet_Data_and_Automation_Assessment.docx"

doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(.72); sec.bottom_margin = Inches(.72)
sec.left_margin = Inches(.78); sec.right_margin = Inches(.78)

styles = doc.styles
styles['Normal'].font.name = 'Aptos'; styles['Normal'].font.size = Pt(9.4)
styles['Normal'].paragraph_format.space_after = Pt(5)
styles['Normal'].paragraph_format.line_spacing = 1.08
for name, size in [('Title', 25), ('Heading 1', 16), ('Heading 2', 12)]:
    s = styles[name]; s.font.name = 'Aptos Display'; s.font.size = Pt(size); s.font.color.rgb = RGBColor(0,0,0)
    s.font.bold = True
styles['Title'].paragraph_format.space_after = Pt(18)
styles['Heading 1'].paragraph_format.space_before = Pt(13); styles['Heading 1'].paragraph_format.space_after = Pt(6)
styles['Heading 2'].paragraph_format.space_before = Pt(9); styles['Heading 2'].paragraph_format.space_after = Pt(4)
if 'Small note' not in styles:
    sn = styles.add_style('Small note', WD_STYLE_TYPE.PARAGRAPH); sn.font.name='Aptos'; sn.font.size=Pt(8); sn.font.color.rgb=RGBColor(75,75,75)

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr(); shd = tcPr.find(qn('w:shd'))
    if shd is None: shd = OxmlElement('w:shd'); tcPr.append(shd)
    shd.set(qn('w:fill'), fill)
def margins(cell, top=90, start=100, bottom=90, end=100):
    tc=cell._tc; tcPr=tc.get_or_add_tcPr(); tcMar=tcPr.first_child_found_in('w:tcMar')
    if tcMar is None: tcMar=OxmlElement('w:tcMar'); tcPr.append(tcMar)
    for tag,val in [('top',top),('start',start),('bottom',bottom),('end',end)]:
        el=tcMar.find(qn('w:'+tag))
        if el is None: el=OxmlElement('w:'+tag); tcMar.append(el)
        el.set(qn('w:w'),str(val)); el.set(qn('w:type'),'dxa')
def border_table(table):
    tblPr=table._tbl.tblPr; borders=OxmlElement('w:tblBorders')
    for edge in ('top','left','bottom','right','insideH','insideV'):
        e=OxmlElement('w:'+edge); e.set(qn('w:val'),'single'); e.set(qn('w:sz'),'4'); e.set(qn('w:color'),'D9D9D9'); borders.append(e)
    tblPr.append(borders)
def table(headers, rows, widths=None):
    t=doc.add_table(rows=1, cols=len(headers)); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
    border_table(t)
    for i,h in enumerate(headers):
        c=t.rows[0].cells[i]; c.text=h; shade(c,'263746'); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER; margins(c)
        for r in c.paragraphs[0].runs: r.font.bold=True; r.font.color.rgb=RGBColor(255,255,255); r.font.size=Pt(8)
    for ri,row in enumerate(rows):
        cells=t.add_row().cells
        for i,val in enumerate(row):
            cells[i].text=str(val); cells[i].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER; margins(cells[i])
            if ri%2: shade(cells[i],'F3F6F8')
            for p in cells[i].paragraphs:
                p.paragraph_format.space_after=Pt(0)
                for r in p.runs: r.font.size=Pt(7.7)
    if widths:
        for row in t.rows:
            for i,w in enumerate(widths): row.cells[i].width=Inches(w)
    doc.add_paragraph().paragraph_format.space_after=Pt(1)
    return t
def p(text='', style=None, boldlead=None):
    para=doc.add_paragraph(style=style)
    if boldlead and text.startswith(boldlead):
        para.add_run(boldlead).bold=True; para.add_run(text[len(boldlead):])
    else: para.add_run(text)
    return para
def bullets(items):
    for x in items: p(x, 'List Bullet')

title=doc.add_paragraph(style='Title'); title.add_run('Transnet Data and Automation Assessment')
p('This assessment defines the Transnet-related data required by the Dynamic Solvents shipment-control system, what Transnet demonstrably provides, and how to automate updates when a direct API is unavailable. The recommended design can achieve high automation without relying on a public REST API: use contracted EDI or scheduled machine-readable extracts first, carrier feeds and official email second, and authorised portal automation only for remaining gaps.')
p('Decision summary', 'Heading 1')
table(['Decision','Recommendation','Reason'],[
('Primary route','Request a current TPT EDI/data-exchange agreement and outbound event catalogue.','Transnet documents formal EDI and NAVIS access, but public evidence does not prove a complete outbound status API.'),
('Fastest pilot','Ingest the existing Transnet report plus official terminal/release emails through a dedicated mailbox.','The project already has idempotent inbox and quarantined-document foundations.'),
('Fallback','Request scheduled CSV/XLS/XML delivery; if refused, use approved read-only portal automation.','Structured exports are more stable and auditable than screen scraping.'),
('Safety rule','Automate collection and comparison first; keep readiness human-confirmed until accuracy is proven.','A wrong last-free date, hold status, or container match can create direct cost and operational risk.'),
('Data model','Store append-only external events with source, confidence, effective time, hash and correction links.','This preserves evidence, tolerates late/out-of-order updates and supports replay.')
],[1.35,2.9,2.9])

p('Scope and project baseline','Heading 1')
p('The current project is a private import/export operations portal, not a generic vessel tracker. Its implemented model already covers shipments, equipment, work orders, milestones, separate deadline clocks, tasks, alerts, notification outbox records and audit events. The database deliberately prevents readiness and closure until privileged atomic commands and a durable alert worker are implemented. Inbound documents are quarantined, scanned, extracted and human-verified before becoming operational evidence.')
p('Project evidence already received includes a Transnet report for 22 import containers with terminal in/out timestamps and last-free dates. That proves a useful extract exists in the operating workflow, but the project still lacks the live shared tracker, representative import/export cases, definitive source ownership and agreed charge-clock rules. These gaps must be resolved before a production pilot.')

p('Results the internal tracking system must produce','Heading 1')
table(['Operational result','Facts required','Automation consequence'],[
('Import readiness','Carrier release, SARS/OGA clearance, terminal availability, terminal holds, last-free/storage deadline, collection appointment.','No single Transnet event proves all prerequisites. Combine facts by authoritative owner.'),
('Export readiness','Empty collected, customs cleared, stack/terminal acceptance, VGM and documentation cut-offs, appointment.','TPT data can cover terminal acceptance and gate events; carrier/customer sources cover other facts.'),
('Movement visibility','Discharged, available, appointment, truck gate-in/out, loaded, vessel departed, depot/return.','Model actual events separately from estimates and inferred vessel positions.'),
('Cost exposure','Clock start/end, exact time and timezone, tariff/rate period, free-day rules, amendments.','Never infer one generic daily rate or overwrite a verified deadline silently.'),
('Accountability','Primary/backup owner, acknowledgement, task evidence, source freshness, exception reason.','Automation must generate tasks and alerts, not only update a status label.')
],[1.25,3.25,2.65])

p('Minimum data required from Transnet','Heading 1')
table(['Data group','Required fields','Priority'],[
('Identity','Container ISO number; booking and bill of lading; direction; terminal/facility code; carrier/operator; vessel, IMO and voyage.','Mandatory'),
('Event identity','Provider message/event ID; message version; amendment/cancellation indicator; event type and reason.','Mandatory'),
('Time','Actual/planned/estimated qualifier; effective timestamp; timezone; Transnet publication time; receipt time.','Mandatory'),
('Import terminal','Discharged; available; holds applied/released; last-free/storage start; appointment; gate-in/out.','Mandatory'),
('Export terminal','Stack open/close; acceptance; terminal/document/VGM cut-offs; appointment; gate-in; loaded; rollover/shut-out.','Mandatory'),
('Cargo/equipment','Size/type, gross verified mass, seal, reefer set point, dangerous-goods class/UN, OOG dimensions.','As applicable'),
('Commercial','Tariff code, free-time rule, rate and period, invoice/charge reference.','For exposure accuracy'),
('Feed health','Full/delta flag, sequence/control totals, acknowledgement, correction rules, support SLA and planned downtime.','For safe automation')
],[1.2,4.8,1.1])
p('Important boundary: customs clearance and shipping-line release are not inherently Transnet facts. A terminal hold-clear or container-available status must not be translated into SARS clearance or carrier release without an authoritative source for that specific fact.')

p('What Transnet demonstrably provides','Heading 1')
p('Authenticated operational systems', 'Heading 2')
table(['Channel','Confirmed capability','What remains unconfirmed'],[
('TPT Navis / Community Access Portal','Track-and-trace portal and customer access guides are publicly listed; TPT describes Navis as its container terminal operating environment. [1][2]','Whether Dynamic Solvents is eligible for unattended access; export/download options; rate limits; outbound events.'),
('TPT GCOS','TPT exposes a GCOS enquiry route for non-container/general cargo contexts. [2]','Exact fields, export mechanisms and integration entitlement.'),
('TNPA IPMS','Login portal says IPMS shares real-time operational information and notifications among port users. [3]','Dynamic Solvents role/entitlement and any machine interface.'),
('DTMS','Live login permits registration of a trucking company, supporting truck/appointment workflows. [4]','Accessible events, account approval, integration or export options.'),
('Customer Interaction Centre / Spotlight','TPT lists vessel, stack, import-completion, terminal-incident, weather, bulk-container and appointment updates via email/web/Spotlight. [5]','Structured subscription format, timing and completeness.')
],[1.15,3.3,2.65])

p('EDI and machine exchange', 'Heading 2')
p('TPT’s published container terms include a formal Electronic Data Interchange Agreement and identify UN/EDIFACT messages such as BAPLIE, COPRAR, COREOR and COPARN for stow plans, discharge lists, release orders, bookings and pre-advice. The same material requires agreed technical arrangements, logging, security and alternative procedures during downtime. It also records gate moves and load/discharge evidence in the terminal operating system. [6]')
p('This is strong evidence that structured integration is possible. It is not proof that TPT currently offers Dynamic Solvents a complete outbound event feed. The public document is labelled 2022–2023; the current EDI Agreement, Technical Annex, message implementation guides and eligibility rules must be obtained before design freeze.')

p('Public and semi-structured outputs', 'Heading 2')
p('Transnet publishes terminal vessel-update documents and current unit-volume spreadsheets. These are useful for situational awareness and aggregate performance but are not sufficient for shipment-level readiness. [1][2] The project’s supplied 22-container report is therefore more valuable for the pilot than general public downloads, provided its generation method, frequency and ownership can be confirmed.')

p('Feasible automation options','Heading 1')
table(['Rank','Option','Automation potential','Controls and limitations'],[
('1','Contracted EDI or authorised machine feed','Very high','Obtain current annex, outbound messages, samples, test endpoint, acknowledgements, SLA and corrections. Validate schema; archive raw messages; idempotent processing.'),
('2','Scheduled CSV XLS XML export to SFTP or mailbox','High','Ask TPT to schedule full/delta extracts. Verify sender/host, checksums, file version, control totals and timezone.'),
('3','Carrier API or DCSA-aligned tracking','High for ocean leg','DCSA defines cross-carrier event/API semantics and callbacks. [7] Carrier data supplements rather than replaces terminal facts.'),
('4','Official email and attachment ingestion','Medium to high','Dedicated mailbox; sender/authentication checks; malware scanning; hash originals; template parser; review low-confidence fields.'),
('5','Authorised portal automation','Medium','Written permission and dedicated least-privilege account. Prefer built-in export. Do not bypass MFA/CAPTCHA. Capture evidence, detect UI changes, rate-limit and fail closed.'),
('6','OCR of PDF or image notices','Medium for stable templates','Use text/table extraction first. Store page evidence and field confidence. Do not auto-confirm critical deadlines from low-confidence OCR.'),
('7','AIS vessel geofencing','Useful but narrow','AIS provides vessel identity/position/course/speed. [8] It may infer vessel arrival/departure, never container discharge, availability or gate-out.'),
('8','Prefilled human exception review','Essential safety net','Operators confirm/correct proposed values; no re-keying. Require reason codes, provenance and dual approval for high-impact exceptions.')
],[.45,1.65,1.15,4.05])

p('Recommended system design','Heading 1')
p('Ingestion and evidence flow', 'Heading 2')
p('Each adapter writes an immutable raw record before parsing: Transnet EDI/file, Microsoft Graph email, authorised portal capture, carrier API, AIS, staff upload or driver evidence. The normaliser creates an append-only external event. A matcher links it to a shipment only when identifiers are unique. A reconciliation engine then computes the current projection, creates conflicts or exceptions, and triggers tasks/alerts through the existing controlled workflow.')
p('New external event ledger', 'Heading 2')
table(['Field family','Examples'],[
('Source and channel','source_system; api/edi/sftp/email/portal_rpa/manual; provider_event_id; parser_version'),
('Times','observed_at; effective_at; ingested_at; source timezone; actual/planned/estimated'),
('Identity','container; booking; bill; vessel; IMO; voyage; terminal/facility; appointment'),
('Meaning','event_type; reason; amendment/cancellation; payload; field-level confidence'),
('Integrity','payload SHA-256; raw evidence URI; source document; correlation ID'),
('Reconciliation','matched shipment; match method; pending/applied/conflict/duplicate/rejected/stale; supersedes event')
],[1.65,5.55])
p('Events must never overwrite history. A correction is a new event linked to the superseded event. Shipment screens are projections that can be rebuilt from the ledger.')

p('Source authority and automated decision rules','Heading 2')
table(['Rule','Required behaviour'],[
('Authority is per field','TPT owns terminal events; carriers own carrier release/ocean estimates; SARS/OGA owns clearance; drivers own physical delivery evidence.'),
('Actual beats estimate','An estimate cannot overwrite an actual event. A newer value wins only within equal authority and when it is a valid amendment.'),
('Conflicts stop straight-through processing','A higher-authority disagreement, ambiguous shipment match, stale feed or impossible sequence creates an assigned exception.'),
('Critical facts have a higher gate','Last-free/cut-off values and readiness prerequisites require deterministic high-confidence evidence or human verification.'),
('Silence is observable','Alert when a feed produces no expected data or misses its freshness SLA, not only when the adapter throws an error.'),
('Manual override is evidence','Create a correction event with actor, reason, timestamp and expiry; never delete the original fact.')
],[1.65,5.55])

p('Human error reduction','Heading 1')
bullets([
'Validate ISO 6346 container check digits and controlled vocabularies before matching.',
'Pre-populate review screens from evidence; the operator confirms or corrects rather than retyping.',
'Display field-level source, effective time, retrieval time, confidence and confirmed/inferred status.',
'Deduplicate on provider event ID and content hash; preserve idempotency across retries.',
'Run sequence rules such as no gate-out before gate-in and no loaded event before export gate-in.',
'Reconcile open critical shipments every 5–15 minutes and other active shipments every 30–60 minutes; perform a daily closure audit.',
'Track correction rate, unmatched rate, feed freshness, parser failures, conflict backlog and notification delivery failures by source.',
'Use immutable originals, malware scanning, least privilege, credential rotation, short-lived links and complete audit trails.'
])

p('Changes required in the current project','Heading 1')
table(['Area','Current position','Required change'],[
('Inbound providers','Database currently permits Microsoft Graph, email webhook and manual intake.','Add explicit Transnet EDI/file/portal, carrier and AIS sources plus sync-run health.'),
('Milestones','Generic milestone table stores one code per shipment.','Introduce append-only external events and derive milestone projections; support corrections and multiple observations.'),
('Confidence','Documents carry extraction confidence.','Add field-level confidence, source authority, freshness and reconciliation state to external events.'),
('Readiness','Database blocks readiness pending a privileged command.','Keep the block; implement atomic version-checked readiness, alert, task, outbox and audit transaction.'),
('Notifications','Outbox schema exists; durable worker is absent.','Build claimed/retryable worker, dead-letter handling, stale-feed alerts and 15-minute escalation.'),
('Closure','Closure command is intentionally absent.','Implement only after task/evidence relationships and gate/delivery events are reliable.')
],[1.1,2.75,3.35])

p('Questions and data request for Transnet','Heading 1')
p('Send one consolidated technical and commercial request to the TPT customer manager and ICT integration team. Ask for:')
bullets([
'The current EDI Agreement, Technical Annex, interface catalogue, message implementation guides and sample test files.',
'Confirmation of outbound CODECO, COARRI or equivalent gate, load, discharge, availability, hold and status events—not only inbound COPARN, COREOR and COPRAR instructions.',
'Transmission method, certificates, IP allow-listing, service accounts, sandbox/test endpoint, acknowledgement/CONTRL/CUSRES behaviour, retries and support SLA.',
'Full versus delta feeds, unique event IDs, timestamps/timezones, history/retention, control totals, amendment/cancellation and replay rules.',
'Scheduled Navis/CAP/GCOS CSV, XLS, XML or PDF exports and email/notification subscriptions if outbound EDI is incomplete.',
'Written permission and a supported account model for unattended read-only portal access if structured delivery cannot be provided.',
'DTMS appointment/truck-event access and the equivalent interface for GCOS/non-container cargo.',
'Current terminal storage/last-free definitions, calendar treatment, exact cutoff times, tariff codes, change notifications and authoritative sources.',
'Named onboarding contact, test/certification steps, costs, lead times, planned downtime notifications and escalation contacts.'
])

p('Phased implementation plan','Heading 1')
table(['Phase','Timing','Deliverable and exit gate'],[
('0 Data contract','1–2 weeks','Transnet workshop; source-owner matrix; sample files/messages; field dictionary; access and automation permission; charge rules.'),
('1 Safe intake','2–3 weeks','External-event ledger, sync health, Graph email/report parser, check-digit validation, dedupe, matching and exception UI. No automatic readiness.'),
('2 Structured integrations','2–4 weeks','Best official EDI/SFTP/export adapter plus carrier tracking and optional AIS vessel layer; contract/replay tests and freshness dashboard.'),
('3 Controlled operations','2–3 weeks','Reconciliation engine, privileged readiness command, outbox/escalation worker and high-confidence alerts. Human readiness confirmation initially.'),
('4 Shadow to selective automation','At least 4 weeks','Compare automated facts with verified operations outcomes. Enable straight-through event classes only after agreed accuracy/latency targets.'),
('5 Closure and optimisation','Ongoing','Gate/load/departure and closure command; monthly source-quality review, parser tuning, access review and disaster-recovery tests.')
],[1.1,1.0,5.1])

p('Pilot acceptance criteria','Heading 1')
bullets([
'At least 10–20 representative completed import/export cases, including late, missed, amended and conflicting cases.',
'Idempotency, replay, out-of-order, cancellation, stale-feed and ambiguous-match tests pass; minimum 80 percent coverage maintained.',
'Every operational field displays provenance and freshness; no low-confidence extraction silently changes readiness or deadlines.',
'No feed can fail silently; each adapter has a last-success watermark, lag metric, schema-failure alert and named owner.',
'Projections can be rebuilt from immutable raw events; notifications retry safely and unresolved critical alerts escalate every 15 minutes.',
'POPIA data minimisation, access controls, retention and breach procedures are approved; portal automation has written authorisation.'
])

p('Conclusion','Heading 1')
p('A reliable, largely automated Transnet tracking workflow is achievable. The preferred outcome is contracted EDI or scheduled structured extracts from TPT, supplemented by official carrier and email sources. If that is not offered, authorised read-only portal automation can bridge specific fields, while OCR and staff confirmation handle exceptions. The design should optimise for truthful provenance and controlled decisions—not for a misleading single “live” status assembled from unequal sources.')

p('Sources','Heading 1')
sources=[
('1','Transnet, TPT document library and current ICT user-guide listings','https://www.transnet.net/SubsiteRender.aspx?id=24811824'),
('2','Transnet Port Terminals, Track and Trace, vessel updates and customer access routes','https://www.transnet.net/SubsiteRender.aspx?id=8185344'),
('3','Transnet National Ports Authority, Integrated Port Management System login and capability description','https://ipms.transnet.net/Account/Login'),
('4','Transnet, Driver Truck Management System registration and login','https://dtmsapp.transnet.net/Login'),
('5','Transnet Port Terminals, National Customer Interaction Centre service list','https://www.transnet.net/getFile.ashx?id=3479'),
('6','Transnet Port Terminals, Standard Operating Procedures for Container Terminals and EDI Agreement, 2022–2023','https://www.transnet.net/getFile.ashx?id=6851'),
('7','Digital Container Shipping Association, Track and Trace Standard Documentation 2.2','https://dcsa.org/standards/track-and-trace/standard-documentation-track-and-trace'),
('8','International Maritime Organization, AIS transponders','https://www.imo.org/en/ourwork/safety/pages/ais.aspx'),
('9','South Africa, Protection of Personal Information Act 4 of 2013','https://www.saflii.org/za/legis/consol_act/popia4o2013399/'),
('10','South Africa, Electronic Communications and Transactions Act 25 of 2002','https://www.saflii.org/za/legis/consol_act/ecata2002427/'),
('11','Dynamic Solvents project, Client information pack','Internal: site/docs/release/client-information-pack.md'),
('12','Dynamic Solvents project, Shipment-control database foundation','Internal: site/docs/database-foundation.md')]
for n,name,url in sources:
    para=doc.add_paragraph(style='Small note'); para.add_run(f'{n}. {name}. '); para.add_run(url)

for section in doc.sections:
    footer=section.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
    run=footer.add_run('Dynamic Solvents  |  Transnet data and automation assessment')
    run.font.size=Pt(7.5); run.font.color.rgb=RGBColor(95,95,95)

doc.core_properties.title='Transnet Data and Automation Assessment'
doc.core_properties.subject='Dynamic Solvents internal shipment tracking integration assessment'
doc.core_properties.author='Dynamic Solvents'
doc.save(OUT)
print(OUT)

# Public-site content research

Date: 2 October 2026. Scope: non-legal public-site information and customer cargo guidance. Research only: no application edits, deployment, external messages or changes to the approved 2026-10-01 pack.

Exact proposed text is in [PROPOSED-COPY.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/content/PROPOSED-COPY.md). It covers 18 routes and separates public sections from research notes and unresolved company-specific claims. Inspected-source passages are in [content/sources](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/content/sources); their retrieval metadata and limitations are in [source-manifest.json](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/content/source-manifest.json).

## Main findings

The existing copy correctly keeps acceptance and route availability conditional, but most sections repeat "cargo, route and operational review" without explaining what the customer should provide or who is responsible. The proposed copy makes those questions concrete: measured item information, loaded or empty container status, source of a terminal cut-off, customs declarant and licensed-remover roles, written reefer conditions, power and monitoring arrangements, dangerous-goods transport identifiers, and completion evidence.

Company identity, contact details, public regional scope, equipment categories and around-the-clock company vehicle tracking are already confirmed by reviewed project evidence. Those facts can support a fuller About and Company Profile without inventing fleet ownership, fleet size, credentials, existing sector customers or guaranteed service reach.

Several requirements can apply to one movement. The content now explains that container type, temperature conditions, customs status, hazardous classification and an import/export handover are different parts of a brief. The service guides should connect rather than suggest that selecting one category removes the others.

The content should retain links to official or primary guidance beside its material customs, legal and safety statements. The external sources describe general requirements and do not verify DS credentials. Their limits must survive the design handoff.

## Evidence reviewed in the workspace

| Evidence | What it establishes | Limitation |
| --- | --- | --- |
| [C1: client-information-pack.md](/workspace/dynamic-solvents-platform/docs/release/client-information-pack.md:3), "Response reconciliation — 8 September 2026" | Reviewed company response/uploads; confirmed registration, public contacts, city, hours, regional focus, profile service categories, equipment wording and tracked vehicles | Project-verified evidence; this research did not inspect a current CIPC register, licences, insurance, training records or ownership documents |
| [C2: BRIEF.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/BRIEF.md:33), "Source authority" | Public name, established year, exact approved contact facts, regional scope, profile URL, equipment types, monitored tracking, prohibited invented claims | Carries the agreed evidence and publication restrictions; generated equipment/photos are illustrative |
| [SITE-SPEC.json](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/SITE-SPEC.json) | Existing facts, six service definitions, page sections and form expectations | Content/design source, not proof of capabilities |
| [COPY.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/COPY.md) | Existing public text and navigation | Existing draft wording is not independent legal or operational evidence |
| [PAGE-SPECS.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/PAGE-SPECS.md) | Approved layout system, route sections and dynamic vacancy/placeholder rules | Does not establish company facts |
| [app/public-site/content.ts](/workspace/dynamic-solvents-platform/app/public-site/content.ts:1) | Application public content reads the 2026-10-01 SITE-SPEC as its source | No independent business verification or additional service detail |

The public registration must remain 2021/480980/07. The private roster's 2012/480980/07 value is a reconciled source typo. Do not reproduce private street/banking information or named staff identities from operational records. Team identities remain placeholders under the separate agreed team brief.

## Per-page content gap matrix

Priority describes usefulness in the next content/design pass, not permission to implement or publish. Every row has exact proposed text in PROPOSED-COPY.md.

| Page / route | Existing content gap | Exact proposed content sections | Evidence | Company-specific confirmation still needed |
| --- | --- | --- | --- | --- |
| About /about | Facts and principles are correct but do not explain what DS helps the customer clarify | Cargo brief purpose; five company facts; load/handover/readiness principles; six services; exact-location regional enquiry | C1/C2; existing service catalogue | Founder history, milestones, contracts, testimonials, client logos and actual staff content |
| Services /services | Categories appear without explaining that status and cargo types overlap | Six concise category descriptions; overlapping requirements; load/route/readiness brief; acceptance next step | C1/C2; S7 chapters 4/7/10 | Detailed exclusions, rates, equipment availability and specialist scope |
| Containerised /services/containerised | Four short requirement labels miss loaded/empty status, mass and handover roles | Description and safe-information purpose; four expanded requirement blocks; release/slot/return contacts; qualified sea-export VGM section | S7 §§4.2–4.3, 3.6; S6; C1 readiness distinction | Specific terminals, depots, container types, payloads, drop-and-collect, empty-return and weighing scope |
| Break-bulk /services/break-bulk | Dimensions and handling are named but not specified; consolidation/abnormal scope can be inferred | Item-level load list; measured vs estimated weights and units; handling/securement; compatibility and delivery sequence; unusual-load review | S7 §§3.3–3.5, 4.2.2–4.2.5, 7.2; S10 | Consolidation sites/schedules, storage/repacking, lifting equipment, limits, abnormal-load capability and bulk/tanker exclusions |
| Reefer /services/reefer | "Required conditions" is too vague and invites a cold-chain interpretation | Written commodity conditions and set point; equipment data; power/monitoring/response roles; handling and every interface | S7 §§2, 4.2.4, 4.2.8, 6.2.12, 7.2.4; S14 | Equipment/power configuration, range, approved commodities, inspection/calibration, temperature record access, cold-chain qualifications |
| Bonded /services/bonded | Status is mentioned without licensed-remover or declarant/acquittal roles | Bonded/transit explanation; status, responsible parties, documents, completion evidence; SARS licensed-role and manifest guidance | S1–S3 | Current DS remover licence if claimed, actual licensed carrier and surety, procedures, clearing-agent or warehouse authority |
| Import-export /services/import-export | Handover copy does not differentiate import readiness from export delivery | Import collection and export delivery briefs; references; release/document responsibilities; VGM; current source of deadline | S3–S6; C1 operational evidence | Customs service, terminal access, appointment authority, empty returns, tariffs and any system integration |
| Dangerous goods /services/dangerous-goods | Classification and safety data are named but omit core transport identifiers and modal differences | Supplier classification; UN/PSN/class/subsidiary risk/packing group; quantity/packages; SDS and separate transport information; route/modal and acceptance review | S7 §§10.1–10.2; S11/S12, with S13 framework corroboration only | Accepted commodities/classes, exclusions, driver/vehicle qualifications, applicable permits, carrier and emergency arrangements, insurance |
| Safety /safety-compliance | General checks read as a vague compliance proposition | Four concrete checks; regulated-cargo guide links; responsibility questions; verified tracked-vehicle statement; document enquiry | C1/C2; S1–S3/S7/S11/S12 | Published evidence for compliance systems, audits, certificates and emergency service; no public live tracking assumed |
| Coverage /coverage | Regional positioning repeats without a route-review brief | Exact-location scope; four input groups; route-specific customs/operator checks; receiving-end contact | C1/C2; S2/S8/S9 | Named countries/routes, depots, terminals, operating frequencies, permits and partner network |
| Who we help /industries | Six broad sectors can be misread as an established customer portfolio | Enquiry needs by business function; cargo/status overlap; people responsible for each answer | Existing planning direction; S7/S1–S5 | Verified sector clients/experience, specialist accreditations or case studies |
| FAQs /faqs | Answers repeat disclaimers and leave common planning questions unanswered | Core cargo requirements; overlapping services; bonded role; cross-border brief; incomplete information; customs contact; VGM; contact/update channels | C1/C2; S1–S8 | Any fixed service promise, live-tracking entitlement, customs scope or response time |
| Cargo Guide /resources/cargo-planning-guide | Five brief paragraphs do not help assemble an actionable brief | Six-step guide; units/estimates; site and handover contacts; readiness vs deadline; records/roles; special-cargo branches; clearly illustrative example | S1–S8/S10/S11/S14; C1 readiness distinction | Route-specific procedure, acceptance and technical/engineering decisions remain movement reviews |
| Quote Checklist /resources/quote-checklist | Basic fields omit container status, measured/estimated data, document owners and special-cargo branches | Contact; detailed load; access/handling; readiness/deadline sources; five conditional branches; unchanged enquiry distinction | Existing form/spec; S1/S6/S7/S8/S10 | Validate quote-form field/upload support before exposing new collection controls |
| Resources /resources | Library descriptions do not reveal which resource answers which question | Planning guides; six cargo guides; company/FAQ/legal information; primary official guidance library | All inspected sources; C1/C2 | Legal workstream supplies accurate status/labels, especially PAIA; no unverified manual |
| Company Profile /company-profile | Confirmed equipment/tracking facts need clear limits and a useful enquiry next step | Exact facts; service categories; equipment-fit explanation; monitored tracking; approved profile link; contacts | C1/C2 | Actual fleet ownership/count; credentials, insurer and limits; target profile link accessibility not retested here |
| Contact /contact | Contacts are correct but enquiries lack an information prompt | Exact channels/hours/city; cargo/update/document/careers enquiry prompts; regional availability; quote link | C1/C2; existing enquiry topics | Response SLA, physical address/depot pin, emergency or guaranteed after-hours response |
| Careers /careers | Static copy can imply vacancies and upload behaviour independently of current data | Values; genuine vacancy list or conditional empty state; published-role instructions; role-specific location; careers contact | C2; SITE-SPEC/PAGE-SPECS dynamic vacancy rules | Real roles, employment terms/benefits, hiring process, vacancy data, accepted upload type/size and confirmation behaviour |

## Claim boundaries for design and copy

### Confirmed company facts to retain

Dynamic Solvents (Pty) Ltd; established in 2021; registration 2021/480980/07; public city Cape Town, South Africa. Telephone 021 873 9008; email info@dynamicsolvents.co.za; WhatsApp/urgent after-hours channel 064 228 8544. Public operating hours Monday to Saturday, 08:00–17:00 SAST. Regional focus South Africa and sub-Saharan Africa, subject to cargo, route and operational review.

Reviewed company evidence supports general break-bulk/consolidation, containerised, reefer, dangerous and bonded cargo categories, with import/export movements in the discovery direction. Equipment wording is flat-deck trailers, skeletal triaxles and heavy-duty trucks. Company vehicles have tracking monitored around the clock. The approved profile URL is carried forward from the reviewed project evidence; the target document was not fetched in this research.

### General customer guidance, not company credentials

The sources support explaining the information customers should supply and the role distinctions that need review. They do not show that DS is a SARS licensed remover or clearing agent, holds cross-border permits for a proposed route, owns the equipment illustrated, provides calibrated temperature monitoring, carries every dangerous-goods class, or holds a specific insurance/certification/membership.

Sector blocks are planning examples. The sample cargo brief is explicitly illustrative. The coverage schematic must show planning inputs rather than established routes or offices. Equipment and people in generated imagery remain illustrative under the approved asset brief.

### Material facts still unresolved

The company needs evidence before stronger copy can be written about service exclusions/limits; vehicle ownership and fleet count; designated routes, countries, terminals and depots; licensed bonded carriage roles and surety; customs-clearing scope; dangerous-goods driver/vehicle/cargo qualifications and emergency arrangements; reefer power/inspection/monitoring configuration; specialist cargo capabilities; insurer and limits; certifications, B-BBEE/membership status and expiry; customers/results; real staff; jobs and employment terms.

This is an evidence gap list for the design handoff, not a requirement to pause the current research or obtain redundant approval. The proposed copy is complete without those stronger claims.

## Source register and limits

| ID | Inspected authority / document | Used for | Limits to preserve |
| --- | --- | --- | --- |
| S1 | [SARS Remover of Goods](https://www.sars.gov.za/customs-and-excise/registration-licensing-and-accreditation/remover-of-goods/) | Bonded-carrier licence role; designated border guidance | Explains a general requirement, not DS licence status; particular procedures/exceptions need current review |
| S2 | [SARS Transit](https://www.sars.gov.za/customs-and-excise/import-export-and-transit/transit/) | National/international transit; manifest/declaration and records | Explanatory destination in the source is not a DS route; no fixed cross-border time |
| S3 | [SARS Goods Declaration](https://www.sars.gov.za/customs-and-excise/goods-declaration/) | Importer/exporter and agent requirements; release and proof of export | Exemptions exist; not all linked policies/annexures were inspected |
| S4 | [SARS Imports](https://www.sars.gov.za/customs-and-excise/import-export-and-transit/imports/) | Commodity-dependent clearance/document and other-agency checks | Due-entry periods are not DS service times; no universal clearance checklist |
| S5 | [SARS Exports](https://www.sars.gov.za/customs-and-excise/import-export-and-transit/exports/) | Export records, controls and permits where needed | Not a clearance service or guaranteed sailing |
| S6 | [IMO VGM](https://www.imo.org/en/OurWork/Safety/Pages/Verification-of-the-gross-mass.aspx) | Shipper responsibility; sea-loading condition | Qualified to packed containers on ships to which SOLAS applies; VGM does not entitle a container to load |
| S7 | [IMO/ILO/UNECE CTU Code, 2014 final](https://www.unece.org/fileadmin/DAM/trans/doc/2014/wp24/CTU_Code_January_2014.pdf) | Packing/securing, responsibilities, suitability, temperature requirements and DG information | Non-mandatory technical guidance; explicitly does not replace national/international regulations. Later working papers were not treated as adopted law |
| S8/S9 | [C-BRTA Permits](https://www.cbrta.co.za/permits), [Permit requirements](https://www.cbrta.co.za/permits/permit-requirements) | Cross-border operator permissions; goods application/supporting records | South African/neighbouring-country framework, not every sub-Saharan country; some forms date 2020, so no copied fee/time/form guarantee |
| S10 | [Western Cape abnormal-load permits](https://www.westerncape.gov.za/mobility/service/permits-abnormal-loads-and-vehicles) | Abnormal-load review depends on size/nature and authorities | Provincial context; no numeric national limits or DS heavy-haul capability |
| S11 | [DOT Dangerous Goods Awareness Day](https://www.transport.gov.za/wp-content/uploads/2023/02/DOT-DG-REGULATION.pdf) | South African DG framework, training, marking and multimodal context | Event slides dated 10 October 2025 despite URL folder; not a current consolidated statute |
| S12 | [Labour-hosted DOT driver/vehicle presentation](https://www.labour.gov.za/DocumentCenter/Publications/Occupational%20Health%20and%20Safety/MHI%20Conference%202024%20-%20Presentations/Transport%20of%20dangerous%20goods%20by%20road_%20National%20Raods%20Traffic%20Act%20Regulations%20and%20SANS%20Codes%20Driver%20and%20vehicle%20requirements.pdf) | Corroborated NRTA/SANS framework, training and separate emergency documentation | Explanatory slides: do not publish numeric driver-age, expiry, placard-size or extinguisher rules as a universal checklist |
| S13 | [NDMC Fire Service Indaba 2026 presentation](https://www.ndmc.gov.za/uploads/photos/Fire%20Indaba%202026/4ca7f6d0-5bee-4ec5-8c2e-bb64061c345d.pdf) | Corroboration of high-level NRTA/SANS framework only | Reproduces a 2014 notice explicitly "published for public comment". No legal/safety claim in proposed copy is inferred from that notice; no municipal permit, renewal or validity assertion is used |
| S14 | [Maersk reefer guide, 6 March 2025](https://www.maersk.com/logistics-explained/transportation-and-freight/2025/03/06/reefer-containers) | Primary technical explanation of reefer conditions, airflow and handling | Carrier marketing/technology statements do not become DS guarantees or imply a partnership, available remote monitoring, temperature range or equipment model |

All material customs and safety statements in the proposed copy are linked to the inspected sources. Facts stated by an official webpage are reported as its guidance, not as exhaustive research into every amendment or country-specific law. The six website legal documents belong to the separate legal research workstream.

### Failed or excluded retrievals

The UNECE Wiki page returned INVALID_ARGUMENT; no claim relies on it. A gov.za 2014 National Road Traffic amendment PDF returned page headers but no substantive amendment text from a limited 40-page parse of a 140-page document; it was not treated as inspected law. Broad search results, draft documents, post-2014 CTU working papers and old land-border FAQs were discovery material, not substitutes for the relied-on sources.

Firecrawl low-credit feedback was received near the end of research; further searches stopped. The saved proposal uses the sources already inspected. Coverage is sufficient for high-level customer guidance, not a country-by-country compliance manual or licence verification.

## Anchor reconciliation

The identifiers beside proposed reading blocks in PROPOSED-COPY.md are editorial labels. Preserve every literal section ID from SITE-SPEC.json and map the blocks as below. New material can be a subheading within an existing section. Retain any legacy section's useful copy/links where the proposal does not supply a replacement. Do not silently rename a DOM anchor or change an existing fragment link.

| Route | Existing literal section IDs to retain | Proposed reading-block reconciliation |
| --- | --- | --- |
| /about | approach, facts, principles, region, people, cta | approach → approach; working-principles → principles; services → subheading within approach; facts/region/cta remain; people keeps the existing Meet the team/Careers text and links |
| /services | cargo-services, regulated, brief, help, cta | cargo-services → cargo-services; overlapping-requirements and acceptance → subheadings within regulated; brief/cta remain; help keeps Quote checklist/Who we help links |
| /services/containerised | understand, requirements, review, steps, resources, cta | explanation → understand; requirements remains; handover and sea-export → subheadings within review; retain steps/resources and cta |
| /services/break-bulk | understand, requirements, review, steps, resources, cta | explanation → understand; requirements remains; load-fit and handling → subheadings within review; retain steps/resources and cta |
| /services/reefer | understand, requirements, review, steps, resources, cta | explanation → understand; requirements remains; handovers → review; retain steps/resources and cta |
| /services/bonded | understand, requirements, review, steps, resources, cta | explanation → understand; requirements remains; licensed-role and transit → subheadings within review; retain steps/resources and cta |
| /services/import-export | understand, requirements, review, steps, resources, cta | import and export → subheadings within understand; requirements remains; responsibilities and deadlines → subheadings within review; retain steps/resources and cta |
| /services/dangerous-goods | understand, requirements, review, steps, resources, cta | classification → understand; requirements remains; review and packing → subheadings within review; retain steps/resources and cta |
| /safety-compliance | checks, regulated, visibility, documents, cta | four-checks → checks; regulated-cargo → regulated; role-check → subheading within checks; visibility/documents/cta remain |
| /coverage | scope, schematic, requirements, borders, cta | scope remains; route-brief → requirements; cross-border and handover → subheadings within borders; retain labelled planning schematic and cta |
| /industries | needs, match, route, check, cta | needs/match/cta remain; handovers → subheading within route, retaining regional-availability text; check retains the existing load/location/timing summary |
| /faqs | topics, services-cargo, coverage-routes, quotes-enquiries, documents-updates, cta | All proposed FAQ groups use the same literal IDs; retain topics navigation and its existing fragment targets |
| /resources/cargo-planning-guide | guide-nav, cargo, route, handling, timing, documentation, example, cta | locations → route; documents → documentation; special-cargo → subheadings within documentation, linked to the service routes; next → subheading within example; guide-nav/cargo/handling/timing/example/cta remain |
| /resources/quote-checklist | contact, cargo, locations, timing, additional, expectations, cta | special → additional; all other proposed blocks match existing literal IDs |
| /resources | planning, library, how, cta | start → planning; cargo-guides and company-information → subheadings within library; official-guidance → how; cta remains |
| /company-profile | facts, services, equipment, scope, document, cta | cargo-services → services; visibility → scope, retaining regional-focus wording; contact → subheading within cta; facts/equipment/document/cta remain |
| /contact | contact, location, next, cta | channels → contact; enquiry-type → next; quote → cta; location remains |
| /careers | values, opportunities, process, region, cta | applying → process; regional-focus → region; values/opportunities/cta remain; empty state is conditional on published vacancy data |

The Services overview's service-row anchors also remain literal: containerised, bulk, reefer, bonded, import-export, dangerous. These come from each service's legacyOverviewId, so the display labels "Break-bulk" and "Dangerous goods" must not silently rename bulk or dangerous. Cargo-guide navigation should retain #cargo, #route, #handling, #timing and #documentation; special-cargo material can be reached through #documentation and the service links. Record any deliberately added alias separately in the final design plan.

## Suggested handoff details

Keep the six service pages individually useful, with short core requirement sections and a deeper handover or regulatory section. Use the guide and checklist for detail rather than repeating the same general review sentence throughout the site. Maintain relevant crosslinks, particularly for cargo with several requirements.

Source links should remain beside material guidance or in a clearly connected public reading section. Keep company confirmation notes and internal evidence IDs in the research/design handoff, not the public interface. The quote form can show cargo-specific prompts after service selection only after its actual fields, upload support and validation are reviewed; this research does not add or promise form functions.

Current-vacancy empty text must be conditional on published data. The CV PDF/5 MB line should be repeated only after the application restriction is verified. Never transform a generated review vacancy, illustrative person or vehicle into a real public claim.

No additional external research, app edits or deployment are needed to make this content proposal reviewable. Required next work is editorial/layout integration into the 2026-10-02 pack, with legal labels coordinated with the legal research result.

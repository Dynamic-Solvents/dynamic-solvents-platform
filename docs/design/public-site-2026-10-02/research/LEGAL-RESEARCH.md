# South African legal content research and draft proposal

Research date: **2 October 2026 (UTC)**. Scope: public website and the data flows that its forms and sign-in links expose. **Design phase only.** This report is a research and copy proposal; it is not counsel’s opinion, a compliance certification, an approved PAIA manual, or permission to apply the copy, change consent behavior, deploy, or publish.

The six application documents and their existing review notices have not been changed by this research. Square-bracketed fields below are unresolved business facts, not publishable text. No Information Officer registration, retention period, insurance cover, certificate, customer promise, or provider approval is inferred.

## Conclusions for the design

1. Keep all six legal destinations, with a common reading layout, contents navigation, review date, draft status, and related links. Use `/legal/privacy` as the detailed processing explanation and `/legal/popia` as the short South African rights and contact notice. Keep both consistent rather than copying two conflicting policies.
2. Add careers/CVs, security identifiers, client/driver sign-in and offline driver storage to the processing disclosures. The current privacy pages mainly describe contact/quote enquiries and staff access.
3. Replace the interim PAIA guidance only after the company supplies a real section 51 manual and request owner. A generic email paragraph and a footer labelled “PAIA manual” do not provide the manual’s required contents or access route.
4. The user has chosen **essential-only** operation. There is no code evidence for optional analytics or marketing on public pages. The requested equal **Accept / Decline** popup must explain that Accept acknowledges the notice and Decline records refusal of optional technologies; both preserve essential-only operation. Neither button may grant permission for future vendors or interfere with requested sign-in.
5. Website terms should cover browsing and enquiries. Carrier obligations, cargo liability, insurance, subcontractors, claims, demurrage/detention, dangerous goods and payment need a separate reviewed transport agreement; do not create those terms through a website privacy or cookie checkbox.
6. Publication remains blocked on the responsible party’s approved legal address, Information Officer registration/contact, actual operators and transfer regions, retention/deletion operations, approved PAIA manual/process, and reviewed service liability/insurance facts. The current source records deliberately omit a public street address, which needs resolution against POPIA section 18 and PAIA section 51 requirements.

## Evidence and limits

Firecrawl’s live `firecrawl_search` and `firecrawl_scrape` tools were used as requested. Primary government/Regulator sources are preferred. LawLibrary’s consolidated Acts support readable section comparisons; they are identified as consolidated legal reference copies, not government certifications. Scrapes used `maxAge: 0`. The research date is not a claim that every relevant judgment, exemption or statutory amendment has been exhaustively checked. The Acts and guides have their own publication/version dates; an upload directory dated 2025 does not turn a 2021 guide into a new 2025 instrument.

Source records are retained in [legal/](legal/). The original official ECTA PDF produced substantial image/OCR gaps, so its section 43 wording was checked against the readable LawLibrary consolidated copy. The 2025 POPIA regulations contain OCR omissions in some telephone clauses; the unambiguous printed clauses, current Regulator hub and gazetted commencement notice are the basis used below. Before approval, the legal reviewer should check the official visual PDFs and the latest instruments. Firecrawl reported low account credits during research; no further broad collection was undertaken after the core sources were captured.

The code review is static and read-only. It shows implementation intent and stored fields, not proof of production provider configuration, delivery, scanning operation, deletion jobs, cookie headers or independent security testing. No production environment secrets or customer records were accessed. [Local code evidence](legal/local-code-evidence.md) retains line-numbered snapshots and SHA-256 hashes. Runtime cookies and edge-provider headers still need a deployed-browser inventory before publication; no live “essential cookies only” certification is made here.

### Company records used

Authority: `docs/release/client-information-pack.md`, “Response reconciliation — 8 September 2026”; the 1 October design brief/specification; the actual application legal route and form/API/storage code.

| Fact | Supported status | Copy consequence |
| --- | --- | --- |
| Dynamic Solvents (Pty) Ltd; registration 2021/480980/07 | Confirmed project evidence. The 2012 prefix in a supplied roster was explicitly treated as a typo. | Use the 2021 registration; do not substitute the roster typo. |
| Cape Town, South Africa | Approved public location; the street/banking details in a private roster are expressly not public-site content. | Do not copy them. Obtain an approved legal/contact address satisfying the notice/manual obligations. “Cape Town” alone is not assumed to satisfy them. |
| 021 873 9008; info@dynamicsolvents.co.za; WhatsApp 064 228 8544 | Approved general public channels. Hours: Monday–Saturday, 08:00–17:00 SAST. | They may appear as general assistance contacts. Confirm privacy/PAIA routing and monitored ownership before presenting the general inbox as the Information Officer’s address. |
| Director Chijioke Agina | Named owner of the Information Officer **process** in the private project record. | This does not prove designation, registration completion, a registration number or permission to publish a named officer contact. |
| South Africa and sub-Saharan Africa; cargo/route/operational review | Approved broad service scope. | Do not invent priority countries, office locations, guaranteed routes or acceptance. |
| Supabase region/owner/plan; email sender; WhatsApp provider; retention | Still requested in the company pack. | Treat as confirmation fields, even where an integration exists in source code. |
| Insurance, B-BBEE and certification documents | Verification and publication permission are still requested. | No “fully insured”, liability limit, certificate mark or general “compliant” claim is supported. |

## Current legal-page coverage

The common page status currently says **“Draft for company and legal review.”** Its body is **“Information Officer registration, retention periods, approved operators, the PAIA manual and final legal wording remain approval gates.”** That notice comes from the existing site specification and must remain visible in any design review. The documents additionally contain their own draft/approval limitations.

| Route | Existing sections inspected | Useful existing coverage | Missing or misleading if represented as final |
| --- | --- | --- | --- |
| `/legal/privacy` | Information we collect; Why we use it; Sharing and safeguards; Retention; Your choices and rights | Enquiry purpose; no transport contract from a submission; role/provider concept; purpose-limited retention caveat | Careers/CVs and decision records; security identifiers; required/optional fields and consequences; responsible party address; sources; recipients/regions; lawful grounds; actual deletion operations; regulator contact; distinction between rights requests and PAIA fees |
| `/legal/popia` | Responsible party; Purpose and information; Operators and transfers; Security and retention; Access, correction and objection; Complaints | Company/registration; explicit unconfirmed officer, operators, region and retention; rights | Applicant/client/driver subjects; collection notice detail; free objection/correction/deletion and accessible channels under 2025 regulations; current regulator details. “Please raise … with us first” must be an invitation, not a precondition to a POPIA complaint. |
| `/legal/terms` | Website use; Information and availability; Enquiries and quotations; Third-party services; Approval status | Lawful browsing; enquiry acknowledgment is not cargo acceptance; third-party links; draft status | Identity/contact/address, intellectual property/illustrative material, protected-area access scope, applicable law/dispute wording, preservation of mandatory rights, separation from approved transport terms. No liability cap or insurer promise is present. |
| `/legal/cookies` | Essential cookies only; Authenticated sessions; Analytics and marketing | Essential-only intent; future optional activation must follow a separate review | Exact storage categories, triggers, cookie names/durations, client and driver access, offline IndexedDB/CacheStorage/localStorage, external-link explanation, accessible popup/reopen behavior. “Session cookie” alone hides the installed Supabase cookie’s 400-day default maximum age. |
| `/legal/accessibility` | Commitment; Target; Report a barrier; Ongoing improvement | WCAG 2.2 AA is a target, not certification; barrier email; reduced motion | Assessment scope/date, known limitations, contact owner and alternative contact channel. No WCAG conformance claim or certificate should be added without its required evidence. |
| `/legal/paia` | How to enquire; Assessment; Manual and forms | Warns against emailing identity documents unsolicited; acknowledges prescribed process; explicitly interim | Full section 51 manual, head/IO details, record subjects/categories, processing register summary, guide, current Form 2, prescribed fees/process, decision/extension/refusal and Form 5 complaint path, manual access/update arrangements. |

## Observed information and storage flows

### Forms, notifications and records

| Flow | Code evidence and actual information | Disclosure and confirmation needed |
| --- | --- | --- |
| Contact enquiry | `app/site-components.tsx`, `app/enquiry-form.tsx`, `lib/enquiries/validation.ts`, `/api/enquiries`: name, email, optional company, enquiry type/message and required checkbox. The visible contact form has no phone field, although the shared API/schema accepts an optional phone. Honeypot and an in-memory idempotency UUID are used. | Describe current contact fields accurately. Do not say every contact submission collects a phone. Required name/email/message are service-intake requirements, not a statutory obligation to submit an enquiry. |
| Quote enquiry | Same endpoint; name, email, company, phone, service type, cargo, collection/delivery address, collection date, optional delivery deadline/notes, bonded/reefer/dangerous-goods/import-export flags and required checkbox. | Explain that required fields enable assessment; no price, booking or accepted transport contract is created by submission. Tell users to submit only relevant contact/cargo details and authority to share others’ details. |
| Abuse prevention and duplicates | `/api/enquiries` receives the first forwarded IP value and computes an HMAC; `enquiry_rate_limit_attempts` stores `ip_hash` and attempted time. `enquiries` stores payload fingerprint, UUID and created time. Raw IP is not stored in these two tables by this route. | Treat stable hashes as potentially personal/pseudonymous, not proven anonymous. The 1-hour rate-limit window is not a 1-hour deletion policy. Hosting/edge logs may separately process raw IP and device/request data; verify vendor logging. |
| Enquiry notifications | Database outbox and `scripts/send-enquiry-notifications.mjs` call Resend if configured. Destination is `info@dynamicsolvents.co.za`. Email body has enquiry kind, reference UUID and protected-inbox link, **not the applicant/client name, cargo details or message**. | State minimal notification metadata. A stored enquiry/queued notice does not prove a mailbox delivery. Confirm sender/domain, email operator and provider-side message/log retention. |
| Recruitment | PDF CV up to 5 MiB; vacancy UUID, name, email, phone, optional cover note and required checkbox. `career_applications` stores fields, random private object path, SHA-256, scan state, review stage, submitted/update times. `career_audit` records transitions. No public CV URL. | Explain suitability review and application communication, private upload, restricted review, scan processing and decision records. Do not imply an offer, background check or automatic decision process. |
| CV scanning/access | Private `career-cvs` bucket. Upload begins quarantined; a trusted local ClamAV worker downloads to a restrictive temporary file, verifies SHA-256, scans and deletes its temporary directory. Admin CV download route requires a career administrator and `scan_status === clean`. | These controls exist in code. Confirm the scanner is running, the trusted worker’s location/operator/access and incident process before asserting actual production scanning. The temporary-file cleanup is not deletion of the stored CV or application. |
| Application acknowledgment | `scripts/send-career-acknowledgements.mjs` sends via Resend to the supplied applicant email if configured. Message confirms receipt without CV/cover note attachments. | Distinguish receipt from employment selection. No blanket marketing or unrelated vacancy/talent-pool reuse is supported by the existing purpose. |
| Consent evidence | Both APIs validate `consent === true`/checked input, then return a normalized payload that omits the checkbox. Enquiry and career schemas contain no saved consent text/version/choice column. Submission timestamps/audit action exist. | If consent is the selected lawful ground, POPIA s11(2)(a) puts proof on the responsible party. A checkbox screenshot plus submission time is not a durable record of the exact notice/choice. Propose a future consent/notice record, not a current claim that it exists. Do not add a schema change in this design phase. |
| Protected access | Supabase server-side authentication and membership checks; user identity, work/client email, invitations, MFA as applicable, membership, audit/session information. Admin service clients disable session persistence. | Name staff **and clients**. Confirm role permissions, activity logs, operational contact handling and retention. Cookie preferences must not mutate account, MFA or sign-in settings. |
| Driver feature | Scoped session cookie, cached assignment/task data, report kind/time/note/stop/temperature and optional private proof in offline storage. Pending proof is cleared from a row after successful server sync; synced row metadata remains. Logout/clear removes saved task/reports and finishes remote revocation when reconnected. | Include a driver-specific layered notice and shared-device instructions. Do not describe IndexedDB as encrypted merely because it is browser-local. No automatic age-based cleanup is visible. |
| External contact/profile links | WhatsApp link and Google Drive company-profile link navigate to external services. No WhatsApp chat SDK or Drive embed was found in the inspected public code. | A clicked external service may process data under its own notice. No third-party cookies from those destinations should be invented as cookies written by this public site. Sending a WhatsApp/email enquiry is still company processing that needs a defined record/routing policy. |

### Current browser-storage inventory from code

**The following is a code inventory, not a runtime export of cookies from a production browser.** No consent-banner preference key currently exists. There is no evidence that public contact/quote forms require a cookie: their UUID and field state are in React memory. No analytics tag, ad pixel, tracking SDK, public-page `localStorage`/`sessionStorage`, or analytics preference store was found in the inspected application sources. Browser autofill/history are browser features and are not represented as company-defined storage keys.

| Name/pattern | Type, trigger and purpose | Duration/clearing visible in code | Recommended category |
| --- | --- | --- | --- |
| `sb-<project-ref>-auth-token`, possibly `.0`, `.1`, etc. chunks | First-party cookie storage set by installed Supabase SSR during sign-in/session events. Keeps authorised staff/client access. Proxy refresh matcher covers protected operations/client routes and their APIs, not general public pages. Exact project reference is environment-dependent and not invented. | Installed `@supabase/ssr` default `maxAge = 400 * 24 * 60 * 60` seconds; `path=/`, `SameSite=Lax`, `httpOnly=false`; app does not override these defaults. This is maximum cookie age, not a promise that a valid login lasts 400 days. Verify emitted Secure/domain/expiry and configured token/session policies in the deployment. | Essential authentication; only when the feature is requested/used. |
| `<auth-storage-key>-code-verifier`; `<auth-storage-key>-flow-<flowId>-code-verifier`; `<auth-storage-key>-flows-code-verifier` | PKCE verifier/index cookie storage supported by the installed Supabase SSR package, as relevant to a sign-in flow. Actual keys present depend on the flow/version. | Package removes verifier state as auth completes/sign-out; default cookie maxAge also appears in package storage. Do not invent a shorter observed lifetime. Confirm current login/reset/invitation traces. | Essential sign-in security. |
| `ds_driver_session` | First-party HttpOnly cookie set when a driver redeems the assignment link. `SameSite=Strict`; `path=/api/driver`; Secure when request is HTTPS. | `expires` comes from the server’s returned assignment/session expiry. Logout clears with `maxAge=0` and revokes the session. No universal fixed duration is supplied in the cookie route. | Essential requested driver access. |
| `ds-driver-v1` → `reports`, `settings` (`task`, `epoch`) | IndexedDB used by `/driver/` for assignment context, pending/synced reports and unsent proof so capture/retry works offline. | Successful sync sets proof to `null` but preserves row metadata. Device clear/logout clears task/reports and updates an epoch to stop stale tabs rewriting them. No timed purge is evident; browser/user removal also applies. | Essential for the explicitly requested offline driver feature; disclose separately from public browsing. |
| `ds-driver-logout` | Driver localStorage revocation marker; blocks local resumption until remote logout can finish. | Removed after successful server logout/reconnect. Persists while revocation remains pending. | Essential security/continuity. |
| `ds-driver-storage-check` | Transient driver localStorage capability probe. | Written then immediately removed at startup. | Essential offline-capability check. |
| `ds-driver-shell-v2` | CacheStorage from the `/driver/` service worker; caches only the enumerated public driver shell/scripts/styles/icon/manifest. Worker deliberately does not cache API responses or evidence. | Prior `ds-driver-shell-*` versions deleted on service-worker activation. Current cache has no fixed expiry in code; persists until replaced or user/browser removal. | Essential requested offline shell. |
| Optional analytics / marketing / advertising storage | None found in the public implementation. | None. | **No optional category/toggle is offered in the chosen essential-only design.** |

The installed Supabase default that permits a readable auth cookie must not be rewritten in copy as “all cookies are HttpOnly”. Cookie settings should be validated by engineering before final disclosure; this report proposes no auth implementation change.

### Essential-only Accept / Decline design

The source-law conclusion is limited: POPIA governs personal information processed through cookies/storage; its consent definition and sections 11, 18 and 72 apply as relevant. No inspected South African primary source establishes a GDPR/ePrivacy-style universal “Accept all cookies” banner requirement for every website, or a special statutory cookie expiry. A banner on the Regulator’s own site is not a legislative obligation. Here the popup is a requested transparent notice and recorded preference, not proof that consent is required for every essential function.

**Proposed exact popup content:**

> **Essential cookies and storage**
>
> We use essential cookies and browser storage to support secure sign-in when you use it and the driver service when requested. This public site has no analytics or advertising cookies.
>
> Accept acknowledges this notice. Decline records that you do not consent to optional technologies. Both choices keep the site essential-only, and essential functions remain available when you use them. Neither choice authorises future analytics, advertising or other optional technologies.
>
> [Read the cookie policy](/legal/cookies)

Buttons: **Accept** and **Decline**, with equal prominence, keyboard operation and visible focus. Do not label Accept “Accept all”, do not show empty/invented vendor lists or optional category toggles, and do not use a decline choice to delete auth or offline task data. Public forms’ personal-information choices remain separate.

The two-button constraint has an unavoidable meaning distinction: there are currently no optional technologies to enable; **Accept is acknowledgment, not optional-cookie opt-in**. The explanation must be present in the popup and cookie page, not hidden in a tooltip. A site-wide informational link **Cookie preferences** in the footer reopens the same notice, shows the current acknowledgment/refusal state, and allows changing it. Reopening must not change account preferences, MFA, session cookies or driver assignments.

**Future implementation proposal, not an existing key:** use a minimal first-party localStorage record named `ds-essential-notice-v1`, containing the notice version and `acknowledged` or `optional_declined`, plus a choice date only if needed to explain the stored choice. No visitor identifier, tracking calls or cross-site signal. Explain the record in the cookie inventory when implemented. A proposed policy is to retain until the user clears/replaces it or the notice materially changes; this needs approval, and is not a currently operating retention period. Both states mean optional processing remains disabled. New optional vendors require a fresh purpose/vendor/transfer review and separate unambiguous permission where that is the chosen/required lawful ground. Old Accept never migrates into marketing consent.

Do not request cookies from a vendor merely to save this choice. When storage is unavailable, retain the state only for the open page/session and keep essential-only behavior. The popup must not prevent reading legal pages or contacting the company. An accessible dialog should announce its purpose, avoid focus traps that strand users, and restore focus to the footer link when reopened. Final modality/initial-focus details need the accessibility design review.

## Supported legal obligations and excerpts

The short quotations below are excerpts, not substituted statutory text. Ellipses shorten surrounding provisions. Application conditions and exceptions remain important.

| Topic | Supported requirement and design consequence | Source and short excerpt |
| --- | --- | --- |
| Lawful grounds; consent | POPIA s11 allows several grounds. Consent is not the only ground. Identify the ground for each activity rather than making a compulsory checkbox cover all operations. If consent is used, record proof and permit withdrawal; other lawful processing may continue where separately justified. | [L01, POPIA ss1,11](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “processing is necessary to carry out actions for the conclusion or performance of a contract”; “The responsible party bears the burden of proof … consent”; “may withdraw … at any time”. The definition of consent is “any voluntary, specific and informed expression of will”. |
| Collection notice | s18 requires reasonably practicable steps to inform before direct collection, unless already known/another exception applies: information/source; party name/address; purpose; voluntary/mandatory supply and consequences; authorising law where applicable; intended foreign transfers/protection; recipients and rights/regulator details as needed for reasonable processing. Required form fields are not automatically mandated by legislation. | [L01, s18](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “the name and address of the responsible party”; “whether or not the supply … is voluntary or mandatory”; “before the information is collected”. |
| Minimisation and purpose | ss10,13,15 require adequate/relevant/non-excessive processing, defined lawful purposes and compatible further use. A quote or vacancy application is not blanket permission for marketing or a long-term CV database. CV special/children’s information needs a separate lawful assessment. | [L01, ss10,13,15,26–35](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): s10: “adequate, relevant and not excessive”; s26 lists health, race, biometrics and specified other sensitive categories. |
| Retention and recruitment decisions | s14 has a necessity standard and lawful exceptions, **not one standard CV retention period**. Decision records must be retained for a legally prescribed period or enough time to give a reasonable opportunity to request access. Delete/destroy/de-identify as soon as reasonably practicable when no longer authorised; restrict in defined cases. | [L01, s14](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “must not be retained any longer than is necessary”; “a reasonable opportunity … to request access”; “destroy or delete … or de-identify … as soon as reasonably practicable”. |
| Safeguards/operators | s19 requires appropriate reasonable technical/organisational measures, identification of foreseeable risks, safeguards, verification and updates. ss20–21 require authorised/confidential operator processing and a written operator contract ensuring s19 measures. Code access controls do not establish complete compliance. | [L01, ss19–21](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “in terms of a written contract … establishes and maintains the security measures referred to in section 19”. |
| Compromises | Operator notifies company immediately on reasonable grounds of unauthorised access/acquisition. Responsible party generally notifies Regulator and affected subjects as soon as reasonably possible after discovery, with lawful qualifications and information to take protective steps. Do **not** insert GDPR’s 72-hour deadline as POPIA’s rule. | [L01, ss21(2),22](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “must notify the responsible party immediately”; “as soon as reasonably possible after the discovery of the compromise”. |
| Foreign transfers | s72 prohibits transfer to a foreign third party unless a stated condition is met: adequately protective law/binding rules/agreement including onward transfer protection, consent, specified contract necessity, or narrow beneficial-transfer circumstances. Country names/regions and safeguard rationale require actual vendor evidence. s57(1)(d) may require prior authorisation for special/children’s information sent to a country without adequate protection. | [L01, ss57,72](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “may not transfer … unless”; adequate protection must “effectively uphold … principles … substantially similar” and address further transfers. |
| Access/correction/objection | s23 confirmation of whether personal information is held is free; copies/descriptions may have prescribed fees, if any, and identity proof is appropriate. s24 correction/deletion grounds and s11 objections are qualified rights, not unconditional deletion of every business record. | [L01, ss11,14,23–24](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “confirm, free of charge”; records “within a reasonable time”; “inaccurate, irrelevant, excessive, out of date, incomplete, misleading or obtained unlawfully”. |
| 2025 rights procedures | Amended Regulations 2/3 permit substantially similar forms and reasonably accessible means including hand, fax, post, email, SMS, WhatsApp or another expedient manner. Objections/correction/deletion requests are free. Do not reject a clear request merely for using an accessible alternative to a downloaded PDF. The printed Reg3.6 requires written action notification within 30 days **of receipt of the outcome**, not an invented universal 30-day receipt-to-decision deadline; s24 still requires action as soon as reasonably practicable. Telephone requests need a lawful recorded workflow; do not advertise it as operational before it exists. | [L02, amended Regs2–3](https://inforegulator.org.za/wp-content/uploads/2025/04/POPIA-2021-Regulations-FINAL-21-Jan-2025.pdf): “substantially similar to Form 2 free of charge and reasonably accessible”; “within thirty (30) days of receipt of the outcome”. [L03, commencement GN 6126](https://www.justice.gov.za/legislation/notices/2025/20250417-gg52523gon6126-POPIA-Regulations-Amendment.pdf): “for implementation with immediate effect” on 17 April 2025. |
| Electronic marketing | s69 covers unsolicited electronic direct marketing: consent or the qualified existing-customer exception. A consent request is only once to someone who has not previously withheld it; sender and opt-out details are required. Amended Reg6 makes clear opt-out is not consent. Transactional requested enquiry/application notices should remain transactional. | [L01, s69](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “only once in order to request the consent”; [L02, Reg6](https://inforegulator.org.za/wp-content/uploads/2025/04/POPIA-2021-Regulations-FINAL-21-Jan-2025.pdf): “opt-out shall not constitute consent”. |
| Information Officer | POPIA s55(2) requires registration before taking up POPIA responsibilities. The Regulator describes officers as appointed by virtue of their position under PAIA/POPIA, with appropriate designation/delegation. A project process-owner name does not prove completed registration. | [L01, s55](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf): “only after the responsible party has registered them”; [L09, current Regulator hub](https://inforegulator.org.za/popia/). The IO guidance is dated **1 April 2021**, despite its July 2025 upload path; Reg4 was subsequently amended in 2025. |
| PAIA manual | s51 requires contents, regular updates and availability on the website (if any), principal place of business for normal-hours inspection, copies on request for a reasonable amount, and to the Regulator **on request**. Its content includes head contacts, guide, records/subjects, other-law records and POPIA purposes/subjects/recipients/transborder flows/security summary. General small-body exemption expired at end-2021; no company-specific exemption is evidenced here. | [L04, PAIA s51](https://lawlibrary.org.za/akn/za/act/2000/2): “must make a manual available”; “must on a regular basis update”; “to the Information Regulator upon request”. [L05, official private-body template](https://inforegulator.org.za/wp-content/uploads/2020/07/PAIA-Manual-Template-Private-Body.pdf); [L06, Guide](https://inforegulator.org.za/wp-content/uploads/2020/07/PAIA-Guide-English_20210905.pdf). Do not repeat a generic claim that every private body must automatically lodge a manual or submit a universal annual return by 30 June; s83(4) concerns a Regulator-requested process. |
| Private-body access | ss50,53 generally require the record to exercise/protect a right, prescribed form with sufficient particulars/right explanation, and no applicable ground of refusal. A record category listed in the manual is not automatically public. Current official **PAIA Form2 (Reg7)** is distinct from **POPIA Form2**. | [L04, ss50,53](https://lawlibrary.org.za/akn/za/act/2000/2): “required for the exercise or protection of any rights”; [L07, current hub](https://inforegulator.org.za/paia/): “By submitting the prescribed form, known as Form 2”. |
| PAIA decisions/remedies | s56 generally requires decision as soon as reasonably possible and within 30 days of receipt/required particulars, subject to third-party process; s57 allows one extension up to another 30 days on lawful grounds/notice. s58 is deemed refusal for no timely decision. A private company does not offer the statutory public-body internal appeal. Regulator complaint route is generally Form5 within 180 days; court remedies also exist. | [L04, ss54,56–58,77A–78](https://lawlibrary.org.za/akn/za/act/2000/2); [L07, current FAQs/forms](https://inforegulator.org.za/paia/): private-body complaint “within 180 days … refused or not responded to”. Do not promise access in 30 days irrespective of exemptions, extensions or third-party requirements. |
| Website/transaction terms | ECTA s43 applies to suppliers offering goods/services by electronic transaction to consumers within Chapter VII’s scope. If applicable, identity/legal status, physical/legal-service address, contact/registration/office bearer details, service characteristics, price/payment, terms, timing, records and consumer rights must be available, plus review/correction/withdrawal before order. An enquiry-only screen is not treated as a completed purchase; legal review must assess applicability to the site’s actual offer and later electronic quotes. ECTA’s historical privacy ss50–51 were repealed by POPIA; do not use them as the current privacy basis. | [L12, ECTA ss1,41–43,50–51](https://lawlibrary.org.za/akn/za/act/2002/25/eng@2021-12-01): “supplier offering goods or services … by way of an electronic transaction”; “to review the entire electronic transaction … to correct any mistakes … to withdraw … before finally placing any order”. |
| Consumer rights/liability | Where CPA applies, s22 requires plain language; ss48–49 constrain unfair terms and require conspicuous advance notice of specified liability limitations/assumed risk/indemnities; serious/unusual-risk clauses have additional assent requirements. s51(1)(c)(i) prohibits exclusions for gross negligence. Assess CPA s5 scope for actual customers; do not assume every B2B customer is excluded or that adding “subject to law” cures an unfair clause. | [L11, CPA ss5,22,48–51](https://www.gov.za/sites/default/files/32186_467.pdf): s49: “limit in any way the risk or liability … must be drawn to the attention”; s51: “gross negligence of the supplier or any person acting for or controlled by the supplier”. |
| Accessibility claim | WCAG 2.2 is the product’s target. A Level AA claim requires applicable A/AA success criteria, full pages and complete processes; a claim, if made, has required date/scope/technology components. An attractive redesign is not certification. No specific South African statutory WCAG 2.2-AA certification duty was established in this research. | [L13, W3C WCAG 2.2 §§5.2–5.3](https://www.w3.org/TR/WCAG22/): “Conformance claims are not required”; if made, they “must include” the required information. |

## Page-by-page draft copy proposal

All proposed wording below remains in this report. Its placement in a design mockup must retain the visible draft status. When an operational assertion depends on confirmation, the review note must travel with that section. Do not remove unresolved fields by inventing values.

### Common legal reading shell

Review-only eyebrow: **Legal information — draft**.

Status text: **Draft for company and legal review. Information Officer registration, the legal contact address, operator and transfer details, retention rules, the PAIA manual and final wording still require confirmation.**

Meta row: **Prepared for review: 2 October 2026 · Effective date: [set only after approval]**.

Provide a normal anchor contents list, readable headings and related legal links. For the PAIA page, include the company manual once approved and current official forms/Guide as independent downloads. An externally linked form is not proof the company has its own manual.

### `/legal/privacy` — Privacy policy

Intro: **How Dynamic Solvents handles personal information when you contact us, request a quote, apply for a vacancy or use an authorised service.**

**1. Who handles your information**

> Dynamic Solvents (Pty) Ltd, registration number 2021/480980/07, is responsible for the personal information it decides to collect and use. Our general contact details are info@dynamicsolvents.co.za and 021 873 9008. Our privacy contact is [approved monitored privacy/Information Officer contact], and our address for this notice is [approved full legal/contact address].

Review note: verify responsible-party/operator roles for company operations and customer-supplied records. Do not publish a placeholder or assume the general mailbox is the officer contact. No completed registration claim.

**2. Information we collect and its sources**

> For contact enquiries, we collect your name, email address, optional company name, enquiry type and message. For quote requests, we also collect the business and phone details, cargo description, collection and delivery addresses, preferred dates and handling information you provide.
>
> When you apply for an advertised vacancy, we collect your name, email address, phone number, CV and any optional cover note. We keep application receipt, review-stage and security-check records. Please include only information relevant to your application and avoid unnecessary identity documents, banking, health or other sensitive details.
>
> Authorised services process account and membership details, access/security records and the operational information needed for the service. The driver feature also stores assignment details and pending reports on the device so it can work offline. The [cookie policy](/legal/cookies) describes that storage.
>
> We receive most form information from you. Where you supply another person’s details, provide only what is needed and make sure you have authority to share them. [Describe verified other sources, such as authorised business contacts or references, if actually used.] Our hosting and security services may also process request/device information. Enquiry security checks use a hashed network identifier, submission reference and fingerprint to prevent abuse and duplicates.

Review note: distinguish hosting logs from the route’s stored HMAC, and list actual further sources. Do not advertise routine identity/criminal/reference checks that do not exist.

**3. Why we use it and the applicable grounds**

> We use enquiry and quote details to assess and respond to the request. We use application details to review suitability for the named vacancy and contact you about that application. Account and technical information supports requested secure access, service operation, abuse prevention and applicable record-keeping.
>
> We process information on the lawful grounds applicable to the activity, including [approved activity-by-activity grounds: specific consent; necessary steps towards or performance of a contract; legal obligations; or necessary legitimate interests]. Where we rely on consent, you may withdraw it. Withdrawal does not make earlier lawful processing unlawful or prevent processing that has a separate lawful ground.
>
> A form submission is not cargo acceptance, a booking, a confirmed price or an employment offer. We do not use the existing enquiry or application choice as permission for unrelated marketing or future vacancies.

Review note: select/justify grounds in a processing register first. Do not publish the bracket as a list of interchangeable justifications. Current checked input is required by the API; any later choice of acknowledgment rather than consent needs its own approved behavior/copy change.

**4. Required and optional information**

> Submitting an enquiry or application is voluntary. Fields marked required are needed to handle that request or application; if you leave them out, the form cannot be submitted or we may be unable to assess or respond to it. Fields marked optional may be left blank. We do not require you to subscribe to marketing to contact us or apply for a vacancy. [Identify a particular law only where it actually requires the collection.] 

**5. Who receives it and our service providers**

> Access is limited to people who need the information for the relevant enquiry, application or authorised service. Technology providers support hosting, authentication, protected databases/file storage and transactional email. [Insert the approved providers, their role and the information they receive.] Where providers act on our behalf, they must process authorised information confidentially under appropriate written agreements.
>
> Enquiry notices sent to our team use a reference and a link to the protected inbox rather than the full form contents. Application acknowledgment messages are sent to the email address you provide. We may disclose information where legally required or where necessary to establish, exercise or defend a legal right. [Confirm any other recipients and the no-sale statement before approval.]

Review note: Supabase and Resend are implemented integration names, not a confirmed production operator approval list. Recruitment CVs also leave database storage for the trusted scanning machine. Confirm administrator access and backups. Do not let the “third-party links” terms disclaim the company’s operator obligations.

**6. Information processed outside South Africa**

> [Identify verified provider/recipient countries or regions, purposes and information involved.] Where information is sent to a foreign recipient, the company must establish an applicable POPIA section 72 condition and the protection afforded, including relevant onward-transfer safeguards. [Describe the actual approved protection rather than claiming every country or vendor is compliant.]

Review note: this is deliberately unresolved. Hosting region alone does not settle support access, subprocessors, email, backups or scanner location. Do not claim all data stays in South Africa.

**7. Safeguards**

> Access controls, private storage and security checks are used to reduce unauthorised access. [Describe the safeguards verified in the operating environment, including recruitment upload restrictions and scanning where active.] No internet service can promise complete security. If a security compromise meets POPIA’s notification requirements, the company must notify the Regulator and affected people as required by law.

Review note: do not replace this with “bank-level encryption”, “certified secure”, “fully POPIA compliant” or a 72-hour notification promise. The technical implementation is not an audit result.

**8. How long information is kept**

> Information is kept for the purpose for which it was collected and for other lawful retention needs, such as applicable legislation, a contract or a legal dispute. Application decision records must also allow a reasonable opportunity to request access where no specific period is prescribed. When information is no longer lawfully needed, it must be deleted, destroyed or de-identified, subject to lawful restrictions or holds.
>
> [Insert approved durations or precise criteria for enquiries, rejected/withdrawn and successful applications, CV files and scan records, notifications, account/security records, driver-device data and backups.]

Review note: no 6-month, 12-month, 2-year or 5-year catch-all period is supplied. No automated purge is visible for enquiries/CVs; the one-hour abuse window and temporary scanner cleanup are not database retention limits. Do not promise scheduled deletion until it is operating.

**9. Your rights and how to make a request**

> You may ask whether we hold personal information about you, request a record or description of it, ask for inaccurate or unlawfully held information to be corrected or deleted, object where POPIA permits, and withdraw consent where processing relies on it. These rights have legal qualifications; some records may need to be retained for a lawful reason. We may ask for proportionate proof of identity or authority.
>
> Contact [approved privacy route]. Confirmation of whether we hold your personal information, objections and correction/deletion requests are free of charge. Where a lawful prescribed charge applies to copies or descriptions, we will explain it before proceeding. You may use an accessible request that supplies the necessary information; the official [POPIA forms and guidance](https://inforegulator.org.za/popia/) can help. Do not send identity documents unless requested through an agreed private channel. For access to other company records under PAIA, use [PAIA access and manual](/legal/paia).

Review note: email, SMS/WhatsApp and telephone handling require a monitored routing/recording process. Do not insist on only one PDF form for POPIA objection/correction rights.

**10. Concerns and complaints**

> You are welcome to raise a concern with [approved contact]. You may also complain to South Africa’s Information Regulator through its [official complaint channels](https://inforegulator.org.za/contact-us/); you do not have to obtain our permission. The current POPIA complaint email is POPIAComplaints@inforegulator.org.za. General Regulator enquiries: enquiries@inforegulator.org.za, 010 023 5200 or 0800 017 160.

**11. Updates and linked notices**

> We will identify the effective date of an approved update and explain material changes where needed. Read the [POPIA notice](/legal/popia), [cookie policy](/legal/cookies) and [PAIA guidance](/legal/paia) for the related details. An updated notice does not turn a previous acknowledgment into consent for a new unrelated purpose.

### `/legal/popia` — POPIA privacy notice

Intro: **Your information, rights and contact options under South Africa’s Protection of Personal Information Act.** Keep the page short; link to the detailed privacy policy rather than creating a second conflicting retention/provider list.

**1. Responsible party and contact**

> Dynamic Solvents (Pty) Ltd, registration 2021/480980/07, determines the purposes and means of processing information for [confirmed activities]. Address: [approved full address]. Information Officer/privacy contact: [confirmed designation, registered officer and monitored contact]. General assistance is available at info@dynamicsolvents.co.za or 021 873 9008.

**2. Information and purposes**

> We process enquiry and quote details to respond to requests; applicant contact details and CVs to assess the named vacancy; and account, operational and security information for authorised services. Required fields are needed for the relevant request; optional fields can be left blank. The [privacy policy](/legal/privacy) explains sources, lawful grounds, recipients, foreign transfers and retention. Submitting a form does not confirm cargo acceptance or employment.

**3. Operators, transfers and safeguards**

> [Summarise the confirmed operators, countries/regions and actual safeguards consistently with the privacy policy.] Providers acting on our behalf must work under appropriate written arrangements. Neither a provider integration nor this notice is a claim of independent compliance certification.

**4. Access, correction, deletion, objection and consent**

> Ask whether we hold your personal information, request access to it, ask for correction/deletion on the grounds POPIA provides, object where applicable, or withdraw consent. Contact [approved route] and identify the information or processing concerned. We may need proportionate identity/authority verification. Confirmation, objections and correction/deletion requests are free; copies may carry a lawful prescribed fee explained in advance. Requests may use reasonably accessible means with the necessary particulars. [Official POPIA request forms](https://inforegulator.org.za/popia/) provide useful templates. For other records, see [PAIA](/legal/paia).

**5. Complaints to the Regulator**

> You can contact the company about a privacy concern and may also complain directly to the [Information Regulator](https://inforegulator.org.za/contact-us/). POPIA complaints: POPIAComplaints@inforegulator.org.za. General enquiries: enquiries@inforegulator.org.za; 010 023 5200 / 0800 017 160. The Regulator currently lists its address as Woodmead North Office Park, 54 Maxwell Drive, Woodmead, Johannesburg, 2191. Follow the Regulator’s current complaint form and instructions.

Review note: do not make contacting the company first a mandatory POPIA complaint prerequisite. This is distinct from PAIA’s request/decision and applicable appeal sequence.

### `/legal/terms` — Website terms and conditions

Intro: **Terms for using this website and sending enquiries. Transport services require separate written confirmation and applicable service terms.**

**1. Company and scope**

> This website is operated by Dynamic Solvents (Pty) Ltd, registration 2021/480980/07. General contact: info@dynamicsolvents.co.za; 021 873 9008. [Approved physical and legal-service address.] These terms explain use of the public website. A confirmed transport service is governed by its accepted quotation and applicable reviewed transport agreement.

**2. Permitted use and restricted areas**

> Use the website lawfully to obtain information and contact the company. Do not interfere with security, seek unauthorised access, impersonate someone, or submit unlawful or unnecessary personal information. Protected staff, client and driver areas are available only to authorised users under their assigned access arrangements.

**3. Website material and illustrative imagery**

> Website text and visuals explain the company’s service direction. [Confirm rights before stating ownership/licensing and permitted reuse.] Clearly identified illustrative imagery should not be treated as evidence of a particular employee, vehicle, shipment or certification. Do not reproduce protected material beyond permitted use without the rights holder’s permission.

**4. Enquiries, quote requests and service acceptance**

> Sending an enquiry or receiving an automated acknowledgment does not create a transport booking, accepted quotation, guaranteed price, cargo acceptance or delivery commitment. The company must assess the cargo, route, required equipment, handling and regulatory requirements. Rates, dates and service scope require written confirmation and the applicable transport agreement.

**5. Accuracy and availability**

> We aim to keep information useful and current, but general website information may change and is not a shipment-specific instruction. The site may be unavailable for maintenance, security or circumstances affecting its operation. Confirm material service details with the company before relying on them for a shipment.

**6. External services and links**

> External links, including WhatsApp and the hosted company profile, take you to services with their own terms and privacy practices. Review their notices when you use them. The company remains responsible for its own processing and its obligations concerning providers acting on its behalf.

**7. Privacy and browser storage**

> The [privacy policy](/legal/privacy), [POPIA notice](/legal/popia) and [cookie policy](/legal/cookies) explain information processing and essential storage. A cookie-notice acknowledgment is not acceptance of transport liability or permission for unrelated marketing.

**8. Mandatory rights and website liability**

> Nothing in these terms removes rights or remedies that applicable law does not permit the company to exclude. [Legal reviewer to approve any specifically defined website liability provisions and conspicuous notice/assent needed where applicable.]

Review note: do not add blanket “use at your own risk”, unlimited user indemnities, exclusion of all negligence, a cargo liability cap or “no liability under any circumstances”. If CPA applies, s49 notices and s51 limits require substantive review, not merely a small-print link.

**9. Law, concerns and disputes**

> [Proposed for legal review: South African law applies, subject to mandatory rights and the jurisdiction/remedies law requires.] Raise website concerns at info@dynamicsolvents.co.za. [Approve dispute route and court/arbitration wording only after review; do not require a foreign forum or invent compulsory arbitration.]

**10. Review status and updates**

> These website terms are a draft for company and legal review. The effective date and any approved changes will be stated when final terms are issued. No draft service-liability provision is incorporated into an enquiry submission by this page.

### `/legal/cookies` — Cookie and browser-storage policy

Intro: **Essential storage used for sign-in, the requested driver service and the website notice.** The title can remain “Cookie policy” for route continuity; the body should explicitly cover other browser storage.

**1. Essential-only operation**

> This public website does not use optional analytics or advertising cookies. Essential cookies support secure sign-in when you use an authorised area. The requested driver service uses essential browser storage for assignments and reports when connectivity is limited. [Add the notice-choice record only after it is implemented.] These functions are not permission for unrelated tracking.

**2. Technologies, names and duration**

> Publish an accessible table based on the verified deployment inventory: Supabase authentication/PKCE cookies, driver session cookie, driver IndexedDB, revocation/probe localStorage, driver shell cache, and the implemented notice-choice record. For each: purpose, trigger, information, first/third-party status, duration/clearing and consequence of blocking. The code inventory above is the draft source; do not publish a pretend cookie scan.

Suggested human wording for Supabase row: **“Authentication cookies (`sb-…-auth-token` and related sign-in cookies): created for authorised sign-in; exact name includes the project identifier. The installed package has a 400-day maximum cookie-age default; access validity and clearing also depend on the configured session and sign-out rules. [Verify actual deployment values.]”** Do not replace this with “expires when you close your browser”.

**3. Driver and shared-device storage**

> The driver feature keeps assignment details, queued report information and unsent proof on the device for offline use. Successful sync removes the locally queued proof, while report metadata can remain until the device is cleared. Use the driver logout/clear function when finished, particularly on a shared device, and preserve unsent evidence through the approved export process before clearing. Browser settings can also remove local storage, which may remove unsent reports. [State the approved retention/clear behavior once verified.]

**4. Accept and Decline**

> Accept acknowledges the essential-storage notice. Decline records refusal of optional technologies. Both choices keep this site essential-only; neither changes your account settings or authorises future analytics or advertising. Essential sign-in and requested driver functions remain available when you use them. Select **Cookie preferences** in the footer to reopen this notice and change its acknowledgment/refusal state.

Review note: proposed footer/storage behavior is not yet implemented. No fake optional switches. Refusal must not erase or revoke an unrelated authenticated service session.

**5. Browser controls and external destinations**

> Your browser can block or remove cookies and stored site data. Blocking authentication or clearing driver data can affect requested sign-in or offline reports. The public enquiry forms do not need a tracking cookie. Links to WhatsApp or Google Drive open another service, whose own notices apply there; those links are not embedded analytics or advertising on this site.

**6. Changes and contact**

> A new optional technology would need a fresh review and updated notice before it could be activated. Previous Accept does not grant permission for it. For a storage/privacy question, contact [approved privacy contact] or use the [privacy policy](/legal/privacy).

### `/legal/accessibility` — Accessibility statement

Intro: **Our approach to making the website usable, and how to report a barrier.**

**1. Our approach**

> We aim to make public information and forms usable with keyboards, readable labels and focus indicators, responsive text and zoom, sufficient contrast, and reduced-motion preferences. Important information and form status must remain understandable without animation.

**2. Target and review scope**

> The public website targets WCAG 2.2 Level AA. This is a design and testing target. It is not a certification or a claim that every page and external document has independently demonstrated conformance. Last documented assessment: [actual date, scope and method]. [List known limitations from the current audit, including third-party documents where appropriate.]

**3. Report a barrier or request another format**

> Email info@dynamicsolvents.co.za or call 021 873 9008. Describe the page and the barrier; include your browser or assistive technology if useful. Please avoid unnecessary sensitive information. We will [confirmed acknowledgment/investigation process] and, where reasonably possible, help you obtain the information or complete the enquiry another way.

**4. Ongoing improvement**

> Accessibility is reviewed as content and features change. [Confirm the responsible owner and review process.] Current legal drafts and downloads must also be readable and reachable by keyboard; a PDF link should have an accessible HTML explanation and assistance route.

Review note: do not invent response deadlines, independent certifications, a perfect audit result or a legal obligation specifically to certify WCAG 2.2. Apply the cookie-popup dialog review to this page too.

### `/legal/paia` — PAIA manual and access to records

**During design review the page remains “PAIA access guidance — draft”.** Only title it “PAIA manual” as an available document after the actual manual has been completed/approved and linked. The following is the page plus manual outline, not a finished section 51 manual.

**1. Purpose and the approved manual**

> The Promotion of Access to Information Act allows requests for company records where the Act’s requirements are met. For a private body, access generally requires that the record is needed to exercise or protect a right and is not subject to a lawful refusal ground. The company’s [approved PAIA manual, version/date] explains the records held and how to request them. [Accessible HTML manual and PDF download, file size/date, to be supplied.] 

Interim review copy while unavailable: **“The approved company manual is not yet available in this design. Its contact details, record categories and process are awaiting confirmation. This draft guidance does not replace the statutory manual.”** Do not label a nonexistent download “Download PAIA manual”.

**2. Head of the body and Information Officer contact**

> Company: Dynamic Solvents (Pty) Ltd, registration 2021/480980/07. Head/Information Officer: [confirmed role/name/designation/registration as applicable]. Postal address: [approved]. Street/principal business address: [approved]. Phone: [confirmed]. Fax: [confirmed number or approved “not applicable” if no fax]. Email for requests: [monitored address]. Deputy contact: [only if designated]. General assistance: info@dynamicsolvents.co.za; 021 873 9008.

Review note: these are actual s51 contact/availability inputs, not decorative directory text. Do not publish the private roster’s address without authorised resolution, or claim “Cape Town” supplies the missing address.

**3. How to use PAIA and available records**

> The Regulator’s [Guide on how to use PAIA](https://inforegulator.org.za/wp-content/uploads/2020/07/PAIA-Guide-English_20210905.pdf) explains the Act and available assistance; versions in other languages are linked from the [official PAIA page](https://inforegulator.org.za/paia/). [List approved records available without formal request.] Other listed records may require a formal request and are not automatically public.

Proposed actual-public list for company confirmation: published website service information, approved company profile, published vacancies, and approved public policies/manual. Do not include bank details, staff personal details, customer shipment records or confidential CVs as automatically available.

**4. Record subjects and categories in the manual**

> [Confirm the real records held under each subject and the other applicable legislation through which records are available.] Candidate headings from this product are company/governance; finance/tax; customer enquiries/quotes/contracts; operational instructions and cargo records; employment/recruitment; account/membership/access/security/audit records; notifications and vendor agreements. Their existence in a template does not prove the company keeps them. No one may infer access entitlement from the category list alone.

**5. Personal-information section in the manual**

> [Supply purposes; data-subject and information categories; recipient categories; planned foreign flows; and a general safeguards description, matching the approved privacy policy.] Distinguish applicants, employees/drivers, customers and operational contacts. Include provider/scanner/notification processing and retention criteria where needed to explain the actual system. The manual’s general security description must not expose access secrets or a detailed attack map.

**6. Making a formal request**

> Use the current official [PAIA Form 2 — request for access to record (Regulation 7)](https://inforegulator.org.za/wp-content/uploads/2020/07/InfoRegSA-PAIA-Form02-Reg7.pdf), directed to [approved head/Information Officer email/postal route]. Identify yourself, the record, the right to exercise or protect and why the record is needed, your preferred form of access, contact details and any authority to act for someone else. [Confirmed assistance route.] Do not send identity documents until the company requests proportionate verification through an agreed private channel.

Review note: PAIA Form 2 is not the POPIA correction/deletion Form 2. Do not use the old template’s “Form C” wording. The request process must accommodate disability/assistance as law requires and use a current prescribed form with substantially corresponding content.

**7. Fees, decision and extensions**

> Prescribed request/access fees may apply; the company must explain applicable charges and any deposit through the prescribed process. We will assess the request as soon as reasonably possible and generally notify a decision within 30 days of receiving it or the required particulars, subject to the Act’s third-party procedure. A lawful extension may add up to 30 days and must be explained by notice. Access may be refused or limited only on applicable lawful grounds, such as protected third-party information, confidentiality or legal privilege, and the decision must explain the relevant basis and challenge route.

Review note: link the current prescribed fees/official outcome **Form3** from the [Regulator hub](https://inforegulator.org.za/paia/) and complete the fee notice workflow before publication. Do not invent company fees, quote an old R50/private fee schedule from an outdated template, charge for free POPIA objection/correction requests, or promise every record within 30 days.

**8. No response, refusal and remedies**

> Failure to issue the decision within the applicable period is a deemed refusal under PAIA. You may use the applicable Regulator complaint or court process. For this private company there is no PAIA public-body internal appeal. The current [PAIA complaint Form5](https://inforegulator.org.za/wp-content/uploads/2020/07/InfoRegSA-PAIA-Form05-Reg10-1.pdf) and [official instructions](https://inforegulator.org.za/paia/) explain the generally applicable 180-day complaint period and any condonation route. PAIA complaints: PAIAComplaints@inforegulator.org.za; current contact information is on the [Regulator contact page](https://inforegulator.org.za/contact-us/).

**9. Availability and updates**

> The approved manual will be available on this website and at [actual principal place of business] for public inspection during [confirmed normal hours]. Copies will be available on request, subject to a reasonable lawful reproduction amount where applicable, and to the Information Regulator on request. The head of the company must update the manual regularly; the version and revision date will be visible.

Review note: do not invent an office where the public can inspect it or equate this with automatic regulator lodging. Add the manual owner’s update/record-request logs to the operational checklist, not as a false public completion claim.

## Separate transport terms and cargo insurance — review brief

The company pack supplies broad service/equipment descriptions, not an approved carriage contract or insurance policy. The website quote form is assessment only. A final website disclaimer cannot resolve actual carrier liability, establish customer assent to service terms, or make an insurer accept a claim.

| Transport topic needing a separate decision | Evidence to obtain and clauses to review |
| --- | --- |
| Contract formation and parties | Who acts as carrier/agent, owned/subcontracted equipment, customer authority, quotation validity, written acceptance and order of precedence. Website acknowledgment must not be represented as this acceptance. |
| Cargo declaration/packing | Commodity, value, weight/dimensions, packaging/loading responsibilities, sealing, collection/delivery handover evidence, declared dangerous/temperature-controlled/bonded status. Do not import generic “shipper liable for everything” text. |
| Liability and claims | Applicable common/statutory/regional law, liability basis and any lawful caps, exclusions, notice/claim periods, burden/evidence, loss/damage/delay and third-party responsibility. Do not invent R/kg or a claim deadline. CPA scope, fairness, advance notice and gross-negligence limits require review. |
| Insurance | Current insurer/broker, policy wording/schedule, insured entity, goods-in-transit versus carrier liability versus customer cargo insurance, sum insured/sub-limits, territory/cargo exclusions, excess, subcontractors, theft/overnight/security restrictions, reefer breakdown/spoilage and dangerous goods. Obtain written confirmation and permission for public wording. |
| Insurance communication | Proposed safe inquiry text: **“Before confirming a movement, ask us to confirm the agreed liability terms and any cargo-insurance arrangements in writing. A quote enquiry does not confirm that cargo is insured.”** Do not publish “all cargo fully insured” or guarantee compensation. |
| Cross-border/customs | Accepted territories/routes, documentation/permits, customs/bond obligations, border delays and responsibility for charges. Broad regional coverage is not a guarantee that every cargo/country is accepted. |
| Delays, storage and charges | Separate terminal storage, demurrage and detention, sources/tariffs, free-time cutoffs/time zones, weekends/holidays, collection appointments, waiting/cancellation charges and exceptional events. No blanket tariff or “no delays” promise. |
| Payment/disputes | Currency/taxes/credit/payment timing, lawful cancellation/termination, mandatory remedies and approved dispute venue. Assess ECTA/CPA application to electronic quotations/orders rather than assuming enquiry-only design ends the analysis. |

No standard association carriage terms, maritime convention, mandatory cargo-insurance scheme or certification is incorporated by assumption. Any reference to an external standard requires the company’s actual adoption and legal applicability review.

## Coverage matrix for the proposed design

“Covered” below means a proposed section exists, not that the operational fact is verified or the notice is legally signed off.

| Requirement/content | Privacy | POPIA | Terms | Cookies | Accessibility | PAIA | Confirmation owner / remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Legal company identity/registration | §1 | §1 | §1 | Link | Contact | §2 | Director confirms company/address; source registration already supported |
| Full responsible party/head address | §1 | §1 | §1 where applicable | Link | — | §2/9 | Director/legal reviewer; current public-address instruction needs resolution |
| Officer and monitored rights contact | §1/9 | §1/4 | Contact | §6 | General contact | §2/6 | IO process owner supplies designation, registration evidence and routing |
| Categories/sources incl. CVs/security/driver | §2 | §2 | Scope | §2/3 | — | §4/5 | IO + HR + engineering verify processing register |
| Specific purposes/lawful grounds | §3 | §2 | §4 | §1/4 | — | §5 | IO/legal confirms each ground and consent proof |
| Required/optional fields/consequences | §4 | §2 | §4 | — | Forms usability | Assistance | Product + IO; keep form/API field contract |
| Operators/recipients and minimal messages | §5 | §3 | §6 | Inventory | — | §5 | Director/engineering verify Supabase, Resend, hosting, scanner, email channels |
| Foreign countries/protection/onward transfers | §6 | §3 | Link | Actual vendors | — | §5 | IO + vendor owner; locations/DPAs are unconfirmed |
| Security and compromise notification | §7 | §3 | Mandatory rights | Auth/offline | — | §5 | Engineering/IO confirms operation and incident runbook; no certification claim |
| Retention, decision access opportunity, holds/deletion | §8 | Link | — | §2/3 | — | Processing summary | HR/IO/legal + engineering define real schedule, backups and cleanup |
| Access, correction, deletion, objection, withdrawal | §9 | §4 | Privacy links | Reopen notice | Alternative channels | Distinct §6 | IO operational workflow; free rights requests and proportionate identity proof |
| Current Regulator contacts/direct POPIA complaint | §10 | §5 | Mandatory remedies | Link | — | §8 | Legal/IO verifies linked current official channels |
| Essential-only Accept/Decline semantics | Link | — | §7 | §4 + popup | Dialog accessibility | — | Product/user decision confirmed; implementation still future |
| Actual cookie/storage inventory, durations/triggers | §2 | Link | Link | §2/3 | — | Security summary | Engineering runtime scan pending; static inventory complete |
| Separate transport acceptance/liability/insurance | §3 | §2 | §1/4/8 | No bundled acceptance | — | Contract record categories | Director/legal/broker; no approved policy or liability figures supplied |
| Intellectual property and illustrative imagery | — | — | §3 | — | Alt text | Public records | Content owner confirms rights; no real person/equipment claims inferred |
| Accessible target/known limits/help | Rights format | Accessible channel | Plain wording | Accessible notice | §1–4 | HTML/forms help | Accessibility owner; actual scoped assessment/date and alternatives needed |
| PAIA manual contents/Guide/automatic records | Link | Link | — | — | Accessible manual | §1–5 | Head/IO supplies real record register and approved manual |
| PAIA Form2/fees/30-day decision/extension/refusal | Link | Distinguish POPIA | — | — | Assistance | §6/7 | Head/IO implements prescribed notices/current fees; avoid obsolete FormC |
| PAIA Form5/180-day complaint/court path | Link | Distinguish complaint | — | — | Accessible help | §8 | Head/IO/legal confirms remedy wording and deadline handling |
| Version/date/status and regular updates | §11 | Common | §10 | §6 | Review scope | §9 | Director + legal owner; keep drafts until actual approval |

## Business confirmation and operational checklist

These items are the report’s blockers to final publication, not requests for additional permission to do this already-authorised design research.

- **Director/legal owner:** approve the publishable full legal/contact and principal business/inspection addresses; resolve the current instruction withholding the private roster address without copying it into the public site; confirm governing law/service terms, customer scope and publication rights.
- **Information Officer process owner:** supply actual designation and registration completion evidence, approved public officer/deputy contact and monitored routing. Complete the company section 51 manual and real record subjects/categories; publish/update it only after review. Do not invent an officer registration number.
- **IO/HR/legal:** confirm purposes and lawful grounds for enquiries/recruitment/accounts/drivers; record the exact notice/choice where consent is relied on; set justified retention/deletion/hold criteria by record class, including unsuccessful applications, CV object files, decision records, notifications, scan logs, IP hashes and backups. Confirm whether any talent-pool/reference/background/sensitive/children’s processing is actually intended; none is assumed here.
- **Provider/engineering owner:** verify the operating hosting/edge provider, Supabase project/region/subprocessors/support/backups, Resend sender/region/message retention, trusted scanner location, any WhatsApp business provider, written operator contracts and section 72 safeguards. Do not turn code integrations into approved-vendor claims.
- **Engineering/IO:** capture runtime cookies/network/storage on clean public browsing, contact/quote, applicant flow, login/reset/MFA and driver use; verify the static Supabase default against actual emitted headers. Confirm no optional scripts are loaded before or after either notice choice. Document request handling, notification queue operation, scanning, purge behavior and incident response. Do not run test submissions against real people/mailboxes to validate this design.
- **Request owner:** implement accessible POPIA requests/free correction or objection, proportionate private identity verification, PAIA Form2/current-fee notices/decision records/extensions/third-party handling and Form5 complaint information. Email/WhatsApp/SMS/telephone channels need staffing and lawful record processes, not just a published number.
- **Director/broker/legal:** obtain current cargo/carrier insurance documents, verified coverage/exclusions/territory/caps/excess and approved public wording. Review a separate transport agreement; no cargo limit, claim period or certificate is supplied by this report.
- **Accessibility/content owner:** supply an actual assessment date/scope/known limitation list; confirm barrier acknowledgment/alternative-format process, accessible PDFs/forms, and equal-button/dialog behavior. WCAG 2.2 AA remains a target until evidenced; no certification is claimed.

## Source register

Every record below was captured via Firecrawl on 2 October 2026. Quoted legislation retains its own instrument/version date. Source-hosted contact details take precedence over stale guide/template addresses.

| ID | Source, URL and status | Retained record |
| --- | --- | --- |
| L01 | [Protection of Personal Information Act 4 of 2013, official Gazette copy hosted by Regulator](https://inforegulator.org.za/wp-content/uploads/2025/08/PROTECTION-OF-PERSONAL-INFORMATION-ACT-4-OF-2013.pdf). Original Act text; August 2025 upload directory is not an amendment date. | [popia-act.md](legal/popia-act.md) |
| L02 | [Amended POPIA regulations, final version signed21 January 2025](https://inforegulator.org.za/wp-content/uploads/2025/04/POPIA-2021-Regulations-FINAL-21-Jan-2025.pdf). Some OCR clauses incomplete; see primary visual PDF. | [popia-regulations-2025.md](legal/popia-regulations-2025.md) |
| L03 | [Department of Justice GN 6126, GG 52523,17 April 2025](https://www.justice.gov.za/legislation/notices/2025/20250417-gg52523gon6126-POPIA-Regulations-Amendment.pdf). Announces amended regulations for immediate implementation and links L02. | [popia-amendment-gazette-2025.md](legal/popia-amendment-gazette-2025.md) |
| L04 | [PAIA 2 of 2000, LawLibrary consolidated reference](https://lawlibrary.org.za/akn/za/act/2000/2). Returned version 30 June 2021 incorporating POPIA manual/remedy changes. Verify latest legislative position before sign-off. | [paia-consolidated.md](legal/paia-consolidated.md) |
| L05 | [Regulator PAIA manual template for private bodies](https://inforegulator.org.za/wp-content/uploads/2020/07/PAIA-Manual-Template-Private-Body.pdf). Template dated 1 October 2021; do not copy stale FormC/old website/address blindly. | [paia-template.md](legal/paia-template.md) |
| L06 | [Regulator Guide on how to use PAIA](https://inforegulator.org.za/wp-content/uploads/2020/07/PAIA-Guide-English_20210905.pdf), listed as October 2021 Guide by current hub. Older contact address is superseded by L08. | [paia-guide.md](legal/paia-guide.md) |
| L07 | [Current Regulator PAIA hub, forms and FAQs](https://inforegulator.org.za/paia/). Metadata last modified 4 August 2026; includes current Form2, Form3 and Form5 links. | [paia-hub.md](legal/paia-hub.md) |
| L08 | [Current Regulator contact/complaint channels](https://inforegulator.org.za/contact-us/). Metadata last modified 4 July 2025; Woodmead address and POPIA/PAIA complaint emails. | [regulator-contact.md](legal/regulator-contact.md) |
| L09 | [Current Regulator POPIA hub/registration/forms/FAQs](https://inforegulator.org.za/popia/). Current hub has both older forms/guidance and newer references; apply 2025 amendments when they supersede legacy instructions. | [popia-hub.md](legal/popia-hub.md) |
| L10 | [Regulator IO/deputy guidance](https://inforegulator.org.za/wp-content/uploads/2025/07/Guidance_Note_on_Information_Officers_.pdf). Instrument is dated 1 April 2021, rehosted 2025; 2025 amended Reg4 overrides outdated additional-duty language. | [io-guidance-2025.md](legal/io-guidance-2025.md) |
| L11 | [Consumer Protection Act 68 of 2008, government Gazette copy](https://www.gov.za/sites/default/files/32186_467.pdf). OCR has repeated lines; cited ss5/22/48–51 were inspected. Applicability and any later amendment review belongs to legal sign-off. | [cpa-act.md](legal/cpa-act.md) |
| L12 | [ECTA 25 of 2002, LawLibrary consolidated version 1 December 2021](https://lawlibrary.org.za/akn/za/act/2002/25/eng@2021-12-01), including CPA/POPIA changes. [Government original PDF](https://www.gov.za/sites/default/files/gcis_document/201409/a25-02.pdf) retrieval had extraction gaps. | [ecta-consolidated.md](legal/ecta-consolidated.md); [ecta-act.md](legal/ecta-act.md) |
| L13 | [W3C WCAG 2.2 Recommendation, latest published URI](https://www.w3.org/TR/WCAG22/). Returned Recommendation dated 12 December 2024. Technical normative standard, not South African legal certification. | [wcag-22.md](legal/wcag-22.md) |

Supporting searches: [PAIA](legal/search-paia-act.json), [POPIA regulations](legal/search-popia-regulations.json), [Information Officer](legal/search-io-registration.json), [cookie query](legal/search-cookies.json), [CPA threshold source discovery](legal/search-cpa-scope.json). The cookie search did not establish an SA blanket-consent law; the Regulator site’s own WordPress cookie-banner table is website behavior, not statutory authority. Secondary legal commentary was used only to locate primary sources, not as proof of company facts or final compliance.

No app code, database records, vendor settings, messages, deployments or public documents were changed by this research.

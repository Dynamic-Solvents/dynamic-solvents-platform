# Local code evidence — 2026-10-02

Design research only. Source snapshots are code, not evidence that production providers, scanners or retention tasks are configured. No environment secrets or customer records are included.

## app/legal/[document]/page.tsx

SHA-256: `a257b0184152c6d80438bdb575b44697c425f3f83d391753b4bbf5d2cebae4e0`

```text
1: import { notFound } from "next/navigation";
2: import type { Metadata } from "next";
3: import Link from "next/link";
4: import { ArrowRight } from "@phosphor-icons/react/ssr";
5: import { PublicPage } from "../../public-site/PublicPage";
6: import { RecipeSection } from "../../public-site/Sections";
7: import { pageData, publicMetadata, type ContentSection } from "../../public-site/content";
8: 
9: type LegalDocument = { title: string; intro: string; sections: [string, string][] };
10: const privacyEmail = "info@dynamicsolvents.co.za";
11: 
12: const documents: Record<string, LegalDocument> = {
13:   privacy: { title: "Privacy policy", intro: "How personal information submitted through this website is handled.", sections: [
14:     ["Information we collect", "When you contact us or request a quote, we may collect the details you provide, including your name, contact details, company, cargo, collection and delivery information, and the content of your enquiry. Essential technical information may also be processed to keep the website and authenticated areas secure."],
15:     ["Why we use it", "We use this information to assess and respond to enquiries, prepare requested quotations, communicate about services, protect the website, and meet applicable business and legal obligations. Submitting an enquiry does not create a transport contract or guarantee cargo acceptance."],
16:     ["Sharing and safeguards", "Access is limited to authorised personnel and approved service providers that support hosting, authentication, data storage, email delivery or website operations. Providers must be assessed and governed under appropriate agreements before production use. We do not sell personal information."],
17:     ["Retention", "Information is kept only for as long as reasonably required for the purpose for which it was collected and for applicable legal, contractual or dispute requirements. The formal retention schedule is awaiting company and legal approval."],
18:     ["Your choices and rights", `You may ask about personal information held about you or request access, correction, deletion, restriction or objection where applicable. Email ${privacyEmail}; we may need to verify your identity before acting on a request.`],
19:   ] },
20:   popia: { title: "POPIA privacy notice", intro: "A notice about the processing of personal information under South African law.", sections: [
21:     ["Responsible party", "Dynamic Solvents (Pty) Ltd (registration number 2021/480980/07) is the responsible party for personal information it determines how and why to process. The Information Officer registration and approved privacy-contact designation remain production approval gates."],
22:     ["Purpose and information", "We process information supplied through enquiries, quote requests and authorised staff access for customer administration, requested services, operational communication, website security, and applicable record-keeping. We aim to collect only information reasonably needed for those purposes."],
23:     ["Operators and transfers", "Technology and communications providers may process information on our behalf for hosting, authentication, secure storage and email delivery. The approved operator list, processing agreements, hosting region and any cross-border safeguards must be confirmed before production approval."],
24:     ["Security and retention", "We use role-based access and appropriate technical and organisational safeguards. No internet service can be guaranteed completely secure. Records are retained according to purpose and applicable obligations; final retention and deletion periods await approval."],
25:     ["Access, correction and objection", `To request access, correction or deletion, or to object to processing where applicable, email ${privacyEmail}. We may ask for information needed to verify identity and locate the relevant record.`],
26:     ["Complaints", "Please raise a privacy concern with us first so it can be investigated. You may also complain to South Africa's Information Regulator through the Regulator's official channels. Final Information Officer contact details will be published after registration and legal approval."],
27:   ] },
28:   terms: { title: "Website terms and conditions", intro: "Draft terms governing use of the public website.", sections: [
29:     ["Website use", "You may use this website for lawful information and enquiry purposes. Do not attempt to interfere with its security, access restricted areas without authorisation, submit unlawful material, or misuse another person's information."],
30:     ["Information and availability", "Website content is general information and may change. Although reasonable care is taken, availability, completeness and accuracy are not guaranteed, and the website may be suspended for maintenance or security reasons."],
31:     ["Enquiries and quotations", "An enquiry, form submission or acknowledgement is not a binding quotation, cargo acceptance or service commitment. Rates, equipment, routes, timing, regulatory requirements and cargo acceptance remain subject to written operational confirmation and any applicable service agreement."],
32:     ["Third-party services", "Links and communications may rely on third-party services. Their availability and privacy practices are outside our control, and you should review their applicable terms before using them."],
33:     ["Approval status", "These draft terms require Director or legal-review approval before they are represented as the company's final terms. Approved liability, governing-law and dispute provisions remain an explicit release gate."],
34:   ] },
35:   cookies: { title: "Cookie policy", intro: "How essential browser technologies are used on this website.", sections: [
36:     ["Essential cookies only", "The website uses only cookies or equivalent browser storage that are necessary for security, authentication, session continuity and reliable form operation. These technologies are not used for advertising or behavioural profiling."],
37:     ["Authenticated sessions", "When an authorised staff member signs in, an essential session cookie may be used to keep the account authenticated and protect restricted pages. Blocking essential cookies may prevent login or other secure features from working."],
38:     ["Analytics and marketing", "No optional analytics or marketing cookies are enabled. If optional technologies are introduced later, this notice and an appropriate consent mechanism will be updated before they are activated."],
39:   ] },
40:   accessibility: { title: "Accessibility statement", intro: "Our approach to an inclusive and usable digital experience.", sections: [
41:     ["Commitment", "The website is designed to support keyboard use, visible focus, readable contrast, responsive text and zoom, descriptive labels, and reduced-motion preferences."],
42:     ["Target", "The public journeys target WCAG 2.2 Level AA. This is a product target rather than a claim that every page has completed independent conformance certification."],
43:     ["Report a barrier", `If you encounter an accessibility barrier, email ${privacyEmail} with the page, the problem and the assistive technology or browser used where relevant. We will acknowledge the report, investigate it and provide an alternative way to obtain the information where reasonably possible.`],
44:     ["Ongoing improvement", "Accessibility is reviewed as content and functionality change. Formal accessibility approval and a named accessibility owner remain release-governance items."],
45:   ] },
46:   paia: { title: "PAIA access guidance", intro: "Interim guidance for requests to access company records.", sections: [
47:     ["How to enquire", `To ask whether a record is available or how to submit a formal access request, email ${privacyEmail}. Describe the record clearly, explain the preferred form of access, and provide contact details. Do not send identity documents unless they are requested through an approved private channel.`],
48:     ["Assessment", "A request may require identity or authority verification and will be assessed under the Promotion of Access to Information Act and other applicable law. Access may be subject to the prescribed process, fees, lawful grounds for refusal, or protection of another person's information."],
49:     ["Manual and forms", "The approved PAIA manual, Information Officer details, record categories, prescribed forms and request process are awaiting company and legal approval. This page is interim guidance and is not presented as the final PAIA manual."],
50:   ] },
51: };
52: 
53: export default async function LegalPage({ params }: { params: Promise<{ document: string }> }) {
54:   const { document } = await params;
55:   const legalDocument = documents[document];
56:   if (!legalDocument) notFound();
57:   const base = pageData("legal");
58:   const readingBase = base.sections.find((section) => section.id === "reading")!;
59:   const otherBase = base.sections.find((section) => section.id === "other")!;
60:   const [first, ...rest] = legalDocument.sections;
61:   const reading: ContentSection = {
62:     ...readingBase,
63:     heading: first[0],
64:     body: [first[1]],
65:     items: rest.map(([title, body]) => ({ title, body })),
66:   };
67:   const legalRoutes = ["privacy", "terms", "popia", "cookies", "accessibility", "paia"];
68:   const otherLinks = legalRoutes.filter((key) => key !== document).map((key) => ({ label: documents[key].title, href: `/legal/${key}` }));
69:   const other: ContentSection = { ...otherBase, links: otherLinks };
70:   const page = { ...base, route: `/legal/${document}`, hero: { ...base.hero, title: legalDocument.title, intro: legalDocument.intro }, sections: [base.sections[0], reading, other] };
71:   return <PublicPage page={page} overrides={{
72:     reading: <LegalReading section={reading} page={page} />,
73:     other: <RecipeSection section={other} page={page}><div className="ps-legal-links">{otherLinks.map((link) => <Link href={link.href} key={link.href}>{link.label}<ArrowRight aria-hidden="true" /></Link>)}</div></RecipeSection>,
74:   }} />;
75: }
76: 
77: export function generateStaticParams() {
78:   return Object.keys(documents).map((document) => ({ document }));
79: }
80: 
81: export async function generateMetadata({ params }: { params: Promise<{ document: string }> }): Promise<Metadata> {
82:   const { document } = await params;
83:   const legalDocument = documents[document];
84:   if (!legalDocument) return {};
85:   const common = publicMetadata("legal");
86:   return { ...common, title: legalDocument.title, description: legalDocument.intro, openGraph: { ...common.openGraph, title: legalDocument.title, description: legalDocument.intro } };
87: }
88: 
89: function LegalReading({ section, page }: { section: ContentSection; page: ReturnType<typeof pageData> }) {
90:   const content = [
91:     { title: section.heading ?? "Legal information", body: section.body?.[0] ?? "" },
92:     ...(section.items ?? []).map((item) => ({ title: item.title ?? "Information", body: item.body ?? "" })),
93:   ];
94:   return <RecipeSection section={section} page={page}><div className="ps-legal-reading">
95:     <nav aria-label="On this page"><h2>On this page</h2>{content.map((item, index) => <a href={`#legal-${index}`} key={item.title}>{item.title}</a>)}</nav>
96:     <div className="ps-legal-copy">{content.map((item, index) => <section id={`legal-${index}`} key={item.title}><h2>{item.title}</h2><p>{item.body}</p></section>)}</div>
97:   </div></RecipeSection>;
98: }
```

## app/enquiry-form.tsx

SHA-256: `b3d12c6f8b2afef76a340706fd7eb680aebf20ef53cebd1d0c8ceecaa6b685ed`

```text
1: "use client";
2: 
3: import { ChangeEvent, FormEvent, ReactNode, useEffect, useRef, useState } from "react";
4: 
5: type FieldErrors = Record<string, string>;
6: type ApiResult = {
7:   ok?: boolean;
8:   code?: string;
9:   fieldErrors?: FieldErrors;
10: };
11: 
12: const fieldLabels: Record<string, string> = {
13:   name: "Full name",
14:   email: "Email address",
15:   company: "Company name",
16:   phone: "Phone number",
17:   enquiryType: "Enquiry type",
18:   message: "Message",
19:   consent: "Consent",
20:   serviceType: "Service type",
21:   cargo: "Cargo description",
22:   collection: "Collection address",
23:   delivery: "Delivery address",
24:   date: "Preferred collection date",
25:   deadline: "Delivery deadline",
26:   notes: "Additional information",
27:   form: "Form",
28: };
29: 
30: const errorMessages: Record<string, string> = {
31:   INVALID_ORIGIN: "We could not verify this form submission. Refresh the page and try again.",
32:   INVALID_JSON: "We could not read the form submission. Please try again.",
33:   PAYLOAD_TOO_LARGE: "Please shorten the information in the form and try again.",
34:   RATE_LIMITED: "Too many requests. Please wait before trying again.",
35:   IDEMPOTENCY_CONFLICT: "The details changed after an earlier submission. Submit again to send the updated enquiry as a new request.",
36:   SERVICE_UNAVAILABLE: "Enquiries are temporarily unavailable. Please try again later or contact us directly.",
37:   DEPENDENCY_ERROR: "We could not send your enquiry right now. Please try again or contact us directly.",
38: };
39: 
40: function isFormField(target: EventTarget | null): target is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
41:   return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
42: }
43: 
44: export function EnquiryForm({ kind, className, children }: { kind: "contact" | "quote"; className: string; children: ReactNode }) {
45:   const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
46:   const [message, setMessage] = useState("");
47:   const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
48:   const formRef = useRef<HTMLFormElement | null>(null);
49:   const idempotencyKey = useRef<string | null>(null);
50: 
51:   useEffect(() => {
52:     const form = formRef.current;
53:     if (!form) return;
54:     const controls = Array.from(form.querySelectorAll("input[name], select[name], textarea[name]")) as unknown as Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
55: 
56:     controls.forEach((control) => {
57:       const errorId = `enquiry-${kind}-${control.name}-error`;
58:       const error = fieldErrors[control.name];
59:       const describedBy = new Set((control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean));
60:       if (error) {
61:         if (!control.id) control.id = `enquiry-${kind}-${control.name}`;
62:         control.setAttribute("aria-invalid", "true");
63:         describedBy.add(errorId);
64:         control.setAttribute("aria-describedby", [...describedBy].join(" "));
65:         return;
66:       }
67: 
68:       control.removeAttribute("aria-invalid");
69:       describedBy.delete(errorId);
70:       if (describedBy.size) control.setAttribute("aria-describedby", [...describedBy].join(" "));
71:       else control.removeAttribute("aria-describedby");
72:     });
73:   }, [fieldErrors, kind]);
74: 
75:   function focusField(name: string) {
76:     const controls = formRef.current?.querySelectorAll("input[name], select[name], textarea[name]");
77:     const fields = Array.from(controls ?? []) as unknown as Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
78:     const field = fields.find((control) => control.name === name);
79:     field?.focus();
80:   }
81: 
82:   function handleInvalid(event: FormEvent<HTMLFormElement>) {
83:     const target = event.target;
84:     if (!isFormField(target) || !target.name) return;
85:     event.preventDefault();
86:     setFieldErrors((current) => ({ ...current, [target.name]: target.validationMessage }));
87:     setStatus("error");
88:     setMessage("Please correct the highlighted details before sending.");
89:   }
90: 
91:   function handleChange(event: ChangeEvent<HTMLFormElement>) {
92:     const target = event.target;
93:     if (!isFormField(target) || !target.name) return;
94:     setFieldErrors((current) => {
95:       if (!current[target.name]) return current;
96:       const next = { ...current };
97:       delete next[target.name];
98:       return next;
99:     });
100:     if (status === "error") {
101:       setStatus("idle");
102:       setMessage("");
103:     }
104:   }
105: 
106:   async function submit(event: FormEvent<HTMLFormElement>) {
107:     event.preventDefault();
108:     const form = event.currentTarget;
109:     setStatus("sending");
110:     setMessage("");
111:     setFieldErrors({});
112:     const entries = Object.fromEntries(new FormData(form));
113:     const payload = {
114:       ...entries,
115:       kind,
116:       idempotencyKey: idempotencyKey.current ??= crypto.randomUUID(),
117:       bonded: entries.bonded === "on",
118:       reefer: entries.reefer === "on",
119:       dangerousGoods: entries.dangerousGoods === "on",
120:       importExport: entries.importExport === "on",
121:       consent: entries.consent === "on",
122:     };
123: 
124:     try {
125:       const response = await fetch("/api/enquiries", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
126:       const result = await response.json() as ApiResult;
127:       if (!response.ok || result.ok !== true) {
128:         if (result.code === "VALIDATION_ERROR") {
129:           setFieldErrors(result.fieldErrors ?? { form: "Please check your details and try again." });
130:           setStatus("error");
131:           setMessage("Please correct the highlighted details before sending.");
132:           return;
133:         }
134:         if (result.code === "IDEMPOTENCY_CONFLICT") idempotencyKey.current = null;
135:         setStatus("error");
136:         setMessage(errorMessages[result.code ?? ""] ?? "We could not send your enquiry right now. Please try again or contact us directly.");
137:         return;
138:       }
139: 
140:       form.reset();
141:       idempotencyKey.current = null;
142:       setStatus("success");
143:       setMessage("Thank you. Your enquiry has been received and our team will respond as soon as possible.");
144:     } catch {
145:       setStatus("error");
146:       setMessage("We could not send your enquiry right now. Please try again or contact us directly.");
147:     }
148:   }
149: 
150:   const errorEntries = Object.entries(fieldErrors);
151:   return <form ref={formRef} className={className} onSubmit={submit} onInvalid={handleInvalid} onChange={handleChange} aria-busy={status === "sending"} data-no-motion="">
152:     <label className="form-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
153:     {errorEntries.length > 0 && <div className="form-errors" role="alert" aria-labelledby={`enquiry-${kind}-errors-title`}>
154:       <strong id={`enquiry-${kind}-errors-title`}>Please check these details:</strong>
155:       <ul>{errorEntries.map(([name, error]) => <li key={name} id={`enquiry-${kind}-${name}-error`}>
156:         <button type="button" onClick={() => focusField(name)}>{fieldLabels[name] ?? "Form"}: {error}</button>
157:       </li>)}</ul>
158:     </div>}
159:     {children}
160:     <button className="ps-button ps-button-primary submit-button" type="submit" disabled={status === "sending"}>
161:       {status === "sending" ? "Sending…" : "Send enquiry"}
162:     </button>
163:     <p className={`form-status ${status}`} role="status" aria-live="polite">{message}</p>
164:   </form>;
165: }
```

## app/site-components.tsx

SHA-256: `2d795abd72a1cc1fb9d5e2a89a3f39598365d67d15c89e9fb378acaad55a1b46`

```text
1: "use client";
2: 
3: import Image from "./site-image";
4: import Link from "next/link";
5: import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
6: import { usePathname } from "next/navigation";
7: import { EnquiryForm } from "./enquiry-form";
8: import {
9:   ArrowRight, Buildings, CalendarBlank, CaretDown, Check, ClipboardText, DownloadSimple,
10:   EnvelopeSimple, FileText, GlobeHemisphereEast, List, MapPin, Package, Phone,
11:   ShieldCheck, Snowflake, Truck, Warning, X, UserCircle,
12: } from "@phosphor-icons/react";
13: import { publicControls, publicFacts, publicFooter, publicNavigation, type MenuLink } from "./public-site/navigation";
14: 
15: type HeaderProps = { overlayForHomeHero?: boolean; theme?: "light" | "dark"; mobileTheme?: "light" | "home" };
16: type GroupLink = MenuLink & { description?: string };
17: type MenuColumn = { label: string; links: GroupLink[] };
18: type NavigationShape = {
19:   company: GroupLink[];
20:   services: { overview: GroupLink; groups: MenuColumn[]; support: GroupLink[] };
21:   resources: { overview: GroupLink; groups: MenuColumn[] };
22:   coverage: GroupLink; contact: GroupLink; login: GroupLink; primary: GroupLink;
23: };
24: const nav = publicNavigation as unknown as NavigationShape;
25: const footer = publicFooter as unknown as { summary: string; company: MenuLink[]; explore: MenuLink[]; resources: MenuLink[]; legal: MenuLink[]; copyright: string };
26: const facts = publicFacts as unknown as { company: string; location: string; telephone: string; telephoneHref: string; email: string; emailHref: string; whatsapp: string; whatsappHref: string; hours: string };
27: const controls = publicControls as unknown as { narrowQuoteLabel: string };
28: 
29: function SiteLink({ entry, onClick, className, children }: { entry: MenuLink; onClick?: () => void; className?: string; children?: ReactNode }) {
30:   const content = children ?? entry.label;
31:   return entry.href.startsWith("http") || entry.href.startsWith("mailto:") || entry.href.startsWith("tel:")
32:     ? <a href={entry.href} onClick={onClick} className={className} target={entry.href.startsWith("http") ? "_blank" : undefined} rel={entry.href.startsWith("http") ? "noreferrer" : undefined}>{content}</a>
33:     : <Link href={entry.href} onClick={onClick} className={className}>{content}</Link>;
34: }
35: 
36: function MenuPanel({ overview, groups, support, onNavigate }: { overview: GroupLink; groups: MenuColumn[]; support?: GroupLink[]; onNavigate: () => void }) {
37:   return <div className="ps-menu-position"><div className="ps-menu-panel" role="region" aria-label={overview.label + " links"}>
38:     <SiteLink entry={overview} onClick={onNavigate} className="ps-menu-overview"><FileText aria-hidden="true" /><span><strong>{overview.label}</strong><small>{overview.description}</small></span><ArrowRight aria-hidden="true" /></SiteLink>
39:     <div className="ps-menu-columns">{groups.map((group) => <div key={group.label} className="ps-menu-column">
40:       <h3>{group.label}</h3>
41:       {group.links.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={onNavigate} className="ps-menu-entry"><span><strong>{entry.label}</strong>{entry.description && <small>{entry.description}</small>}</span><ArrowRight aria-hidden="true" /></SiteLink>)}
42:     </div>)}</div>
43:     {support && <div className="ps-menu-support">{support.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={onNavigate} className="ps-menu-entry"><span><strong>{entry.label}</strong></span><ArrowRight aria-hidden="true" /></SiteLink>)}</div>}
44:   </div></div>;
45: }
46: 
47: function SimpleMenuPanel({ links, label, onNavigate }: { links: GroupLink[]; label: string; onNavigate: () => void }) {
48:   return <div className="ps-menu-position"><div className="ps-menu-panel ps-company-panel" role="region" aria-label={label + " links"}>
49:     {links.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={onNavigate} className="ps-menu-entry"><span><strong>{entry.label}</strong></span><ArrowRight aria-hidden="true" /></SiteLink>)}
50:   </div></div>;
51: }
52: 
53: export function SiteHeader({ overlayForHomeHero = false, theme, mobileTheme }: HeaderProps) {
54:   const pathname = usePathname();
55:   const headerRef = useRef<HTMLElement | null>(null);
56:   const activeTheme = theme ?? "light";
57:   const compactTheme = mobileTheme ?? (overlayForHomeHero ? "home" : "light");
58: 
59:   function closeAll() {
60:     headerRef.current?.querySelectorAll("details[open]").forEach((element) => { (element as HTMLDetailsElement).open = false; });
61:   }
62:   function closeSummaryFocus(event: ReactKeyboardEvent<HTMLElement>) {
63:     if (event.key !== "Escape") return;
64:     const details = (event.target as HTMLElement).closest("details");
65:     if (!details?.open) return;
66:     event.preventDefault();
67:     const shouldReturn = details.contains(document.activeElement);
68:     details.open = false;
69:     if (shouldReturn) details.querySelector("summary")?.focus();
70:   }
71: 
72:   useEffect(() => {
73:     const header = headerRef.current;
74:     if (!header) return;
75:     closeAll();
76:     header.classList.add("ps-header-enhanced");
77:     const onScroll = () => header.classList.toggle("ps-header-scrolled", window.scrollY >= 48);
78:     const onPointer = (event: PointerEvent) => { if (!header.contains(event.target as Node)) closeAll(); };
79:     const onFocusOut = (event: FocusEvent) => {
80:       const details = (event.target as HTMLElement | null)?.closest("details");
81:       const next = event.relatedTarget as Node | null;
82:       if (details?.open && (!next || !details.contains(next))) details.open = false;
83:     };
84:     const onKey = (event: globalThis.KeyboardEvent) => {
85:       if (event.key !== "Escape") return;
86:       const details = (event.target as HTMLElement | null)?.closest("details");
87:       if (!details?.open) return;
88:       const restore = details.contains(document.activeElement);
89:       details.open = false;
90:       if (restore) details.querySelector("summary")?.focus();
91:     };
92:     onScroll();
93:     window.addEventListener("scroll", onScroll, { passive: true });
94:     document.addEventListener("pointerdown", onPointer);
95:     header.addEventListener("focusout", onFocusOut);
96:     header.addEventListener("keydown", onKey);
97:     return () => {
98:       window.removeEventListener("scroll", onScroll);
99:       document.removeEventListener("pointerdown", onPointer);
100:       header.removeEventListener("focusout", onFocusOut);
101:       header.removeEventListener("keydown", onKey);
102:       header.classList.remove("ps-header-enhanced", "ps-header-scrolled");
103:     };
104:   }, [pathname]);
105: 
106:   return <header ref={headerRef} className={"ps-header ps-header--" + activeTheme} data-hero-theme={activeTheme} data-mobile-theme={compactTheme}>
107:     <div className="ps-header-inner ps-shell">
108:       <Link href="/" className="ps-brand" aria-label="Dynamic Solvents home" onClick={closeAll}><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" priority /></Link>
109:       <nav className="ps-desktop-nav" aria-label="Primary navigation">
110:         <details name="public-desktop-menu" className="ps-nav-disclosure" data-motion-menu onKeyDown={closeSummaryFocus}><summary aria-controls="ps-company-menu">Company <CaretDown aria-hidden="true" /></summary><div id="ps-company-menu"><SimpleMenuPanel label="Company" links={nav.company} onNavigate={closeAll} /></div></details>
111:         <details name="public-desktop-menu" className="ps-nav-disclosure" data-motion-menu onKeyDown={closeSummaryFocus}><summary aria-controls="ps-services-menu">Services <CaretDown aria-hidden="true" /></summary><div id="ps-services-menu"><MenuPanel overview={nav.services.overview} groups={nav.services.groups} support={nav.services.support} onNavigate={closeAll} /></div></details>
112:         <SiteLink entry={nav.coverage} onClick={closeAll} />
113:         <details name="public-desktop-menu" className="ps-nav-disclosure" data-motion-menu onKeyDown={closeSummaryFocus}><summary aria-controls="ps-resources-menu">Resources <CaretDown aria-hidden="true" /></summary><div id="ps-resources-menu"><MenuPanel overview={nav.resources.overview} groups={nav.resources.groups} onNavigate={closeAll} /></div></details>
114:         <SiteLink entry={nav.contact} onClick={closeAll} />
115:       </nav>
116:       <Link className="ps-login-link" href={nav.login.href} onClick={closeAll}><UserCircle aria-hidden="true" />{nav.login.label}</Link>
117:       <Link className="ps-button ps-button-primary ps-header-quote" href={nav.primary.href} onClick={closeAll} data-narrow-label={controls.narrowQuoteLabel}>{nav.primary.label}</Link>
118:       <details className="ps-mobile-menu" data-motion-menu onKeyDown={closeSummaryFocus}>
119:         <summary aria-label="Navigation menu"><span className="ps-mobile-menu-label">Menu</span><List className="ps-menu-open-icon" aria-hidden="true" /><X className="ps-menu-close-icon" aria-hidden="true" /></summary>
120:         <div className="ps-mobile-menu-panel">
121:           <details name="public-mobile-group" data-motion-menu><summary>Company <CaretDown aria-hidden="true" /></summary><div className="ps-mobile-submenu">{nav.company.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}</div></details>
122:           <details name="public-mobile-group" data-motion-menu><summary>Services <CaretDown aria-hidden="true" /></summary><div className="ps-mobile-submenu"><SiteLink entry={nav.services.overview} onClick={closeAll} />{nav.services.groups.flatMap((group) => group.links).map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}{nav.services.support.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}</div></details>
123:           <details name="public-mobile-group" data-motion-menu><summary>Resources <CaretDown aria-hidden="true" /></summary><div className="ps-mobile-submenu"><SiteLink entry={nav.resources.overview} onClick={closeAll} />{nav.resources.groups.flatMap((group) => group.links).map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}</div></details>
124:           <SiteLink entry={nav.coverage} onClick={closeAll} />
125:           <SiteLink entry={nav.contact} onClick={closeAll} />
126:           <SiteLink entry={nav.login} onClick={closeAll} />
127:           <Link className="ps-button ps-button-primary" href={nav.primary.href} onClick={closeAll}>{nav.primary.label}</Link>
128:         </div>
129:       </details>
130:     </div>
131:   </header>;
132: }
133: 
134: function FooterGroup({ title, links }: { title: string; links: MenuLink[] }) {
135:   return <nav className="ps-footer-group" aria-label={title}><h3>{title}</h3>{links.map((entry) => <SiteLink key={entry.href} entry={entry} />)}</nav>;
136: }
137: export function SiteFooter() {
138:   return <footer className="ps-footer">
139:     <div className="ps-footer-main ps-shell">
140:       <div className="ps-footer-brand"><Link href="/" aria-label="Dynamic Solvents home"><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" /></Link><p>{footer.summary}</p><strong>{facts.company}</strong></div>
141:       <FooterGroup title="Company" links={footer.company} />
142:       <FooterGroup title="Explore" links={footer.explore} />
143:       <FooterGroup title="Resources" links={footer.resources} />
144:       <div className="ps-footer-group ps-footer-contact"><h3>Contact</h3><span><MapPin aria-hidden="true" />{facts.location}</span><a href={facts.telephoneHref}><Phone aria-hidden="true" />{facts.telephone}</a><a href={facts.emailHref}><EnvelopeSimple aria-hidden="true" />{facts.email}</a><a href={facts.whatsappHref} target="_blank" rel="noreferrer"><Phone aria-hidden="true" />WhatsApp: {facts.whatsapp}</a><span><CalendarBlank aria-hidden="true" />{facts.hours}</span></div>
145:     </div>
146:     <div className="ps-footer-bottom ps-shell"><span>{footer.copyright}</span><nav aria-label="Legal information">{footer.legal.map((entry) => <SiteLink key={entry.href} entry={entry} />)}</nav></div>
147:   </footer>;
148: }
149: 
150: export function PageHero({ eyebrow, title, body, action = true }: { eyebrow: string; title: string; body: string; action?: boolean }) {
151:   return <section className="ps-hero ps-hero--ivory"><div className="ps-shell ps-hero-content"><p className="ps-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="ps-hero-intro">{body}</p>{action && <Link className="ps-button ps-button-primary" href="/request-a-quote">Request a quote <ArrowRight aria-hidden="true" /></Link>}</div></section>;
152: }
153: 
154: export function ContactForm() {
155:   return <EnquiryForm className="ps-enquiry-form ps-contact-form" kind="contact">
156:     <div className="ps-form-field"><label htmlFor="contact-name">Full name <span>*</span></label><input id="contact-name" name="name" autoComplete="name" required /></div>
157:     <div className="ps-form-field"><label htmlFor="contact-email">Email address <span>*</span></label><input id="contact-email" name="email" type="email" autoComplete="email" required /></div>
158:     <div className="ps-form-field"><label htmlFor="contact-company">Company</label><input id="contact-company" name="company" autoComplete="organization" /></div>
159:     <div className="ps-form-field"><label htmlFor="contact-enquiry-type">Enquiry type</label><select id="contact-enquiry-type" name="enquiryType" defaultValue="General enquiry">{["General enquiry", "Compliance documents", "Careers", "Partnership"].map((value) => <option key={value}>{value}</option>)}</select></div>
160:     <div className="ps-form-field"><label htmlFor="contact-message">Message <span>*</span></label><textarea id="contact-message" name="message" minLength={10} maxLength={4000} rows={6} required /></div>
161:     <label className="ps-consent"><input type="checkbox" name="consent" required /><span>I agree that these details may be used to respond to my enquiry. <b>*</b></span></label>
162:   </EnquiryForm>;
163: }
164: 
165: export function QuoteForm() {
166:   const services = [
167:     ["Containerised delivery", "Containerised delivery"], ["Break-bulk & consolidation", "Bulk load delivery"],
168:     ["Reefer container", "Reefer container"], ["Bonded cargo", "Bonded cargo"],
169:     ["Dangerous goods", "Dangerous goods"], ["Import / export container", "Import / export container"],
170:   ];
171:   return <EnquiryForm className="ps-enquiry-form ps-quote-form" kind="quote">
172:     <fieldset><legend><span>1.</span>Contact details</legend><div className="ps-field-grid">
173:       <div className="ps-form-field"><label htmlFor="quote-name">Full name <b>*</b></label><input id="quote-name" name="name" autoComplete="name" required /></div>
174:       <div className="ps-form-field"><label htmlFor="quote-company">Company name <b>*</b></label><input id="quote-company" name="company" autoComplete="organization" required /></div>
175:       <div className="ps-form-field"><label htmlFor="quote-email">Email address <b>*</b></label><input id="quote-email" type="email" name="email" autoComplete="email" required /></div>
176:       <div className="ps-form-field"><label htmlFor="quote-phone">Phone number <b>*</b></label><input id="quote-phone" type="tel" name="phone" autoComplete="tel" required /></div>
177:     </div></fieldset>
178:     <fieldset><legend><span>2.</span>Cargo and route</legend><div className="ps-field-grid">
179:       <div className="ps-form-field"><label htmlFor="quote-service">Service type <b>*</b></label><select id="quote-service" name="serviceType" defaultValue="" required><option value="" disabled>Select a service type</option>{services.map(([label, value]) => <option key={value} value={value}>{label}</option>)}</select></div>
180:       <div className="ps-form-field"><label htmlFor="quote-cargo">Cargo description <b>*</b></label><input id="quote-cargo" name="cargo" required aria-describedby="quote-cargo-help" /><small id="quote-cargo-help">Include quantity, packaging, dimensions and weight.</small></div>
181:       <div className="ps-form-field"><label htmlFor="quote-collection">Collection address <b>*</b></label><input id="quote-collection" name="collection" required aria-describedby="quote-collection-help" /><small id="quote-collection-help">Include the country and exact collection location.</small></div>
182:       <div className="ps-form-field"><label htmlFor="quote-delivery">Delivery address <b>*</b></label><input id="quote-delivery" name="delivery" required aria-describedby="quote-delivery-help" /><small id="quote-delivery-help">Include the country and exact delivery location.</small></div>
183:       <div className="ps-form-field"><label htmlFor="quote-date">Preferred collection date <b>*</b></label><input id="quote-date" type="date" name="date" required /></div>
184:       <div className="ps-form-field"><label htmlFor="quote-deadline">Delivery deadline <small>(optional)</small></label><input id="quote-deadline" type="date" name="deadline" /></div>
185:     </div></fieldset>
186:     <fieldset><legend><span>3.</span>Handling requirements</legend>
187:       <div className="ps-check-grid">{[["Bonded cargo", "bonded"], ["Reefer / temperature control", "reefer"], ["Dangerous goods", "dangerousGoods"], ["Import / export movement", "importExport"]].map(([label, name]) => <label key={name}><input type="checkbox" name={name} /><span>{label}</span></label>)}</div>
188:       <div className="ps-form-field"><label htmlFor="quote-notes">Additional information <small>(optional)</small></label><textarea id="quote-notes" name="notes" rows={4} aria-describedby="quote-notes-help" /><small id="quote-notes-help">Tell us about access, timing, documentation or special handling needs.</small></div>
189:     </fieldset>
190:     <label className="ps-consent"><input type="checkbox" name="consent" required /><span>I agree that these details may be used to respond to my enquiry. <b>*</b></span></label>
191:   </EnquiryForm>;
192: }
193: 
194: export function FinalCta() {
195:   return <section className="ps-cta-band ps-cta-light"><div className="ps-shell ps-cta-inner"><div><p className="ps-eyebrow">Prepare your quote</p><h2>Share your cargo requirements.</h2></div><Link className="ps-button ps-button-primary" href="/request-a-quote">Request a quote <ArrowRight aria-hidden="true" /></Link></div></section>;
196: }
197: 
198: export { ArrowRight, Buildings, Check, ClipboardText, DownloadSimple, EnvelopeSimple, FileText, GlobeHemisphereEast, MapPin, Package, Phone, ShieldCheck, Snowflake, Truck, Warning, CalendarBlank, CaretDown, UserCircle, List, X };
```

## app/api/enquiries/route.ts

SHA-256: `837a7b67e55dbffe87400c0e5af1feb5ea4dd34b0bea6bc3508968b9689e41a1`

```text
1: import { NextResponse } from "next/server";
2: import { fingerprintEnquiry, hmacSha256Hex } from "@/lib/enquiries/fingerprint";
3: import { createEnquiryNotification } from "@/lib/enquiries/notification";
4: import { readLimitedJson } from "@/lib/enquiries/read-limited-json";
5: import { parseEnquiry } from "@/lib/enquiries/validation";
6: 
7: type FailureCode = "INVALID_ORIGIN" | "PAYLOAD_TOO_LARGE" | "INVALID_JSON" | "SERVICE_UNAVAILABLE" | "DEPENDENCY_ERROR" | "RATE_LIMITED" | "IDEMPOTENCY_CONFLICT";
8: 
9: function failure(code: FailureCode, status: number) {
10:   return NextResponse.json({ ok: false, code }, { status });
11: }
12: 
13: export async function POST(request: Request) {
14:   const origin = request.headers.get("origin");
15:   if (origin && origin !== new URL(request.url).origin) return failure("INVALID_ORIGIN", 403);
16: 
17:   const body = await readLimitedJson(request, 16_384);
18:   if (!body.ok) return body.reason === "too_large" ? failure("PAYLOAD_TOO_LARGE", 413) : failure("INVALID_JSON", 400);
19: 
20:   const parsed = parseEnquiry(body.value);
21:   if (!parsed.ok && "bot" in parsed) return NextResponse.json({ ok: true }, { status: 202 });
22:   if (!parsed.ok) {
23:     return NextResponse.json({ ok: false, code: "VALIDATION_ERROR", fieldErrors: parsed.fieldErrors }, { status: 400 });
24:   }
25: 
26:   const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
27:   const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
28:   const hashSecret = process.env.ENQUIRY_HASH_SECRET;
29:   if (!url || !serviceKey || !hashSecret) return failure("SERVICE_UNAVAILABLE", 503);
30: 
31:   try {
32:     const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
33:     const ipHash = await hmacSha256Hex(hashSecret, forwarded);
34:     const payloadFingerprint = await fingerprintEnquiry(parsed.value, hashSecret);
35:     const notification = createEnquiryNotification(parsed.value.idempotencyKey);
36:     const response = await fetch(`${url}/rest/v1/rpc/submit_public_enquiry`, {
37:       method: "POST",
38:       headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, "content-type": "application/json" },
39:       body: JSON.stringify({
40:         p_enquiry: parsed.value,
41:         p_ip_hash: ipHash,
42:         p_payload_fingerprint: payloadFingerprint,
43:         p_notification: notification,
44:       }),
45:       cache: "no-store",
46:     });
47:     if (!response.ok) return failure("DEPENDENCY_ERROR", 502);
48:     const result = await response.json() as {
49:       rate_limited?: boolean;
50:       idempotency_conflict?: boolean;
51:       enquiry_id?: string;
52:     };
53:     if (result.rate_limited) return failure("RATE_LIMITED", 429);
54:     if (result.idempotency_conflict) return failure("IDEMPOTENCY_CONFLICT", 409);
55:     if (typeof result.enquiry_id !== "string" || !result.enquiry_id) return failure("DEPENDENCY_ERROR", 502);
56:     return NextResponse.json({ ok: true, enquiryId: result.enquiry_id, status: "queued" }, { status: 201 });
57:   } catch {
58:     return failure("DEPENDENCY_ERROR", 502);
59:   }
60: }
```

## lib/enquiries/validation.ts

SHA-256: `d0042016d41474c1e63b14191691b00c69d4a85b31900c945642c417484b15d1`

```text
1: export type EnquiryKind = "contact" | "quote";
2: 
3: export type ValidEnquiry = {
4:   kind: EnquiryKind;
5:   idempotencyKey: string;
6:   name: string;
7:   email: string;
8:   company: string | null;
9:   phone: string | null;
10:   subject: string;
11:   message: string;
12:   details: Record<string, string | boolean>;
13: };
14: 
15: export type EnquiryFieldErrors = Record<string, string>;
16: 
17: export type ParseResult =
18:   | { ok: true; value: ValidEnquiry }
19:   | { ok: false; fieldErrors: EnquiryFieldErrors }
20:   | { ok: false; bot: true };
21: 
22: const rawText = (value: unknown) => typeof value === "string" ? value.trim() : "";
23: const text = (value: unknown, max: number) => rawText(value).slice(0, max);
24: const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
25: const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
26: const acceptedConsent = (value: unknown) => value === true || value === "on";
27: 
28: export function parseEnquiry(input: unknown): ParseResult {
29:   if (!input || typeof input !== "object" || Array.isArray(input)) return invalid({ form: "Please refresh the page and try again." });
30:   const source = input as Record<string, unknown>;
31:   if (rawText(source.website)) return { ok: false, bot: true };
32: 
33:   const errors: EnquiryFieldErrors = {};
34:   const kind = source.kind === "contact" || source.kind === "quote" ? source.kind : null;
35:   const idempotencyKey = text(source.idempotencyKey, 36);
36:   const name = rawText(source.name);
37:   const email = rawText(source.email).toLowerCase();
38:   const companyInput = rawText(source.company);
39:   const phoneInput = rawText(source.phone);
40:   const company = companyInput.slice(0, 160) || null;
41:   const phone = phoneInput.slice(0, 40) || null;
42: 
43:   if (!kind || !uuidPattern.test(idempotencyKey)) errors.form = "Please refresh the page and try again.";
44:   if (name.length < 2) errors.name = "Enter your full name.";
45:   else if (name.length > 120) errors.name = "Keep your name under 120 characters.";
46:   if (!emailPattern.test(email) || email.length > 254) errors.email = "Enter a valid email address.";
47:   if (!acceptedConsent(source.consent)) errors.consent = "Please agree before sending your enquiry.";
48: 
49:   if (kind === "quote") {
50:     if (!companyInput) errors.company = "Enter your company name.";
51:     else if (companyInput.length > 160) errors.company = "Keep your company name under 160 characters.";
52:     if (!phoneInput) errors.phone = "Enter your phone number.";
53:     else if (phoneInput.length > 40) errors.phone = "Keep your phone number under 40 characters.";
54:   } else if (companyInput.length > 160) {
55:     errors.company = "Keep your company name under 160 characters.";
56:   }
57:   if (phoneInput.length > 40) errors.phone = "Keep your phone number under 40 characters.";
58: 
59:   if (!kind) return invalid(errors);
60: 
61:   if (kind === "contact") {
62:     const subject = text(source.enquiryType, 80) || "General enquiry";
63:     const message = rawText(source.message);
64:     if (message.length < 10) errors.message = "Enter at least 10 characters.";
65:     else if (message.length > 4000) errors.message = "Keep your message under 4,000 characters.";
66:     if (Object.keys(errors).length) return invalid(errors);
67:     return {
68:       ok: true,
69:       value: {
70:         kind,
71:         idempotencyKey,
72:         name: name.slice(0, 120),
73:         email,
74:         company,
75:         phone,
76:         subject,
77:         message,
78:         details: {},
79:       },
80:     };
81:   }
82: 
83:   const required = ["serviceType", "cargo", "collection", "delivery", "date"] as const;
84:   const quoteFieldErrors: Record<(typeof required)[number], string> = {
85:     serviceType: "Choose a service type.",
86:     cargo: "Enter a cargo description.",
87:     collection: "Enter a collection address.",
88:     delivery: "Enter a delivery address.",
89:     date: "Choose a preferred collection date.",
90:   };
91:   for (const field of required) {
92:     const value = rawText(source[field]);
93:     if (value.length < 2) errors[field] = quoteFieldErrors[field];
94:     else if (value.length > 500) errors[field] = "Keep this detail under 500 characters.";
95:   }
96:   const notes = rawText(source.notes);
97:   if (notes.length > 4000) errors.notes = "Keep additional information under 4,000 characters.";
98:   if (Object.keys(errors).length) return invalid(errors);
99: 
100:   const details = Object.fromEntries([
101:     ...required.map((field) => [field, text(source[field], 500)]),
102:     ["deadline", text(source.deadline, 20)],
103:     ["bonded", source.bonded === true],
104:     ["reefer", source.reefer === true],
105:     ["dangerousGoods", source.dangerousGoods === true],
106:     ["importExport", source.importExport === true],
107:   ]);
108:   return {
109:     ok: true,
110:     value: {
111:       kind,
112:       idempotencyKey,
113:       name: name.slice(0, 120),
114:       email,
115:       company,
116:       phone,
117:       subject: `Quote request: ${details.serviceType}`,
118:       message: notes || "No additional information supplied.",
119:       details,
120:     },
121:   };
122: }
123: 
124: function invalid(fieldErrors: EnquiryFieldErrors): ParseResult {
125:   return { ok: false, fieldErrors };
126: }
127: 
128: export function tooManyRequests(attempts: Date[], now = new Date(), limit = 5, windowMinutes = 60) {
129:   const threshold = now.getTime() - windowMinutes * 60_000;
130:   return attempts.filter((attempt) => attempt.getTime() >= threshold).length >= limit;
131: }
```

## lib/enquiries/notification.ts

SHA-256: `7134cb3f6129cd911cb2fed72eac0a73eee90d2c3640a7f97b48a55a715fcfbd`

```text
1: export const ENQUIRY_NOTIFICATION_RECIPIENT = "info@dynamicsolvents.co.za";
2: 
3: export type EnquiryNotification = Readonly<{
4:   to: typeof ENQUIRY_NOTIFICATION_RECIPIENT;
5:   template: "new-public-enquiry";
6:   enquiryId: string;
7: }>;
8: 
9: // Delivery is deliberately decoupled from the request. A trusted worker claims the
10: // durable database outbox and supplies SMTP/provider credentials at runtime.
11: export function createEnquiryNotification(enquiryId: string): EnquiryNotification {
12:   return { to: ENQUIRY_NOTIFICATION_RECIPIENT, template: "new-public-enquiry", enquiryId };
13: }
```

## lib/enquiries/email.mjs

SHA-256: `3940696a5947140c5b6381b8c400dbf38ea391ccb2b1002d346bd3ea7c8fa8e7`

```text
1: export function enquiryEmailIdempotencyKey(enquiryId) {
2:   if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(enquiryId)) throw new Error("Invalid enquiry reference.");
3:   return `enquiry-${enquiryId}`;
4: }
5: 
6: export function buildEnquiryEmail(item, portalUrl) {
7:   const url = new URL("/operations/enquiries", portalUrl);
8:   if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("Portal URL must use HTTPS.");
9:   enquiryEmailIdempotencyKey(item.enquiry_id);
10:   const kind = item.kind === "quote" ? "quote request" : "contact enquiry";
11:   return {
12:     to: [item.recipient],
13:     subject: `New Dynamic Solvents ${kind}`,
14:     text: `A new ${kind} is ready for staff review. Reference: ${item.enquiry_id}\nOpen the protected enquiry inbox: ${url.href}\nDo not reply to this automated notice.`,
15:   };
16: }
```

## supabase/migrations/202609110003_enquiries.sql

SHA-256: `d617810e95c1a9e9066d014ed7691112b625bad937a7fc670f3c9ce24e00b1e2`

```text
1: -- Public enquiry intake. Browser clients never receive table or function access;
2: -- the application server validates input and calls the service-role-only RPC.
3: 
4: create type public.enquiry_kind as enum ('contact', 'quote');
5: 
6: create table public.enquiries (
7:   id uuid primary key default gen_random_uuid(),
8:   idempotency_key uuid not null,
9:   payload_fingerprint text not null check (payload_fingerprint ~ '^[0-9a-f]{64}$'),
10:   kind public.enquiry_kind not null,
11:   name text not null check (length(trim(name)) between 2 and 120),
12:   email text not null check (length(email) between 3 and 254),
13:   company text check (company is null or length(company) <= 160),
14:   phone text check (phone is null or length(phone) <= 40),
15:   subject text not null check (length(subject) between 1 and 160),
16:   message text not null check (length(message) between 1 and 4000),
17:   details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
18:   created_at timestamptz not null default now(),
19:   unique (idempotency_key)
20: );
21: 
22: create table public.enquiry_rate_limit_attempts (
23:   id bigint generated always as identity primary key,
24:   ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
25:   attempted_at timestamptz not null default now()
26: );
27: 
28: create table public.enquiry_notification_outbox (
29:   id uuid primary key default gen_random_uuid(),
30:   enquiry_id uuid not null unique references public.enquiries(id) on delete restrict,
31:   recipient text not null check (recipient = 'info@dynamicsolvents.co.za'),
32:   template text not null check (template = 'new-public-enquiry'),
33:   status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed', 'dead_letter')),
34:   attempts integer not null default 0 check (attempts >= 0),
35:   available_at timestamptz not null default now(),
36:   last_error text,
37:   created_at timestamptz not null default now(),
38:   sent_at timestamptz
39: );
40: 
41: alter table public.enquiries enable row level security;
42: alter table public.enquiry_rate_limit_attempts enable row level security;
43: alter table public.enquiry_notification_outbox enable row level security;
44: 
45: revoke all on public.enquiries from anon, authenticated;
46: revoke all on public.enquiry_rate_limit_attempts from anon, authenticated;
47: revoke all on public.enquiry_notification_outbox from anon, authenticated;
48: 
49: grant select on public.enquiries to authenticated;
50: create policy enquiries_staff_read on public.enquiries for select to authenticated using (
51:   exists (
52:     select 1 from public.organization_memberships membership
53:     where membership.user_id = auth.uid()
54:       and membership.is_active
55:       and membership.role::text in ('staff', 'portal_admin', 'administrator')
56:   )
57: );
58: 
59: create or replace function public.submit_public_enquiry(
60:   p_enquiry jsonb,
61:   p_ip_hash text,
62:   p_payload_fingerprint text,
63:   p_notification jsonb
64: ) returns jsonb
65: language plpgsql
66: security definer
67: set search_path = pg_catalog, public
68: as $$
69: declare
70:   v_id uuid;
71:   v_recent integer;
72:   v_existing_fingerprint text;
73:   v_outbox_status text;
74: begin
75:   if p_ip_hash !~ '^[0-9a-f]{64}$' or p_payload_fingerprint !~ '^[0-9a-f]{64}$' then
76:     raise exception 'invalid request';
77:   end if;
78:   perform pg_advisory_xact_lock(hashtext(p_ip_hash));
79:   select count(*) into v_recent from public.enquiry_rate_limit_attempts
80:     where ip_hash = p_ip_hash and attempted_at >= now() - interval '1 hour';
81:   if v_recent >= 5 then return jsonb_build_object('rate_limited', true); end if;
82:   insert into public.enquiry_rate_limit_attempts (ip_hash) values (p_ip_hash);
83: 
84:   if p_enquiry->>'kind' not in ('contact', 'quote')
85:      or length(trim(coalesce(p_enquiry->>'name', ''))) not between 2 and 120
86:      or coalesce(p_enquiry->>'email', '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
87:      or length(coalesce(p_enquiry->>'message', '')) not between 1 and 4000
88:      or coalesce(p_notification->>'to', '') <> 'info@dynamicsolvents.co.za'
89:      or coalesce(p_notification->>'template', '') <> 'new-public-enquiry'
90:   then raise exception 'invalid request'; end if;
91: 
92:   insert into public.enquiries (idempotency_key, payload_fingerprint, kind, name, email, company, phone, subject, message, details)
93:   values (
94:     (p_enquiry->>'idempotencyKey')::uuid,
95:     p_payload_fingerprint,
96:     (p_enquiry->>'kind')::public.enquiry_kind,
97:     trim(p_enquiry->>'name'), lower(trim(p_enquiry->>'email')),
98:     nullif(trim(p_enquiry->>'company'), ''), nullif(trim(p_enquiry->>'phone'), ''),
99:     left(p_enquiry->>'subject', 160), p_enquiry->>'message', coalesce(p_enquiry->'details', '{}'::jsonb)
100:   ) on conflict (idempotency_key) do nothing
101:   returning id into v_id;
102: 
103:   if v_id is null then
104:     select id, payload_fingerprint into v_id, v_existing_fingerprint
105:       from public.enquiries where idempotency_key = (p_enquiry->>'idempotencyKey')::uuid;
106:     if v_id is null then raise exception 'invalid request'; end if;
107:     if v_existing_fingerprint <> p_payload_fingerprint then
108:       return jsonb_build_object('rate_limited', false, 'idempotency_conflict', true);
109:     end if;
110:   end if;
111: 
112:   insert into public.enquiry_notification_outbox (enquiry_id, recipient, template)
113:   values (v_id, p_notification->>'to', p_notification->>'template')
114:   on conflict (enquiry_id) do nothing;
115:   select status into v_outbox_status from public.enquiry_notification_outbox where enquiry_id = v_id;
116:   return jsonb_build_object(
117:     'rate_limited', false,
118:     'accepted', true,
119:     'enquiry_id', v_id,
120:     'status', case when v_outbox_status in ('pending', 'processing') then 'queued' else v_outbox_status end
121:   );
122: end;
123: $$;
124: 
125: revoke all on function public.submit_public_enquiry(jsonb, text, text, jsonb) from public, anon, authenticated;
126: grant execute on function public.submit_public_enquiry(jsonb, text, text, jsonb) to service_role;
127: 
128: comment on table public.enquiry_notification_outbox is
129:   'Durable email work queue. A trusted server worker delivers through the configured SMTP/provider account.';
```

## app/careers/[id]/CareerApplicationForm.tsx

SHA-256: `ee6099797438bc0e85cacf0a234b723306c5ea1122234d97f1b4385ac77f7b85`

```text
1: "use client";
2: import { useState, type FormEvent } from "react";
3: 
4: export function CareerApplicationForm({ vacancyId }: { vacancyId: string }) {
5:   const [status, setStatus] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
6:   async function submit(event: FormEvent<HTMLFormElement>) {
7:     event.preventDefault(); setBusy(true); setStatus("");
8:     const form = new FormData(event.currentTarget); form.set("vacancyId", vacancyId);
9:     try {
10:       const response = await fetch("/api/careers/applications", { method: "POST", body: form });
11:       const result = await response.json() as { error?: string };
12:       if (!response.ok) throw new Error(result.error ?? "Please try again.");
13:       setSent(true); setStatus("Application received. An acknowledgement is queued for delivery.");
14:     } catch (error) { setStatus(error instanceof Error ? error.message : "Please try again."); }
15:     setBusy(false);
16:   }
17:   if (sent) return <p className="ps-application-status" role="status" data-no-motion="">{status}</p>;
18:   return <form className="ps-career-form" onSubmit={submit} data-no-motion="" aria-busy={busy}>
19:     <p>Your application and CV are kept private and used to review your suitability for this vacancy.</p>
20:     <div className="ps-career-fields">
21:       <label htmlFor="application-name">Full name <span>*</span><input id="application-name" name="name" required minLength={2} maxLength={120} autoComplete="name"/></label>
22:       <label htmlFor="application-email">Email <span>*</span><input id="application-email" name="email" type="email" required maxLength={254} autoComplete="email"/></label>
23:       <label htmlFor="application-phone">Phone <span>*</span><input id="application-phone" name="phone" type="tel" required maxLength={40} autoComplete="tel"/></label>
24:       <label className="ps-career-wide" htmlFor="application-cover-note">Cover note <small>(optional)</small><textarea id="application-cover-note" name="coverNote" maxLength={4000} rows={5}/></label>
25:       <label className="ps-career-wide" htmlFor="application-cv">CV (PDF, maximum 5 MB) <span>*</span><input id="application-cv" name="cv" type="file" required accept="application/pdf,.pdf"/><small>PDF only. Maximum file size 5 MB.</small></label>
26:     </div>
27:     <label className="ps-consent"><input name="consent" type="checkbox" required/> <span>I agree to Dynamic Solvents using my details and CV to assess this application and contact me about it. <b>*</b></span></label>
28:     <button className="ps-button ps-button-primary" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>
29:     {status && <p className="ps-application-error" role="alert">{status}</p>}
30:   </form>;
31: }
```

## app/api/careers/applications/route.ts

SHA-256: `cb2f69335c670992ed12676bb9422530f487c89c8752ad51f7625818d8dedfe2`

```text
1: import { createHash, randomUUID } from "node:crypto";
2: import { NextResponse } from "next/server";
3: import { careersAdmin, privateResponseHeaders, sameOrigin } from "../../../../lib/careers/server";
4: import { identifier, parseApplicant, parseCv } from "../../../../lib/careers/validation";
5: 
6: export async function POST(request: Request) {
7:   const headers = privateResponseHeaders();
8:   if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
9:   if (Number(request.headers.get("content-length") ?? 0) > 5_600_000) return NextResponse.json({ error: "The application is too large." }, { status: 413, headers });
10:   let path: string | undefined;
11:   try {
12:     const reader = request.body?.getReader();
13:     if (!reader) return NextResponse.json({ error: "Application data is missing." }, { status: 400, headers });
14:     const chunks: Uint8Array[] = []; let length = 0;
15:     while (true) {
16:       const { value, done } = await reader.read(); if (done) break;
17:       length += value.byteLength;
18:       if (length > 5_600_000) { await reader.cancel(); return NextResponse.json({ error: "The application is too large." }, { status: 413, headers }); }
19:       chunks.push(value);
20:     }
21:     const body = new Uint8Array(length); let offset = 0;
22:     for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
23:     const form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type") ?? "" }, body }).formData();
24:     const vacancyId = identifier(form.get("vacancyId"));
25:     const applicant = parseApplicant({ name: form.get("name"), email: form.get("email"), phone: form.get("phone"), coverNote: form.get("coverNote"), consent: form.get("consent") === "on" });
26:     const bytes = await parseCv(form.get("cv") as File);
27:     const admin = careersAdmin();
28:     const { data: vacancy, error: vacancyError } = await admin.from("published_career_vacancies").select("id").eq("id", vacancyId).maybeSingle();
29:     if (vacancyError || !vacancy) return NextResponse.json({ error: "This vacancy is closed." }, { status: 409, headers });
30:     path = `${vacancyId}/${randomUUID()}.pdf`;
31:     const sha = createHash("sha256").update(bytes).digest("hex");
32:     const upload = await admin.storage.from("career-cvs").upload(path, bytes, { contentType: "application/pdf", upsert: false });
33:     if (upload.error) throw upload.error;
34:     const { data, error } = await admin.rpc("submit_career_application", {
35:       p_vacancy: vacancyId, p_name: applicant.name, p_email: applicant.email, p_phone: applicant.phone,
36:       p_cover_note: applicant.coverNote, p_path: path, p_sha: sha,
37:     });
38:     if (error) {
39:       await admin.storage.from("career-cvs").remove([path]); path = undefined;
40:       return NextResponse.json({ error: "This vacancy is closed or the application could not be accepted." }, { status: 409, headers });
41:     }
42:     return NextResponse.json({ ok: true, applicationId: data }, { status: 201, headers });
43:   } catch (error) {
44:     if (path) await careersAdmin().storage.from("career-cvs").remove([path]);
45:     return NextResponse.json({ error: error instanceof Error && /CV|PDF|privacy|required|email|fields/i.test(error.message) ? error.message : "The application could not be submitted." }, { status: 400, headers });
46:   }
47: }
```

## lib/careers/validation.ts

SHA-256: `d74d0147ce50e1f18850885cb0ac7cda9920e0b44a8d2295c654425eb1c04d22`

```text
1: export const vacancyStatuses = ["draft", "published", "closed", "archived"] as const;
2: export const applicationStages = ["received", "reviewing", "shortlisted", "declined", "hired"] as const;
3: const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
4: 
5: export function record(value: unknown): Record<string, unknown> {
6:   if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request.");
7:   return value as Record<string, unknown>;
8: }
9: export function identifier(value: unknown): string {
10:   if (typeof value !== "string" || !uuid.test(value)) throw new Error("Invalid identifier.");
11:   return value;
12: }
13: function text(value: unknown, min: number, max: number): string {
14:   if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) throw new Error("Check the required fields.");
15:   return value.trim();
16: }
17: export function parseVacancy(value: unknown) {
18:   const v = record(value);
19:   const closingDate = v.closingDate === null || v.closingDate === "" || v.closingDate === undefined ? null : text(v.closingDate, 10, 10);
20:   if (closingDate && (!/^\d{4}-\d{2}-\d{2}$/.test(closingDate) || Number.isNaN(Date.parse(`${closingDate}T00:00:00Z`)))) throw new Error("Enter a valid closing date.");
21:   return { title: text(v.title, 3, 160), location: text(v.location, 2, 160), employmentType: text(v.employmentType, 2, 80), description: text(v.description, 20, 10000), requirements: text(v.requirements, 5, 6000), closingDate };
22: }
23: export function parseApplicant(value: unknown) {
24:   const v = record(value);
25:   const email = text(v.email, 3, 254).toLowerCase();
26:   if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
27:   if (v.consent !== true) throw new Error("Please accept the privacy notice.");
28:   return { name: text(v.name, 2, 120), email, phone: text(v.phone, 5, 40), coverNote: v.coverNote ? text(v.coverNote, 1, 4000) : null };
29: }
30: export function parseCv(file: File) {
31:   if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024 || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Upload a PDF CV under 5 MB.");
32:   return file.arrayBuffer().then((buffer) => {
33:     const bytes = new Uint8Array(buffer);
34:     if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("The CV is not a valid PDF.");
35:     return bytes;
36:   });
37: }
```

## supabase/migrations/20260922130000_careers.sql

SHA-256: `f77a7c621fc596c2d354e486a6c8b5f15727b6de35af20abdf524d4e7ee594a6`

```text
1: -- Phase 3 careers. Public reads use only the projection; all writes are service-role RPCs.
2: create table public.career_vacancies (
3:  id uuid primary key default gen_random_uuid(), title text not null check(length(trim(title)) between 3 and 160),
4:  location text not null check(length(trim(location)) between 2 and 160), employment_type text not null check(length(trim(employment_type)) between 2 and 80),
5:  description text not null check(length(trim(description)) between 20 and 10000), requirements text not null check(length(trim(requirements)) between 5 and 6000),
6:  closing_date date, status text not null default 'draft' check(status in ('draft','published','closed','archived')),
7:  version integer not null default 1 check(version > 0), published_at timestamptz, updated_at timestamptz not null default now(), created_at timestamptz not null default now()
8: );
9: create table public.career_applications (
10:  id uuid primary key default gen_random_uuid(), vacancy_id uuid not null references public.career_vacancies(id),
11:  name text not null check(length(trim(name)) between 2 and 120), email text not null check(length(email) between 3 and 254),
12:  phone text not null check(length(phone) between 5 and 40), cover_note text, cv_path text not null unique,
13:  cv_sha256 text not null check(cv_sha256 ~ '^[a-f0-9]{64}$'), scan_status text not null default 'quarantined' check(scan_status in ('quarantined','clean','rejected')),
14:  scan_reference text, scanned_at timestamptz, stage text not null default 'received' check(stage in ('received','reviewing','shortlisted','declined','hired')),
15:  submitted_at timestamptz not null default now(), updated_at timestamptz not null default now()
16: );
17: create table public.career_email_outbox (
18:  id uuid primary key default gen_random_uuid(), application_id uuid not null unique references public.career_applications(id),
19:  template text not null default 'application-received' check(template = 'application-received'),
20:  status text not null default 'pending' check(status in ('pending','processing','sent','failed','dead_letter')),
21:  attempts integer not null default 0, available_at timestamptz not null default now(), lease_until timestamptz, lease_token uuid,
22:  last_error text, created_at timestamptz not null default now(), sent_at timestamptz
23: );
24: create table public.career_audit (
25:  id bigint generated always as identity primary key, vacancy_id uuid references public.career_vacancies(id),
26:  application_id uuid references public.career_applications(id), actor_user_id uuid,
27:  action text not null, created_at timestamptz not null default now()
28: );
29: alter table public.career_vacancies enable row level security;
30: alter table public.career_applications enable row level security;
31: alter table public.career_email_outbox enable row level security;
32: alter table public.career_audit enable row level security;
33: revoke all on public.career_vacancies,public.career_applications,public.career_email_outbox,public.career_audit from public,anon,authenticated;
34: grant all on public.career_vacancies,public.career_applications,public.career_email_outbox,public.career_audit to service_role;
35: insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
36:  values ('career-cvs','career-cvs',false,5242880,array['application/pdf']) on conflict(id) do nothing;
37: 
38: create view public.published_career_vacancies as
39:  select id,title,location,employment_type,description,requirements,closing_date,published_at
40:  from public.career_vacancies where status='published' and (closing_date is null or closing_date >= current_date);
41: grant select on public.published_career_vacancies to anon,authenticated;
42: create policy career_public_vacancy_read on public.career_vacancies for select to anon,authenticated
43:  using(status='published' and (closing_date is null or closing_date >= current_date));
44: 
45: create function private.career_admin(p_actor uuid) returns boolean language sql stable security definer set search_path='' as $$
46:  select exists(select 1 from public.organization_memberships m where m.user_id=p_actor and m.is_active
47:    and m.role::text in ('administrator','director_manager','portal_admin'));
48: $$;
49: 
50: create function public.command_career_vacancy(p_actor uuid,p_id uuid,p_version integer,p_action text,p_payload jsonb)
51: returns uuid language plpgsql security definer set search_path='' as $$
52: declare v public.career_vacancies; v_id uuid;
53: begin
54:  if not private.career_admin(p_actor) then raise exception 'admin required' using errcode='42501'; end if;
55:  if p_action='create' then
56:    if p_id is not null or p_version is not null then raise exception 'invalid create'; end if;
57:    insert into public.career_vacancies(title,location,employment_type,description,requirements,closing_date)
58:    values(p_payload->>'title',p_payload->>'location',p_payload->>'employmentType',p_payload->>'description',p_payload->>'requirements',nullif(p_payload->>'closingDate','')::date)
59:    returning id into v_id;
60:  else
61:    select * into v from public.career_vacancies where id=p_id for update;
62:    if not found or v.version<>p_version then raise exception 'vacancy changed' using errcode='40001'; end if;
63:    if p_action='edit' and v.status in ('draft','published') then
64:      update public.career_vacancies set title=p_payload->>'title',location=p_payload->>'location',employment_type=p_payload->>'employmentType',
65:        description=p_payload->>'description',requirements=p_payload->>'requirements',closing_date=nullif(p_payload->>'closingDate','')::date,
66:        version=version+1,updated_at=now() where id=p_id;
67:    elsif p_action='publish' and v.status in ('draft','closed') then
68:      if v.closing_date is not null and v.closing_date<current_date then raise exception 'closing date passed'; end if;
69:      update public.career_vacancies set status='published',published_at=now(),version=version+1,updated_at=now() where id=p_id;
70:    elsif p_action='close' and v.status='published' then
71:      update public.career_vacancies set status='closed',version=version+1,updated_at=now() where id=p_id;
72:    elsif p_action='archive' and v.status in ('draft','closed') then
73:      update public.career_vacancies set status='archived',version=version+1,updated_at=now() where id=p_id;
74:    else raise exception 'invalid vacancy transition'; end if;
75:    v_id:=p_id;
76:  end if;
77:  insert into public.career_audit(vacancy_id,actor_user_id,action) values(v_id,p_actor,p_action);
78:  return v_id;
79: end; $$;
80: 
81: create function public.submit_career_application(p_vacancy uuid,p_name text,p_email text,p_phone text,p_cover_note text,p_path text,p_sha text)
82: returns uuid language plpgsql security definer set search_path='' as $$
83: declare v public.career_vacancies; v_id uuid;
84: begin
85:  select * into v from public.career_vacancies where id=p_vacancy for update;
86:  if not found or v.status<>'published' or (v.closing_date is not null and v.closing_date<current_date) then
87:    raise exception 'vacancy closed' using errcode='23514'; end if;
88:  if length(trim(p_name)) not between 2 and 120 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
89:  or length(p_email)>254 or length(p_phone) not between 5 and 40 or length(coalesce(p_cover_note,''))>4000
90:  or p_path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.pdf$' or p_sha !~ '^[a-f0-9]{64}$' then raise exception 'invalid application'; end if;
91:  insert into public.career_applications(vacancy_id,name,email,phone,cover_note,cv_path,cv_sha256)
92:  values(p_vacancy,trim(p_name),lower(trim(p_email)),trim(p_phone),p_cover_note,p_path,p_sha) returning id into v_id;
93:  insert into public.career_email_outbox(application_id) values(v_id);
94:  insert into public.career_audit(vacancy_id,application_id,action) values(p_vacancy,v_id,'submitted');
95:  return v_id;
96: end; $$;
97: 
98: create function public.update_career_application_stage(p_actor uuid,p_id uuid,p_stage text)
99: returns void language plpgsql security definer set search_path='' as $$
100: begin
101:  if not private.career_admin(p_actor) or p_stage not in ('received','reviewing','shortlisted','declined','hired') then raise exception 'admin required' using errcode='42501'; end if;
102:  update public.career_applications set stage=p_stage,updated_at=now() where id=p_id;
103:  if not found then raise exception 'application missing'; end if;
104:  insert into public.career_audit(application_id,actor_user_id,action) values(p_id,p_actor,'stage:'||p_stage);
105: end; $$;
106: 
107: create function public.record_career_cv_scan(p_id uuid,p_sha text,p_clean boolean,p_reference text)
108: returns void language plpgsql security definer set search_path='' as $$
109: begin
110:  if length(trim(p_reference))<3 then raise exception 'scan reference required'; end if;
111:  update public.career_applications set scan_status=case when p_clean then 'clean' else 'rejected' end,
112:    scanned_at=now(),scan_reference=p_reference,updated_at=now()
113:  where id=p_id and cv_sha256=p_sha and scan_status='quarantined';
114:  if not found then raise exception 'scan target missing'; end if;
115: end; $$;
116: 
117: revoke all on function private.career_admin(uuid),public.command_career_vacancy(uuid,uuid,integer,text,jsonb),
118:  public.submit_career_application(uuid,text,text,text,text,text,text),public.update_career_application_stage(uuid,uuid,text),
119:  public.record_career_cv_scan(uuid,text,boolean,text) from public,anon,authenticated;
120: grant execute on function public.command_career_vacancy(uuid,uuid,integer,text,jsonb),
121:  public.submit_career_application(uuid,text,text,text,text,text,text),public.update_career_application_stage(uuid,uuid,text),
122:  public.record_career_cv_scan(uuid,text,boolean,text) to service_role;
123: 
124: create function public.claim_career_acknowledgements(p_limit integer default 20)
125: returns table(id uuid,application_id uuid,email text,lease_token uuid) language sql security definer set search_path='' as $$
126:  with due as (select o.id from public.career_email_outbox o where
127:    (o.status in ('pending','failed') and o.available_at<=now()) or (o.status='processing' and o.lease_until<now())
128:    order by o.available_at for update skip locked limit least(greatest(p_limit,1),20)),
129:  claimed as (update public.career_email_outbox o set status='processing',attempts=attempts+1,
130:    lease_until=now()+interval '5 minutes',lease_token=gen_random_uuid()
131:    from due where o.id=due.id returning o.id,o.application_id,o.lease_token)
132:  select c.id,c.application_id,a.email,c.lease_token from claimed c join public.career_applications a on a.id=c.application_id;
133: $$;
134: create function public.finish_career_acknowledgement(p_id uuid,p_token uuid,p_sent boolean)
135: returns void language plpgsql security definer set search_path='' as $$
136: begin
137:  update public.career_email_outbox set status=case when p_sent then 'sent' when attempts>=8 then 'dead_letter' else 'failed' end,
138:    available_at=case when p_sent then available_at else now()+make_interval(mins=>least(60,(2^least(attempts,6))::integer)) end,
139:    sent_at=case when p_sent then now() else sent_at end,lease_until=null,lease_token=null
140:  where id=p_id and lease_token=p_token and status='processing';
141:  if not found then raise exception 'acknowledgement lease expired'; end if;
142: end; $$;
143: revoke all on function public.claim_career_acknowledgements(integer),public.finish_career_acknowledgement(uuid,uuid,boolean) from public,anon,authenticated;
144: grant execute on function public.claim_career_acknowledgements(integer),public.finish_career_acknowledgement(uuid,uuid,boolean) to service_role;
```

## app/api/careers/admin/cv/[id]/route.ts

SHA-256: `2172f7fe084863e486e1823f623afd2e167328efbbc3ce0f44dda86de139dc73`

```text
1: import { NextResponse } from "next/server";
2: import { careersAdmin, privateResponseHeaders, requireCareerAdmin } from "../../../../../../lib/careers/server";
3: import { identifier } from "../../../../../../lib/careers/validation";
4: 
5: export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
6:   const headers = privateResponseHeaders();
7:   const actor = await requireCareerAdmin();
8:   if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers });
9:   try {
10:     const id = identifier((await context.params).id);
11:     const admin = careersAdmin();
12:     const { data } = await admin.from("career_applications").select("cv_path,scan_status").eq("id", id).maybeSingle();
13:     if (!data || data.scan_status !== "clean") return NextResponse.json({ error: "CV is awaiting a security scan." }, { status: 404, headers });
14:     const file = await admin.storage.from("career-cvs").download(data.cv_path);
15:     if (file.error || !file.data) throw file.error;
16:     return new Response(file.data, { headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="application-${id}.pdf"` } });
17:   } catch { return NextResponse.json({ error: "CV is unavailable." }, { status: 404, headers }); }
18: }
```

## scripts/send-career-acknowledgements.mjs

SHA-256: `ec66e826fe2e39c900f1bc6e17677f8b5ba70199aac153434343b0ea3fda7576`

```text
1: // Trusted scheduled process. Database leases and provider idempotency protect retries.
2: import { createClient } from "@supabase/supabase-js";
3: 
4: if (process.argv.includes("--help")) {
5:   console.log("Send up to 20 queued application acknowledgements via Resend. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, EMAIL_PROVIDER_API_KEY and EMAIL_FROM. Run only against an approved database.");
6: } else {
7:   const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
8:   const emailKey = process.env.EMAIL_PROVIDER_API_KEY, from = process.env.EMAIL_FROM;
9:   if (!url || !key || !emailKey || !from) throw new Error("Career acknowledgement configuration missing.");
10:   const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
11:   const { data, error } = await client.rpc("claim_career_acknowledgements", { p_limit: 20 });
12:   if (error) throw new Error("Could not claim acknowledgements.");
13:   let sent = 0, failed = 0;
14:   for (const item of data) {
15:     let accepted = false;
16:     try {
17:       const response = await fetch("https://api.resend.com/emails", {
18:         method: "POST", headers: { authorization: `Bearer ${emailKey}`, "content-type": "application/json", "Idempotency-Key": `career-ack-${item.application_id}` },
19:         body: JSON.stringify({ from, to: [item.email], subject: "Dynamic Solvents application received", text: "Thank you for applying to Dynamic Solvents. We have received your application and will contact you if there is a next step." }),
20:       });
21:       accepted = response.ok;
22:     } catch { /* A network error is retried after the lease finishes. */ }
23:     const finished = await client.rpc("finish_career_acknowledgement", { p_id: item.id, p_token: item.lease_token, p_sent: accepted });
24:     if (finished.error) { failed++; continue; }
25:     if (accepted) sent++; else failed++;
26:   }
27:   console.log(JSON.stringify({ sent, failed }));
28:   if (failed) process.exitCode = 1;
29: }
```

## scripts/scan-career-cvs.mjs

SHA-256: `f58209544d19dba50fa379d2001cd45edecfcd972657eb003e3fb7e6166a0bdb`

```text
1: // Trusted local ClamAV scanner. Quarantined CVs are never served to staff.
2: import { createClient } from "@supabase/supabase-js";
3: import { createHash } from "node:crypto";
4: import { mkdtemp, writeFile, rm } from "node:fs/promises";
5: import { tmpdir } from "node:os";
6: import { join, isAbsolute, resolve, sep } from "node:path";
7: import { spawnSync } from "node:child_process";
8: 
9: if (process.argv.includes("--help")) {
10:   console.log("Scan up to 20 quarantined career CVs. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and absolute CLAMSCAN_PATH. Run only on an approved trusted machine.");
11: } else {
12:   const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, scanner = process.env.CLAMSCAN_PATH;
13:   if (!url || !key || !scanner || !isAbsolute(scanner)) throw new Error("Career scanner configuration missing.");
14:   const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
15:   const { data, error } = await client.from("career_applications").select("id,cv_path,cv_sha256").eq("scan_status", "quarantined").order("submitted_at").limit(20);
16:   if (error) throw new Error("Could not read career scan queue.");
17:   let scanned = 0, failed = 0;
18:   for (const application of data) {
19:     const dir = await mkdtemp(join(tmpdir(), "ds-career-scan-"));
20:     try {
21:       const result = await client.storage.from("career-cvs").download(application.cv_path);
22:       if (result.error || !result.data || result.data.size > 5 * 1024 * 1024) throw new Error("CV unavailable.");
23:       const bytes = Buffer.from(await result.data.arrayBuffer());
24:       if (createHash("sha256").update(bytes).digest("hex") !== application.cv_sha256) throw new Error("CV hash mismatch.");
25:       const file = join(dir, "cv.pdf"); await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
26:       const scan = spawnSync(scanner, ["--no-summary", file], { shell: false, timeout: 60_000, maxBuffer: 16_384, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
27:       if (scan.error || ![0, 1].includes(scan.status)) throw new Error("Scanner unavailable.");
28:       const saved = await client.rpc("record_career_cv_scan", { p_id: application.id, p_sha: application.cv_sha256, p_clean: scan.status === 0, p_reference: `clamav:${new Date().toISOString()}` });
29:       if (saved.error) throw new Error("Could not record CV scan.");
30:       scanned++;
31:     } catch { failed++; }
32:     finally {
33:       if (!resolve(dir).startsWith(resolve(tmpdir()) + sep)) throw new Error("Invalid scan workspace.");
34:       await rm(dir, { recursive: true, force: true });
35:     }
36:   }
37:   console.log(JSON.stringify({ scanned, failed }));
38:   if (failed) process.exitCode = 1;
39: }
```

## lib/supabase/server.ts

SHA-256: `80fdd02891fd5ccdc1ae24e2891aad0b3d9c3a8115c5da141b0913763217720f`

```text
1: import { createServerClient } from "@supabase/ssr";
2: import { cookies } from "next/headers";
3: import { getSupabasePublicConfig } from "./env";
4: 
5: export async function createSupabaseServerClient() {
6:   const cookieStore = await cookies();
7:   const { url, publishableKey } = getSupabasePublicConfig();
8: 
9:   return createServerClient(url, publishableKey, {
10:     cookies: {
11:       getAll: () => cookieStore.getAll(),
12:       setAll(values) {
13:         try {
14:           values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
15:         } catch {
16:           // Server Components cannot write cookies. proxy.ts refreshes sessions.
17:         }
18:       },
19:     },
20:   });
21: }
```

## lib/supabase/middleware.ts

SHA-256: `bd21b73ba95dd499d9828ff9b56839597ece4b3988d2c2ecb113e02506346580`

```text
1: import { createServerClient } from "@supabase/ssr";
2: import { NextResponse, type NextRequest } from "next/server";
3: import { getSupabasePublicConfig } from "./env";
4: 
5: export async function updateSession(request: NextRequest) {
6:   let response = NextResponse.next({ request });
7:   const { url, publishableKey } = getSupabasePublicConfig();
8:   const client = createServerClient(url, publishableKey, {
9:     cookies: {
10:       getAll: () => request.cookies.getAll(),
11:       setAll(values) {
12:         values.forEach(({ name, value }) => request.cookies.set(name, value));
13:         response = NextResponse.next({ request });
14:         values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
15:       },
16:     },
17:   });
18: 
19:   await client.auth.getUser();
20:   return response;
21: }
```

## lib/supabase/admin.ts

SHA-256: `71874119e2c23d7786c96adee51dc080ac132b2ea3bdf4eed8450acd3f8489be`

```text
1: import "server-only";
2: import { createClient } from "@supabase/supabase-js";
3: import { getSupabasePublicConfig, getSupabaseServiceRoleKey } from "./env";
4: 
5: export function createSupabaseAdminClient() {
6:   const { url } = getSupabasePublicConfig();
7:   return createClient(url, getSupabaseServiceRoleKey(), {
8:     auth: { autoRefreshToken: false, persistSession: false },
9:   });
10: }
```

## proxy.ts

SHA-256: `80645507aeeba3aa1d135b8e819cc0c45f4f662af7113cdaebacb3786c8f3e72`

```text
1: import type { NextRequest } from "next/server";
2: import { updateSession } from "./lib/supabase/middleware";
3: 
4: export async function proxy(request: NextRequest) {
5:   return updateSession(request);
6: }
7: 
8: export const config = { matcher: ["/operations/:path*", "/api/staff/:path*", "/api/operations/:path*", "/client/:path*", "/api/client/:path*"] };
```

## node_modules/@supabase/ssr/src/utils/constants.ts

SHA-256: `9125099c9229988265048b599f10855f31a669d0e6505d7754737218a5c823d6`

```text
1: import { CookieOptions } from "../types";
2: 
3: export const DEFAULT_COOKIE_OPTIONS: CookieOptions = {
4:   path: "/",
5:   sameSite: "lax",
6:   httpOnly: false,
7:   // https://developer.chrome.com/blog/cookie-max-age-expires
8:   // https://httpwg.org/http-extensions/draft-ietf-httpbis-rfc6265bis.html#name-cookie-lifetime-limits
9:   maxAge: 400 * 24 * 60 * 60,
10: };
```

## lib/operations/driver-input.ts

SHA-256: `f90df70f083d0e72cd0e26ce7b5533a99e532bb6df85d027075b8d42c502cb7c`

```text
1: const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
2: export const MAX_PROOF_BYTES = 2 * 1024 * 1024;
3: export const DRIVER_COOKIE = "ds_driver_session";
4: export const DRIVER_KINDS = ["acknowledge", "arrived", "collected", "problem", "reefer_check", "completion"] as const;
5: export type DriverKind = typeof DRIVER_KINDS[number];
6: export function record(value: unknown): Record<string, unknown> {
7:   if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request.");
8:   return value as Record<string, unknown>;
9: }
10: export function uuid(value: unknown): string {
11:   if (typeof value !== "string" || !uuidPattern.test(value)) throw new Error("Invalid record identifier.");
12:   return value;
13: }
14: export function boundedText(value: unknown, max: number, required = true): string {
15:   if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) throw new Error("Check the required text fields.");
16:   return value.trim();
17: }
18: export function parseDriverReport(raw: unknown) {
19:   const v = record(raw);
20:   const kind = boundedText(v.kind, 24) as DriverKind;
21:   if (!DRIVER_KINDS.includes(kind)) throw new Error("Choose a supported progress action.");
22:   if (typeof v.occurredAt !== "string" || !/T.*(Z|[+-]\d\d:\d\d)$/.test(v.occurredAt) || !Number.isFinite(Date.parse(v.occurredAt)) || Date.parse(v.occurredAt) > Date.now() + 300000) throw new Error("A valid observation time is required.");
23:   const note = boundedText(v.note ?? "", 1000, kind === "problem");
24:   const stopId = ["arrived", "collected"].includes(kind) ? uuid(v.stopId) : null;
25:   const temperature = kind === "reefer_check" ? v.temperature : null;
26:   const unit = kind === "reefer_check" ? v.unit : null;
27:   if (kind === "reefer_check" && (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < -100 || temperature > 200 || !["C", "F"].includes(String(unit)))) throw new Error("Enter a temperature and select Celsius or Fahrenheit.");
28:   return { id: uuid(v.id), grantId: uuid(v.grantId), kind, occurredAt: new Date(v.occurredAt).toISOString(), note, stopId, temperature, unit };
29: }
30: export function parseAssignment(raw: unknown) {
31:   const v = record(raw);
32:   const expiresAt = boundedText(v.expiresAt, 40);
33:   const expiry = Date.parse(expiresAt);
34:   if (!Number.isFinite(expiry) || expiry <= Date.now() || expiry > Date.now() + 7 * 86400000) throw new Error("Access must expire within seven days.");
35:   if (!Number.isInteger(v.expectedVersion) || Number(v.expectedVersion) < 1) throw new Error("Reload the current job version.");
36:   if (!["driver", "subcontractor"].includes(String(v.assigneeType))) throw new Error("Choose driver or subcontractor.");
37:   return { movementId: uuid(v.movementId), expectedVersion: Number(v.expectedVersion), assigneeType: String(v.assigneeType), assigneeName: boundedText(v.assigneeName, 160), driverMembershipId: v.assigneeType === "driver" ? uuid(v.driverMembershipId) : null, vehicleReference: boundedText(v.vehicleReference, 80), instructions: boundedText(v.instructions ?? "", 2000, false), operationsContact: boundedText(v.operationsContact, 200), expiresAt: new Date(expiry).toISOString() };
38: }
39: export async function sha256(value: string | Uint8Array): Promise<string> {
40:   const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
41:   return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)))).map((n) => n.toString(16).padStart(2, "0")).join("");
42: }
43: export function randomSecret() {
44:   return Array.from(crypto.getRandomValues(new Uint8Array(32))).map((n) => n.toString(16).padStart(2, "0")).join("");
45: }
46: export function validSecret(value: unknown): value is string { return typeof value === "string" && /^[a-f0-9]{64}$/.test(value); }
47: export function parseProof(raw: unknown): { bytes: Uint8Array; mime: string } | null {
48:   if (raw === undefined || raw === null) return null;
49:   const v = record(raw);
50:   if (typeof v.base64 !== "string" || v.base64.length > Math.ceil(MAX_PROOF_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.base64)) throw new Error("Proof must be a JPEG, PNG or PDF under 2 MB.");
51:   let binary: string;
52:   try { binary = atob(v.base64); } catch { throw new Error("Invalid proof encoding."); }
53:   const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
54:   if (!bytes.length || bytes.length > MAX_PROOF_BYTES) throw new Error("Proof must be under 2 MB.");
55:   const header = Array.from(bytes.slice(0, 8)).join(",");
56:   const mime = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg" : header === "137,80,78,71,13,10,26,10" ? "image/png" : binary.startsWith("%PDF-") ? "application/pdf" : null;
57:   if (!mime || mime !== v.mime) throw new Error("Proof file type does not match its contents.");
58:   return { bytes, mime };
59: }
```

## app/api/driver/session/route.ts

SHA-256: `8c061798df9abc0cd96705fe3e8ca69836d1d77c284f6d65eacda8f077eb1d78`

```text
1: import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
2: import { DRIVER_COOKIE, randomSecret, sha256, validSecret, record } from "../../../../lib/operations/driver-input";
3: import { driverSessionHash, privateBody, privateJson, rpcFailure } from "../../../../lib/operations/driver-http";
4: export async function POST(request: Request) {
5:   let token: unknown;
6:   try { token=record(await privateBody(request)).token; if (!validSecret(token)) throw new Error(); }
7:   catch { return privateJson({ error:"Invalid access link." },400); }
8:   try {
9:     const secret=randomSecret();
10:     const { data,error }=await createSupabaseAdminClient().rpc("redeem_movement_access",{ p_token_hash:await sha256(token as string),p_session_hash:await sha256(secret) });
11:     if(error) return rpcFailure(error);
12:     const response=privateJson(data);
13:     response.cookies.set(DRIVER_COOKIE,secret,{ httpOnly:true,secure:new URL(request.url).protocol === "https:",sameSite:"strict",path:"/api/driver",expires:new Date(data.expiresAt) });
14:     return response;
15:   } catch { return rpcFailure(null); }
16: }
17: export async function DELETE(request: Request) {
18:   if(request.headers.get("origin") !== new URL(request.url).origin) return privateJson({error:"Invalid request."},403);
19:   try {
20:     const hash=await driverSessionHash();
21:     if(hash) { const {error}=await createSupabaseAdminClient().rpc("end_driver_session",{p_session_hash:hash}); if(error) return rpcFailure(error); }
22:     const response=privateJson({ok:true});
23:     response.cookies.set(DRIVER_COOKIE,"",{path:"/api/driver",httpOnly:true,sameSite:"strict",maxAge:0,secure:new URL(request.url).protocol === "https:"});
24:     return response;
25:   } catch { return rpcFailure(null); }
26: }
```

## public/driver/store.mjs

SHA-256: `277dbece522896376b9c96df06ff02b084c8ab9336b1304d4ca6236374cb9d84`

```text
1: const DB = "ds-driver-v1";
2: let pageEpoch;
3: export async function openStore() {
4:   return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore("reports",{keyPath:"report.id"});r.result.createObjectStore("settings");};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
5: }
6: async function transaction(store,mode,operation,clear=false) {
7:   const db=await openStore();
8:   return new Promise((resolve,reject)=>{
9:     // Serialize logout and writes across tabs. A stale tab cannot recreate
10:     // pending reports after another tab clears this device.
11:     const tx=db.transaction(["reports","settings"],mode);let value;
12:     const settings=tx.objectStore("settings");const epochRequest=settings.get("epoch");
13:     epochRequest.onsuccess=()=>{
14:       const current=epochRequest.result ?? "initial";
15:       if(pageEpoch===undefined)pageEpoch=current;
16:       if(clear){pageEpoch=crypto.randomUUID();settings.put(pageEpoch,"epoch");settings.delete("task");tx.objectStore("reports").clear();return;}
17:       if(mode==="readwrite" && current!==pageEpoch){tx.abort();return;}
18:       const request=operation(tx.objectStore(store));request.onsuccess=()=>{value=request.result;};
19:     };
20:     tx.oncomplete=()=>{db.close();resolve(value);};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(new Error("Device session changed. Reload before saving reports."));};
21:   });
22: }
23: export const allReports=()=>transaction("reports","readonly",(s)=>s.getAll());
24: export const saveReport=(r)=>transaction("reports","readwrite",(s)=>s.put(r));
25: export const getTask=()=>transaction("settings","readonly",(s)=>s.get("task"));
26: export const saveTask=(task)=>transaction("settings","readwrite",(s)=>s.put(task,"task"));
27: export async function clearDevice(){await transaction("reports","readwrite",()=>{},true);}
```

## public/driver/outbox.mjs

SHA-256: `f4a6f02df1cfca72ef5aaa4d73570ee13f31e5d2a8df82914110bf837b6ca4b5`

```text
1: // Stable report IDs and assignment IDs are persisted before any network attempt.
2: // Stop on denial or a temporary failure; never reroute an old report to a new task.
3: export async function flushReports(rows, grantId, send, save) {
4:   for(const row of [...rows].sort((a,b)=>a.queuedAt.localeCompare(b.queuedAt))) {
5:     if(row.state === "synced" || row.report.grantId !== grantId) continue;
6:     try {
7:       const result=await send({report:row.report,proof:row.proof});
8:       if(result.ok) { await save({...row,state:"synced",proof:null,error:null}); continue; }
9:       await save({...row,state:"failed",error:result.error || "Retry or contact operations."});
10:       if(result.status === 403 || result.status >= 500) break;
11:     } catch { await save({...row,state:"pending",error:"Connection unavailable. Saved on this device."}); break; }
12:   }
13: }
```

## public/driver/sw.js

SHA-256: `045d2f4eaa4d920617c56cad59137e8e2caf3ceda9972d973ada074c6f9d1c9e`

```text
1: /* Cache only the public driver shell. Never cache API responses or evidence. */
2: const DRIVER_CACHE = "ds-driver-shell-v2";
3: const DRIVER_FILES = ["/driver/", "/driver/style.css", "/driver/app.mjs", "/driver/outbox.mjs", "/driver/store.mjs", "/driver/icon.svg", "/driver/manifest.webmanifest"];
4: self.addEventListener("install", (event) => { event.waitUntil(caches.open(DRIVER_CACHE).then((cache) => cache.addAll(DRIVER_FILES))); });
5: self.addEventListener("activate", (event) => { event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("ds-driver-shell-") && key !== DRIVER_CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())); });
6: self.addEventListener("fetch", (event) => {
7:   const url = new URL(event.request.url);
8:   // Cloudflare canonicalizes index.html to the directory URL. Cache the final
9:   // navigation URL so offline reload works in the deployed Worker too.
10:   if(url.pathname === "/driver/index.html")url.pathname="/driver/";
11:   if(event.request.method !== "GET" || url.origin !== self.location.origin || !DRIVER_FILES.includes(url.pathname)) return;
12:   event.respondWith(fetch(event.request).then((response) => { if(response.ok) { const copy=response.clone(); event.waitUntil(caches.open(DRIVER_CACHE).then((cache) => cache.put(url.pathname,copy))); } return response; }).catch(() => caches.match(url.pathname)));
13: });
```

## public/driver/app.mjs

SHA-256: `78822f6454eea1e503422cb83afacab18a91de29a31a1899887d3659e140b138`

```text
1: import {allReports,saveReport,getTask,saveTask,clearDevice} from "./store.mjs";
2: import {flushReports} from "./outbox.mjs";
3: const el=(id)=>document.getElementById(id);
4: let task=null, syncing=false, installPrompt=null, storageReady=true;
5: let token=location.hash.slice(1);
6: history.replaceState(null,"",location.pathname);
7: const say=(message)=>{el("status").textContent=message;};
8: const storageFailure=(error)=>["QuotaExceededError","SecurityError","InvalidStateError","NotReadableError"].includes(error?.name);
9: function stopOfflineCapture() {
10:   storageReady=false;
11:   el("save").disabled=true;
12:   say(`Device storage is unavailable or full. Stop capturing reports here. Keep your evidence and call operations${task?.operationsContact ? ` at ${task.operationsContact}` : " using your agreed phone route"} for staff-assisted recovery. Do not clear browser data.`);
13: }
14: async function encodeProof(file) {
15:   const bytes=new Uint8Array(await file.arrayBuffer());let binary="";
16:   for(let offset=0;offset<bytes.length;offset+=32768)binary+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
17:   return btoa(binary);
18: }
19: async function api(path,options={}) {
20:   const r=await fetch(`/api/driver/${path}`,{cache:"no-store",signal:AbortSignal.timeout(20000),...options});
21:   const data=await r.json().catch(()=>({error:"Service returned an unreadable response."}));
22:   return {...data,ok:r.ok,status:r.status};
23: }
24: function renderTask() {
25:   el("task").hidden=!task;
26:   if(!task) return;
27:   el("reference").textContent=task.reference;
28:   el("summary").textContent=`${task.assignee} · ${task.vehicle} · ${task.movementStatus}`;
29:   el("instructions").textContent=task.instructions || "No additional instructions recorded.";
30:   el("contact").textContent=task.operationsContact;
31:   el("expiry").textContent=`Access expires ${new Date(task.expiresAt).toLocaleString()}`;
32:   el("connection").textContent=navigator.onLine ? "Online" : "Offline copy";
33:   el("stops").replaceChildren(); el("stop").replaceChildren();
34:   for(const stop of task.stops) {const li=document.createElement("li");li.textContent=`${stop.name} — ${stop.address}`;el("stops").append(li);const opt=document.createElement("option");opt.value=stop.id;opt.textContent=stop.name;el("stop").append(opt);}
35:   let reviews=el("reviews");if(!reviews){reviews=document.createElement("section");reviews.id="reviews";el("task").append(reviews);}reviews.replaceChildren();
36:   const heading=document.createElement("h2");heading.textContent="Received by operations";reviews.append(heading);
37:   for(const report of task.reports||[]) {const p=document.createElement("p");p.textContent=`${report.kind.replaceAll("_"," ")} · ${report.review}`;if(report.hasProof && report.scan==="clean"){const a=document.createElement("a");a.href=`/api/driver/evidence/${report.id}`;a.textContent=" · Download scanned proof";p.append(a);}reviews.append(p);}
38: }
39: async function renderQueue() {
40:   const rows=await allReports(); el("queue").replaceChildren();
41:   el("queue-summary").textContent=`${rows.filter((r)=>r.state!=="synced").length} pending or failed; ${rows.filter((r)=>r.state==="synced").length} received by operations.`;
42:   for(const row of rows) {const li=document.createElement("li");li.textContent=`${row.report.kind.replaceAll("_"," ")} · ${row.state}${row.report.grantId!==task?.grantId ? " · previous assignment" : ""}${row.error ? ` — ${row.error}` : ""}`;el("queue").append(li);}
43: }
44: async function sync() {
45:   if(syncing || !task || localStorage.getItem("ds-driver-logout")) return;
46:   syncing=true;el("sync").disabled=true;el("logout").disabled=true;el("activate").disabled=true;
47:   try {await flushReports(await allReports(),task.grantId,(body)=>api("reports",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}),saveReport);await renderQueue();}
48:   catch{say("Device session changed or storage is unavailable. Reload before retrying.");}
49:   finally{syncing=false;el("sync").disabled=false;el("logout").disabled=false;el("activate").disabled=false;}
50: }
51: async function refresh() {
52:   try {
53:     if(localStorage.getItem("ds-driver-logout")) {const r=await api("session",{method:"DELETE"});if(!r.ok) throw new Error();localStorage.removeItem("ds-driver-logout");}
54:     const response=await api("task");
55:     if(response.ok) {task=response;await saveTask(task);el("access").hidden=true;renderTask();say("Assignment loaded. Reports are reviewed by operations.");await sync();}
56:     else if(response.status===403) {task=null;await saveTask(null);renderTask();el("access").hidden=false;say(response.error);}
57:     else throw new Error();
58:   } catch {
59:     task=localStorage.getItem("ds-driver-logout") ? null : await getTask();
60:     if(task && Date.parse(task.expiresAt)<=Date.now()) task=null;
61:     renderTask();say(task ? "Offline copy. Reports will stay on this device until received by operations." : "Cannot connect. Reconnect to open a task or finish logging out.");
62:   }
63:   await renderQueue();
64: }
65: el("activate").addEventListener("click",async()=>{
66:   el("activate").disabled=true;
67:   try {const r=await api("session",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token})});if(!r.ok){say(r.error);return;}token="";el("activate").hidden=true;await refresh();}
68:   catch{say("Could not open the link. Reconnect and retry; if it was already used, ask operations for a replacement.");}
69:   finally{el("activate").disabled=false;}
70: });
71: el("kind").addEventListener("change",()=>{const kind=el("kind").value;el("stop-field").hidden=!['arrived','collected'].includes(kind);el("temperature-fields").hidden=kind!=="reefer_check";el("temperature").required=kind==="reefer_check";el("note").required=kind==="problem";el("proof").required=kind==="completion";});
72: el("report").addEventListener("submit",async(event)=>{
73:   event.preventDefault();if(!task)return;el("save").disabled=true;el("logout").disabled=true;
74:   try {
75:     const rows=await allReports();if(rows.filter(r=>r.state!=="synced").length>=50)throw new Error("Sync or export the existing pending reports before adding more.");
76:     const file=el("proof").files[0];let proof=null;
77:     if(file){if(file.size>2097152 || !["image/jpeg","image/png","application/pdf"].includes(file.type))throw new Error("Use a JPEG, PNG or PDF under 2 MB.");
78:       const base64=await encodeProof(file);proof={base64,mime:file.type};}
79:     if(rows.reduce((sum,r)=>sum+(r.proof?.base64.length||0),0)+(proof?.base64.length||0)>28000000)throw new Error("Pending files have reached this device's 20 MB limit. Sync or export first.");
80:     const report={id:crypto.randomUUID(),grantId:task.grantId,kind:el("kind").value,occurredAt:new Date().toISOString(),note:el("note").value,stopId:el("stop").value,temperature:el("temperature").value===""?null:Number(el("temperature").value),unit:el("unit").value};
81:     await saveReport({report,proof,state:"pending",queuedAt:new Date().toISOString()});el("note").value="";el("proof").value="";say("Saved on this device. Waiting for receipt by operations.");await renderQueue();await sync();
82:   } catch(error){if(storageFailure(error))stopOfflineCapture();else say(error.message||"Could not save on this device. Keep your evidence and contact operations.");}
83:   finally{el("save").disabled=!storageReady;el("logout").disabled=false;}
84: });
85: el("sync").addEventListener("click",()=>refresh().catch(()=>say("Retry failed. Your saved reports remain on this device.")));
86: el("export").addEventListener("click",async()=>{const rows=(await allReports()).filter(r=>r.state!=="synced");const url=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),reports:rows},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="pending-driver-reports.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say("Export contains private reports. Share it only with operations using your agreed secure channel.");});
87: el("logout").addEventListener("click",async()=>{
88:   if(!confirm("Clear all saved tasks and reports on this device? Export unsent reports first."))return;
89:   localStorage.setItem("ds-driver-logout","1");await clearDevice();task=null;token="";renderTask();await renderQueue();
90:   try{const r=await api("session",{method:"DELETE"});if(!r.ok)throw new Error();localStorage.removeItem("ds-driver-logout");say("Logged out. Local reports and tasks cleared. Ask operations for a new link when needed.");}
91:   catch{say("Local data cleared. Reconnect to finish revoking this session.");}
92: });
93: window.addEventListener("online",()=>{void refresh();});window.addEventListener("offline",()=>{renderTask();say("Offline. Reports will be saved on this device.");});
94: window.addEventListener("storage",(event)=>{if(event.key==="ds-driver-logout" && event.newValue==="1"){task=null;token="";renderTask();say("Logged out from another tab. Local data has been cleared.");}});
95: window.addEventListener("beforeinstallprompt",(event)=>{event.preventDefault();installPrompt=event;el("install").hidden=false;});
96: el("install").addEventListener("click",async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;el("install").hidden=true;}});
97: if("serviceWorker" in navigator) navigator.serviceWorker.register("/driver/sw.js",{scope:"/driver/"}).catch(()=>say("Offline shell could not be installed. Keep this page open while working offline."));
98: try {
99:   localStorage.setItem("ds-driver-storage-check","1");localStorage.removeItem("ds-driver-storage-check");
100:   await allReports();
101:   if(token && /^[a-f0-9]{64}$/.test(token)) {el("access").hidden=false;el("activate").hidden=false;say("Open the assignment only if this link was sent to you.");await renderQueue();}
102:   else await refresh();
103: } catch {stopOfflineCapture();}
```

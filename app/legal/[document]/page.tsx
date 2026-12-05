import { PageTemplate } from "../../ds/marketing/PageTemplate";
import { notFound } from "next/navigation";
import Link from "next/link";
import { OnThisPage, PageHero, SiteFooter, SiteHeader, Warning } from "../../site-components";

type LegalDocument = { title: string; intro: string; sections: [string, string][] };
const privacyEmail = "info@dynamicsolvents.co.za";
// Contents-menu labels (Board D navigation exception), matching the footer's legal links.
const otherPolicies: [string, string][] = [["privacy", "Privacy policy"], ["terms", "Terms & conditions"], ["popia", "POPIA / Privacy notice"], ["cookies", "Cookie policy"], ["accessibility", "Accessibility"], ["paia", "PAIA manual"]];

const documents: Record<string, LegalDocument> = {
  privacy: { title: "Privacy policy", intro: "How personal information submitted through this website is handled.", sections: [
    ["Information we collect", "When you contact us or request a quote, we may collect the details you provide, including your name, contact details, company, cargo, collection and delivery information, and the content of your enquiry. Essential technical information may also be processed to keep the website and authenticated areas secure."],
    ["Why we use it", "We use this information to assess and respond to enquiries, prepare requested quotations, communicate about services, protect the website, and meet applicable business and legal obligations. Submitting an enquiry does not create a transport contract or guarantee cargo acceptance."],
    ["Sharing and safeguards", "Access is limited to authorised personnel and approved service providers that support hosting, authentication, data storage, email delivery or website operations. Providers must be assessed and governed under appropriate agreements before production use. We do not sell personal information."],
    ["Retention", "Information is kept only for as long as reasonably required for the purpose for which it was collected and for applicable legal, contractual or dispute requirements. The formal retention schedule is awaiting company and legal approval."],
    ["Your choices and rights", `You may ask about personal information held about you or request access, correction, deletion, restriction or objection where applicable. Email ${privacyEmail}; we may need to verify your identity before acting on a request.`],
  ] },
  popia: { title: "POPIA privacy notice", intro: "A notice about the processing of personal information under South African law.", sections: [
    ["Responsible party", "Dynamic Solvents (Pty) Ltd (registration number 2021/480980/07) is the responsible party for personal information it determines how and why to process. The Information Officer registration and approved privacy-contact designation remain production approval gates."],
    ["Purpose and information", "We process information supplied through enquiries, quote requests and authorised staff access for customer administration, requested services, operational communication, website security, and applicable record-keeping. We aim to collect only information reasonably needed for those purposes."],
    ["Operators and transfers", "Technology and communications providers may process information on our behalf for hosting, authentication, secure storage and email delivery. The approved operator list, processing agreements, hosting region and any cross-border safeguards must be confirmed before production approval."],
    ["Security and retention", "We use role-based access and appropriate technical and organisational safeguards. No internet service can be guaranteed completely secure. Records are retained according to purpose and applicable obligations; final retention and deletion periods await approval."],
    ["Access, correction and objection", `To request access, correction or deletion, or to object to processing where applicable, email ${privacyEmail}. We may ask for information needed to verify identity and locate the relevant record.`],
    ["Complaints", "Please raise a privacy concern with us first so it can be investigated. You may also complain to South Africa's Information Regulator through the Regulator's official channels. Final Information Officer contact details will be published after registration and legal approval."],
  ] },
  terms: { title: "Website terms and conditions", intro: "Draft terms governing use of the public website.", sections: [
    ["Website use", "You may use this website for lawful information and enquiry purposes. Do not attempt to interfere with its security, access restricted areas without authorisation, submit unlawful material, or misuse another person's information."],
    ["Information and availability", "Website content is general information and may change. Although reasonable care is taken, availability, completeness and accuracy are not guaranteed, and the website may be suspended for maintenance or security reasons."],
    ["Enquiries and quotations", "An enquiry, form submission or acknowledgement is not a binding quotation, cargo acceptance or service commitment. Rates, equipment, routes, timing, regulatory requirements and cargo acceptance remain subject to written operational confirmation and any applicable service agreement."],
    ["Third-party services", "Links and communications may rely on third-party services. Their availability and privacy practices are outside our control, and you should review their applicable terms before using them."],
    ["Approval status", "These draft terms require Director or legal-review approval before they are represented as the company's final terms. Approved liability, governing-law and dispute provisions remain an explicit release gate."],
  ] },
  cookies: { title: "Cookie policy", intro: "How essential browser technologies are used on this website.", sections: [
    ["Essential cookies only", "The website uses only cookies or equivalent browser storage that are necessary for security, authentication, session continuity and reliable form operation. These technologies are not used for advertising or behavioural profiling."],
    ["Authenticated sessions", "When an authorised staff member signs in, an essential session cookie may be used to keep the account authenticated and protect restricted pages. Blocking essential cookies may prevent login or other secure features from working."],
    ["Analytics and marketing", "No optional analytics or marketing cookies are enabled. If optional technologies are introduced later, this notice and an appropriate consent mechanism will be updated before they are activated."],
  ] },
  accessibility: { title: "Accessibility statement", intro: "Our approach to an inclusive and usable digital experience.", sections: [
    ["Commitment", "The website is designed to support keyboard use, visible focus, readable contrast, responsive text and zoom, descriptive labels, and reduced-motion preferences."],
    ["Target", "The public journeys target WCAG 2.2 Level AA. This is a product target rather than a claim that every page has completed independent conformance certification."],
    ["Report a barrier", `If you encounter an accessibility barrier, email ${privacyEmail} with the page, the problem and the assistive technology or browser used where relevant. We will acknowledge the report, investigate it and provide an alternative way to obtain the information where reasonably possible.`],
    ["Ongoing improvement", "Accessibility is reviewed as content and functionality change. Formal accessibility approval and a named accessibility owner remain release-governance items."],
  ] },
  paia: { title: "PAIA access guidance", intro: "Interim guidance for requests to access company records.", sections: [
    ["How to enquire", `To ask whether a record is available or how to submit a formal access request, email ${privacyEmail}. Describe the record clearly, explain the preferred form of access, and provide contact details. Do not send identity documents unless they are requested through an approved private channel.`],
    ["Assessment", "A request may require identity or authority verification and will be assessed under the Promotion of Access to Information Act and other applicable law. Access may be subject to the prescribed process, fees, lawful grounds for refusal, or protection of another person's information."],
    ["Manual and forms", "The approved PAIA manual, Information Officer details, record categories, prescribed forms and request process are awaiting company and legal approval. This page is interim guidance and is not presented as the final PAIA manual."],
  ] },
};

export default async function LegalPage({ params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  const page = documents[document];
  if (!page) notFound();
  const anchor = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return <PageTemplate><SiteHeader /><main className="ip-legal-page"><PageHero crumb={["Legal", page.title]} eyebrow="Legal & governance — draft" title={page.title} body={page.intro} action={false} />
    <div className="ip-legal"><OnThisPage className="ip-hide-m" links={page.sections.map(([heading]) => [`#${anchor(heading)}`, heading])}>
      <div className="ip-other"><b>Other policies</b><ul>{otherPolicies.filter(([slug]) => slug !== document).map(([slug, label]) => <li key={slug}><Link href={`/legal/${slug}`}>{label}</Link></li>)}</ul></div>
    </OnThisPage>
    <section className="legal-copy"><p role="note" className="ip-draft"><Warning aria-hidden="true" /><span>Draft for company and legal review. Information Officer registration, retention periods, approved operators, the PAIA manual and final legal wording remain approval gates.</span></p>{page.sections.map(([heading, body]) => <section key={heading} id={anchor(heading)}><h2>{heading}</h2><p>{body}</p></section>)}</section></div></main><SiteFooter /></PageTemplate>;
}

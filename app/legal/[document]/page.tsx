import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { PublicPage } from "../../public-site/PublicPage";
import { RecipeSection } from "../../public-site/Sections";
import { CopyNodes } from "../../public-site/PublicCopy";
import { pageData, publicMetadata, type ContentSection } from "../../public-site/content";
import { legalDocuments, legalRoutes, browserStorage } from "../../public-site/legal-content";

export default async function LegalPage({ params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  const legal = legalDocuments[document];
  if (!legal) notFound();
  const base = pageData("legal");
  const status: ContentSection = { id: "document-status", layout: "review-notice", heading: legal.status, body: [legal.statusText], motionRole: "none" };
  const reading: ContentSection = { id: "reading", layout: "legal-reading-with-toc", motionRole: "none" };
  const other: ContentSection = { id: "other", layout: "legal-links", heading: "Related information", motionRole: "none" };
  const page = { ...base, route: `/legal/${document}`, hero: { ...base.hero, title: legal.title, intro: legal.intro }, sections: [status, reading, other] };
  const otherLinks = legalRoutes.filter(key => key !== document).map(key => ({ label: legalDocuments[key].title, href: `/legal/${key}` }));
  return <PublicPage page={page} overrides={{
    "document-status": <RecipeSection section={status} page={page}><div data-no-motion="" className="ps-legal-status"><p><strong>{legal.status}</strong> · Revised {legal.updated}</p><p>{legal.statusText}</p></div></RecipeSection>,
    reading: <RecipeSection section={reading} page={page}><article data-no-motion="" data-legal-document={document} data-legal-version={legal.version} className="ps-legal-reading">
      <nav aria-label="On this page"><h2>On this page</h2>{legal.sections.map(section => <a href={`#${section.id}`} key={section.id}>{section.title}</a>)}</nav>
      <div className="ps-legal-copy">{legal.sections.map((section, index) => <section id={section.id} key={section.id}><h2>{section.title}</h2><CopyNodes nodes={section.nodes} />{document === "cookies" && index === 1 && <div className="ps-storage-table-wrap"><table className="ps-storage-table"><caption>Storage for the notice and requested secure features</caption><thead><tr><th scope="col">Storage</th><th scope="col">Purpose and trigger</th><th scope="col">Duration and browser controls</th></tr></thead><tbody>{browserStorage.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td><p>{row.purpose}</p><p>Created by: {row.trigger}.</p></td><td><p>{row.duration}</p><p>{row.effect}</p></td></tr>)}</tbody></table><div className="ps-storage-mobile">{browserStorage.map(row => <section key={row.name}><h3>{row.name}</h3><dl><dt>Purpose</dt><dd>{row.purpose}</dd><dt>Created by</dt><dd>{row.trigger}</dd><dt>Duration</dt><dd>{row.duration}</dd><dt>Browser controls</dt><dd>{row.effect}</dd></dl></section>)}</div></div>}</section>)}</div>
    </article></RecipeSection>,
    other: <RecipeSection section={other} page={page}><div className="ps-legal-links">{otherLinks.map(link => <Link href={link.href} key={link.href}>{link.label}<ArrowRight aria-hidden="true" /></Link>)}</div></RecipeSection>,
  }} after={document === "cookies" ? <section id="cookie-settings" className="ps-section" data-height-mode="C" data-no-motion="">
    <div className="ps-shell ps-cookie-policy-settings"><h2>Cookie settings</h2>
      <p>This site uses essential cookies and storage where needed for sign-in and secure features. We do not use analytics or advertising cookies.</p>
      <p>Accept acknowledges this notice. Decline records that you do not want optional cookies. Both choices keep essential features available and do not permit future tracking.</p>
      <details><summary>Essential functions — always active when needed</summary><p>Essential storage supports sign-in and secure features when you use them. Blocking it in your browser may affect those functions.</p></details>
      <p>No optional cookies are enabled. Use Cookie settings in the footer to change your notice choice.</p>
      <noscript><p>You can manage cookies in your browser settings. Blocking essential cookies may affect sign-in and secure features.</p></noscript>
    </div>
  </section> : null} />;
}

export function generateStaticParams() { return legalRoutes.map(document => ({ document })); }

export async function generateMetadata({ params }: { params: Promise<{ document: string }> }): Promise<Metadata> {
  const { document } = await params;
  const legal = legalDocuments[document];
  if (!legal) return {};
  const common = publicMetadata("legal");
  return { ...common, title: legal.title, description: legal.intro, alternates: { canonical: `/legal/${document}` }, openGraph: { ...common.openGraph, title: legal.title, description: legal.intro, url: `/legal/${document}` } };
}

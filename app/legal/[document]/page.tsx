import { Fragment, type ReactNode } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageTemplate } from "../../ds/marketing/PageTemplate";
import { OnThisPage, PageHero, SiteFooter, SiteHeader } from "../../site-components";
import { cookieNoticeCopy, essentialStorageCopy } from "../../cookie-copy";
import { browserStorage } from "../storage-inventory";
import approvedCopy from "../legal-copy.json";

type InlineNode = { type: string; text: string; href?: string };
type CopyNode = { type: "paragraph"; children: InlineNode[] } |
  { type: "list"; ordered: boolean; items: InlineNode[][] };
type LegalDocument = {
  title: string; intro: string; status: string; statusText: string; updated: string; version: string;
  sections: { id: string; title: string; nodes: CopyNode[] }[];
};
const documents = approvedCopy as Record<string, LegalDocument>;
const related: [string, string][] = [
  ["privacy", "Privacy policy"], ["terms", "Terms & conditions"], ["popia", "POPIA / Privacy notice"],
  ["cookies", "Cookie policy"], ["accessibility", "Accessibility"], ["paia", "PAIA access to records"],
];

function renderInline(nodes: InlineNode[]): ReactNode {
  return nodes.map((node, index) => {
    if (node.type === "strong") return <strong key={index}>{node.text}</strong>;
    if (node.type === "link" && node.href) {
      return node.href.startsWith("/") ? <Link key={index} href={node.href}>{node.text}</Link> :
        <a key={index} href={node.href}>{node.text}</a>;
    }
    return node.text;
  });
}

function renderCopy(nodes: CopyNode[]) {
  return nodes.map((node, index) => {
    if (node.type === "paragraph") return <p key={index}>{renderInline(node.children)}</p>;
    const List = node.ordered ? "ol" : "ul";
    return <List key={index}>{node.items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</List>;
  });
}

/** The storage table the cookie policy refers to: a real table on wide screens, labelled cards on phones. */
function StorageTable() {
  return <div className="storage-table-wrap">
    <table className="storage-table"><caption>Storage for the notice and requested secure features</caption>
      <thead><tr><th scope="col">Storage</th><th scope="col">Purpose and trigger</th><th scope="col">Duration and browser controls</th></tr></thead>
      <tbody>{browserStorage.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td><p>{row.purpose}</p><p>Created by: {row.trigger}.</p></td><td><p>{row.duration}</p><p>{row.effect}</p></td></tr>)}</tbody>
    </table>
    <div className="storage-cards">{browserStorage.map(row => <div key={row.name}><h3>{row.name}</h3><dl>
      <dt>Purpose</dt><dd>{row.purpose}</dd><dt>Created by</dt><dd>{row.trigger}</dd><dt>Duration</dt><dd>{row.duration}</dd><dt>Browser controls</dt><dd>{row.effect}</dd></dl></div>)}</div>
  </div>;
}

export default async function LegalPage({ params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  if (!Object.hasOwn(documents, document)) notFound();
  const page = documents[document];

  return <PageTemplate><SiteHeader /><main className="ip-legal-page">
    <PageHero eyebrow="Legal & governance" title={page.title} body={page.intro} action={false} />
    <div className="ip-legal">
      <OnThisPage className="ip-hide-m" links={page.sections.map(section => [`#${section.id}`, section.title])}>
        <div className="ip-other"><b>Other policies</b><ul>{related.filter(([slug]) => slug !== document)
          .map(([slug, label]) => <li key={slug}><Link href={`/legal/${slug}`}>{label}</Link></li>)}</ul></div>
      </OnThisPage>
      <article className="legal-copy" data-legal-document={document} data-legal-version={page.version}>
        <p><strong>{page.status}</strong> · Updated {page.updated} · Version {page.version}</p>
        {page.statusText && <p>{page.statusText}</p>}
        {page.sections.map((section, index) => <Fragment key={section.id}>
          <section id={section.id}><h2>{section.title}</h2>{renderCopy(section.nodes)}</section>
          {document === "cookies" && index === 1 && <StorageTable />}
        </Fragment>)}
        {document === "cookies" && <section id="cookie-settings" className="cookie-policy-settings">
          <h2>Cookie settings</h2>
          {cookieNoticeCopy.map(text => <p key={text}>{text}</p>)}
          <details><summary>Essential functions — always active when needed</summary><p>{essentialStorageCopy}</p></details>
          <p>No optional cookies are enabled. Use Cookie settings in the footer to change your notice choice.</p>
          <noscript><p>You can manage cookies in your browser settings. Blocking essential cookies may affect sign-in and secure features.</p></noscript>
        </section>}
      </article>
    </div></main><SiteFooter /></PageTemplate>;
}

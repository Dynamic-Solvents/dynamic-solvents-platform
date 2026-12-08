import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageTemplate } from "../../ds/marketing/PageTemplate";
import { OnThisPage, PageHero, SiteFooter, SiteHeader, Warning } from "../../site-components";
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

export default async function LegalPage({ params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  if (!Object.hasOwn(documents, document)) notFound();
  const page = documents[document];

  return <PageTemplate><SiteHeader /><main className="ip-legal-page">
    <PageHero crumb={["Legal", page.title]} eyebrow="Legal & governance" title={page.title} body={page.intro} action={false} />
    <div className="ip-legal">
      <OnThisPage className="ip-hide-m" links={page.sections.map(section => [`#${section.id}`, section.title])}>
        <div className="ip-other"><b>Other policies</b><ul>{related.filter(([slug]) => slug !== document)
          .map(([slug, label]) => <li key={slug}><Link href={`/legal/${slug}`}>{label}</Link></li>)}</ul></div>
      </OnThisPage>
      <article className="legal-copy" data-legal-document={document} data-legal-version={page.version}>
        <p><strong>{page.status} reference</strong> · Updated {page.updated} · Version {page.version}</p>
        {page.statusText && <p>{page.statusText}</p>}
        <p role="note" className="ip-draft"><Warning aria-hidden="true" /><span>
          This preview preserves the company’s published policy text for review. References to deployed services describe
          the published baseline, not a verification of this preview’s providers or settings.
          {document === "cookies" && " Cookie settings and the current browser-storage inventory have not been carried forward in this preview; references to them below describe the published site."}
        </span></p>
        {page.sections.map(section => <section key={section.id} id={section.id}>
          <h2>{section.title}</h2>{renderCopy(section.nodes)}
        </section>)}
      </article>
    </div></main><SiteFooter /></PageTemplate>;
}

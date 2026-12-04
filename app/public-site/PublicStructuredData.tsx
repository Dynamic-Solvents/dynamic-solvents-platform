import { siteSpec, type PageData } from "./content";
import { publicStructuredData } from "./seo";

export function PublicStructuredData({ page }: { page: PageData }) {
  const data = publicStructuredData(page, siteSpec.facts, siteSpec.services);
  if (!data) return null;
  return <script id="public-structured-data" type="application/ld+json" dangerouslySetInnerHTML={{
    __html: JSON.stringify(data).replace(/</g, "\\u003c"),
  }} />;
}

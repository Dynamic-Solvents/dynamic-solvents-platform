import { notFound } from "next/navigation";
import { PublicPage } from "../../public-site/PublicPage";
import { pageData, publicMetadata } from "../../public-site/content";

const guides: Record<string, string> = {
  "cargo-planning-guide": "cargo-guide",
  "quote-checklist": "quote-checklist",
};

export function generateStaticParams() {
  return Object.keys(guides).map((guide) => ({ guide }));
}

export async function generateMetadata({ params }: { params: Promise<{ guide: string }> }) {
  const { guide } = await params;
  const key = guides[guide];
  return key ? publicMetadata(key) : {};
}

export default async function PublicGuidePage({ params }: { params: Promise<{ guide: string }> }) {
  const { guide } = await params;
  const key = guides[guide];
  if (!key) notFound();
  return <PublicPage page={pageData(key)} />;
}

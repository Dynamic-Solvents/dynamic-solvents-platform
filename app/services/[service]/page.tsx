import { notFound } from "next/navigation";
import { PublicPage } from "../../public-site/PublicPage";
import { pageData, publicMetadata, siteSpec } from "../../public-site/content";

export function generateStaticParams() {
  return siteSpec.services.map((service) => ({ service: service.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ service: string }> }) {
  const { service } = await params;
  const record = siteSpec.services.find((entry) => entry.key === service);
  if (!record) return {};
  return publicMetadata(record.key);
}

export default async function ServiceDetailPage({ params }: { params: Promise<{ service: string }> }) {
  const { service } = await params;
  const record = siteSpec.services.find((entry) => entry.key === service);
  if (!record) notFound();
  return <PublicPage page={pageData(record.key)} />;
}

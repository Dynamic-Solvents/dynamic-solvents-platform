import type { MetadataRoute } from "next";
import { siteSpec } from "./public-site/content";
import { legalRoutes } from "./public-site/legal-content";
import { teamIsPublished } from "./public-site/team-content";
import { careersAdmin } from "../lib/careers/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site";
  const paths = new Set(siteSpec.pages.map(page => page.route).filter(route => !route.includes("[") && route !== "/login" && (teamIsPublished || route !== "/meet-the-team")));
  for (const document of legalRoutes) paths.add(`/legal/${document}`);
  try {
    const result = await careersAdmin().from("published_career_vacancies").select("id");
    if (!result.error) for (const vacancy of result.data ?? []) paths.add(`/careers/${vacancy.id}`);
  } catch { /* Public information remains indexable when vacancies are unavailable. */ }
  return [...paths].map(path => ({ url: new URL(path, origin).href }));
}

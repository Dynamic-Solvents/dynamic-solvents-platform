import type { MetadataRoute } from "next";
import legalCopy from "./legal/legal-copy.json";
import { PUBLIC_PATHS, siteUrl } from "./site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  const legal = Object.keys(legalCopy).map((slug) => `/legal/${slug}`);
  return [...PUBLIC_PATHS, ...legal].map((path) => ({ url: new URL(path, origin).toString() }));
}

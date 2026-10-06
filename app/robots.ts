import type { MetadataRoute } from "next";
import { publicUrl } from "./public-site/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/auth/", "/login", "/staff-login", "/operations", "/workspace", "/client", "/driver", "/settings", "/local-review", "/meet-the-team"],
      },
    ],
    sitemap: publicUrl("/sitemap.xml"),
  };
}

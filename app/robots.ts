import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/auth/", "/login", "/staff-login", "/operations", "/workspace", "/client", "/driver", "/settings", "/local-review", "/meet-the-team"],
      },
    ],
    sitemap: new URL("/sitemap.xml", process.env.NEXT_PUBLIC_SITE_URL || "https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site").href,
  };
}

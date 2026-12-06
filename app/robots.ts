import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/auth/", "/login", "/logout", "/staff-login", "/operations", "/workspace", "/client", "/driver", "/settings", "/account-security", "/notifications", "/assignments", "/partner-offer"],
      },
    ],
  };
}

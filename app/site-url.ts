/** Public origin for absolute links in metadata, robots and the sitemap. */
const PRODUCTION_ORIGIN = "https://dynamicsolvents.co.za";

export function siteUrl(value: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): URL {
  try {
    const url = new URL(value ?? PRODUCTION_ORIGIN);
    return url.protocol === "https:" || url.hostname === "localhost" ? new URL(url.origin) : new URL(PRODUCTION_ORIGIN);
  } catch {
    return new URL(PRODUCTION_ORIGIN);
  }
}

/** Pages listed in the sitemap. */
export const PUBLIC_PATHS = ["/", "/about", "/services", "/industries", "/safety-compliance", "/resources",
  "/company-profile", "/careers", "/contact", "/request-a-quote"];

/** Signed-in, token and internal routes kept out of search results. */
export const PRIVATE_PATHS = ["/api/", "/auth/", "/login", "/staff-login", "/operations", "/staff", "/portal", "/client",
  "/driver", "/ds-preview"];

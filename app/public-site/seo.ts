import type { Metadata } from "next";
import type { CompanyFacts, PageData, ServiceData } from "./content";

// Public search identity is independent of the host used for preview or sign-in.
export const PUBLIC_SITE_ORIGIN = "https://dynamicsolvents.co.za";
export const PUBLIC_SOCIAL_IMAGE = PUBLIC_SITE_ORIGIN + "/media/social-sharing.png";

type SearchCopy = { title: string; label: string; description: string };
const searchCopy: Record<string, SearchCopy> = {
  home: {
    title: "Dynamic Solvents | Freight & Logistics in South Africa",
    label: "Home",
    description: "Dynamic Solvents is a Cape Town-based freight company. Enquire about container, break-bulk, reefer and regulated cargo movements across South Africa.",
  },
  about: {
    title: "About Our Cape Town Freight Company | Dynamic Solvents",
    label: "About Dynamic Solvents",
    description: "Meet Dynamic Solvents (Pty) Ltd, a Cape Town-based freight company established in 2021, focused on South Africa and sub-Saharan cargo enquiries.",
  },
  services: {
    title: "Freight & Cargo Services in South Africa | Dynamic Solvents",
    label: "Freight services",
    description: "Explore containerised, break-bulk, reefer, bonded, import and export, and dangerous-goods freight enquiries. Each movement is reviewed before acceptance.",
  },
  industries: {
    title: "Freight Planning for Importers & Businesses | Dynamic Solvents",
    label: "Who we help",
    description: "Cargo planning for importers, exporters and supply teams in South Africa. Find the relevant freight service and prepare your movement requirements.",
  },
  coverage: {
    title: "South Africa & Cross-border Freight Enquiries | Dynamic Solvents",
    label: "Freight coverage",
    description: "Cape Town-based Dynamic Solvents reviews freight enquiries across South Africa and sub-Saharan Africa. Share your route and cargo for assessment.",
  },
  safety: {
    title: "Cargo Safety & Compliance Planning | Dynamic Solvents",
    label: "Safety & compliance",
    description: "Prepare handling, equipment, documentation and route information for a freight review. Regulated and dangerous cargo is assessed before acceptance.",
  },
  resources: {
    title: "Freight Planning Guides & Resources | Dynamic Solvents",
    label: "Freight resources",
    description: "Prepare a freight enquiry with cargo planning guidance, a quote checklist, service information and confirmed Dynamic Solvents company details.",
  },
  faqs: {
    title: "Freight & Cargo Enquiry FAQs | Dynamic Solvents",
    label: "Freight FAQs",
    description: "Answers to questions about Dynamic Solvents freight services, cargo details, regional coverage enquiries and requesting a quote in South Africa.",
  },
  profile: {
    title: "Company Profile & Contact Details | Dynamic Solvents",
    label: "Company profile",
    description: "Confirmed company information for Dynamic Solvents (Pty) Ltd: Cape Town base, registration, freight service categories and current contact details.",
  },
  careers: {
    title: "Freight & Logistics Careers | Dynamic Solvents",
    label: "Careers",
    description: "View published Dynamic Solvents vacancies, role locations and application requirements. Join a Cape Town-based freight and logistics company.",
  },
  contact: {
    title: "Contact Our Cape Town Freight Team | Dynamic Solvents",
    label: "Contact",
    description: "Contact Dynamic Solvents about a freight enquiry or existing movement. Call 021 873 9008 or email info@dynamicsolvents.co.za with your cargo and route.",
  },
  quote: {
    title: "Request a Freight & Cargo Quote | Dynamic Solvents",
    label: "Request a freight quote",
    description: "Request a freight quote from Dynamic Solvents. Share your cargo, collection and delivery locations, handling requirements and timing for review.",
  },
  containerised: {
    title: "Container Transport in Cape Town | Dynamic Solvents",
    label: "Containerised deliveries",
    description: "Enquire about container transport with Cape Town-based Dynamic Solvents. Prepare port, depot, cargo, release and delivery details for a movement review.",
  },
  "break-bulk": {
    title: "Break-bulk Transport & Consolidation | Dynamic Solvents",
    label: "Break-bulk & consolidation",
    description: "Plan a break-bulk or cargo consolidation enquiry in South Africa. Share item dimensions, weights, packaging and handling needs with Dynamic Solvents.",
  },
  reefer: {
    title: "Reefer Container Transport | Dynamic Solvents",
    label: "Reefer containers",
    description: "Prepare a reefer container transport enquiry with Dynamic Solvents. Share temperature instructions, equipment, power and handover requirements for review.",
  },
  bonded: {
    title: "Bonded & Non-bonded Cargo Movements | Dynamic Solvents",
    label: "Bonded & non-bonded cargo",
    description: "Enquire about bonded, transit or non-bonded cargo movements in South Africa. Clarify customs status, responsible parties and documentation before review.",
  },
  "import-export": {
    title: "Import & Export Container Coordination | Dynamic Solvents",
    label: "Import & export coordination",
    description: "Prepare import or export container movement enquiries with Dynamic Solvents. Share port handovers, release details, cargo readiness and deadlines.",
  },
  "dangerous-goods": {
    title: "Dangerous Goods Freight Enquiries | Dynamic Solvents",
    label: "Dangerous goods",
    description: "Submit dangerous-goods freight enquiries with classification, packaging, safety documents and route details. Cargo is assessed before acceptance.",
  },
  "cargo-guide": {
    title: "Cargo & Freight Planning Guide | Dynamic Solvents",
    label: "Cargo planning guide",
    description: "Use the Dynamic Solvents cargo planning guide to prepare freight details, collection and delivery points, handling, readiness and movement documents.",
  },
  "quote-checklist": {
    title: "Freight Quote Checklist | Dynamic Solvents",
    label: "Freight quote checklist",
    description: "Gather the cargo, dimensions, weight, route, handling and timing details needed for a useful freight quote enquiry with Dynamic Solvents.",
  },
};

export function publicUrl(path = "/"): string {
  const url = new URL(path, PUBLIC_SITE_ORIGIN);
  if (url.origin !== PUBLIC_SITE_ORIGIN) throw new Error("Public SEO URLs must use the company origin.");
  url.search = "";
  url.hash = "";
  return url.href;
}

export function pageSearchCopy(page: PageData): SearchCopy {
  return searchCopy[page.key] ?? {
    title: page.hero.title + " | Dynamic Solvents",
    label: page.hero.title,
    description: page.hero.intro,
  };
}

export function publicPageMetadata(page: PageData, overrides: Partial<SearchCopy> = {}): Metadata {
  const copy = { ...pageSearchCopy(page), ...overrides };
  const url = page.route.includes("[") ? undefined : publicUrl(page.route);
  const images = [{ url: PUBLIC_SOCIAL_IMAGE, width: 1200, height: 630, alt: "Dynamic Solvents freight and logistics" }];
  return {
    metadataBase: new URL(PUBLIC_SITE_ORIGIN),
    title: { absolute: copy.title },
    description: copy.description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: { title: copy.title, description: copy.description, siteName: "Dynamic Solvents", locale: "en_ZA", type: "website", images, ...(url ? { url } : {}) },
    twitter: { card: "summary_large_image", title: copy.title, description: copy.description, images: [PUBLIC_SOCIAL_IMAGE] },
  };
}

export type PublicBreadcrumb = { label: string; href: string };
export function publicBreadcrumbs(page: PageData): PublicBreadcrumb[] {
  if (page.route === "/" || page.route.includes("[")) return [];
  const items: PublicBreadcrumb[] = [{ label: "Home", href: "/" }];
  if (page.route.startsWith("/services/")) items.push({ label: "Freight services", href: "/services" });
  if (page.route.startsWith("/resources/")) items.push({ label: "Freight resources", href: "/resources" });
  if (page.route.startsWith("/careers/")) items.push({ label: "Careers", href: "/careers" });
  items.push({ label: pageSearchCopy(page).label, href: page.route });
  return items;
}

export function publicStructuredData(page: PageData, facts: CompanyFacts, services: ServiceData[]) {
  if (page.route.includes("[")) return null;
  const url = publicUrl(page.route);
  const organizationId = publicUrl() + "#organization";
  const websiteId = publicUrl() + "#website";
  const breadcrumbs = publicBreadcrumbs(page);
  const service = services.find(entry => entry.route === page.route);
  const copy = pageSearchCopy(page);
  const graph: Record<string, unknown>[] = [
    {
      "@type": "Organization", "@id": organizationId,
      name: "Dynamic Solvents", legalName: facts.company, url: publicUrl(),
      description: "Cape Town-based freight company handling cargo enquiries across " + facts.region + ". " + facts.availability,
      logo: { "@type": "ImageObject", "@id": publicUrl() + "#logo", url: publicUrl("/dynamic-solvents-logo.png"), width: 424, height: 299 },
      foundingDate: String(facts.established), telephone: facts.telephoneHref.replace("tel:", ""), email: facts.email,
      address: { "@type": "PostalAddress", addressLocality: "Cape Town", addressRegion: "Western Cape", addressCountry: "ZA" },
      identifier: { "@type": "PropertyValue", propertyID: "CIPC registration number", value: facts.registration },
      contactPoint: [{ "@type": "ContactPoint", contactType: "freight enquiries", telephone: facts.telephoneHref.replace("tel:", ""), email: facts.email, url: publicUrl("/contact") }],
    },
    { "@type": "WebSite", "@id": websiteId, url: publicUrl(), name: "Dynamic Solvents", publisher: { "@id": organizationId }, inLanguage: "en-ZA" },
    {
      "@type": "WebPage", "@id": url + "#webpage", url, name: copy.title, description: copy.description,
      isPartOf: { "@id": websiteId }, about: { "@id": organizationId }, inLanguage: "en-ZA",
      ...(breadcrumbs.length ? { breadcrumb: { "@id": url + "#breadcrumb" } } : {}),
      ...(service ? { mainEntity: { "@id": url + "#service" } } : {}),
    },
  ];
  if (breadcrumbs.length) graph.push({
    "@type": "BreadcrumbList", "@id": url + "#breadcrumb",
    itemListElement: breadcrumbs.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.label, item: publicUrl(item.href) })),
  });
  if (service) graph.push({
    "@type": "Service", "@id": url + "#service", name: service.title, serviceType: service.title,
    description: page.hero.intro + " " + facts.availability, url, provider: { "@id": organizationId },
  });
  return { "@context": "https://schema.org", "@graph": graph };
}

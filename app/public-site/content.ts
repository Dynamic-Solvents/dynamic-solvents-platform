import source from "../../docs/design/public-site-2026-10-01/SITE-SPEC.json";
import approvedCopy from "./copy.json";
import { teamIsPublished } from "./team-content";

export type ContentLink = { label: string; href: string; description?: string };
export type ContentItem = { title?: string; body?: string; role?: string; portrait?: string; icon?: string; href?: string; value?: string; [key: string]: unknown };
export type CopyInline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "link"; text: string; href: string };
export type CopyNode =
  | { type: "paragraph"; children: CopyInline[] }
  | { type: "list"; items: CopyInline[][] }
  | { type: "heading"; level: 3; text: string };
export type CopyBlock = { editorialLabel: string; heading: string; nodes: CopyNode[] };
export type SectionHeightMode = "N" | "F" | "C";
export type SectionLayout =
  | "three-inline" | "four-facts" | "split-photo-right" | "editorial-two-column"
  | "service-grid" | "service-grid-detailed" | "two-column-six" | "two-column-four"
  | "two-column-three" | "three-principles" | "three-numbered" | "navy-editorial"
  | "navy-split-diagram" | "navy-regional-diagram" | "four-checks-diagram"
  | "two-resource-links" | "six-team-placeholders" | "photo-editorial" | "document-panel"
  | "topic-links" | "faq-group" | "guide-step" | "static-checklist" | "navy-example-brief"
  | "cta-band" | "quiet-contact-band" | "quiet-note" | "review-notice" | "contact-form-split"
  | "quote-form-with-sidebar" | "career-application-form" | "live-careers" | "vacancy-copy"
  | "legal-reading-with-toc" | "legal-links";
export type ContentSection = {
  id: string; layout: SectionLayout; heading?: string; eyebrow?: string; body?: string[];
  items?: ContentItem[]; links?: ContentLink[]; motion?: string; tone?: string; asset?: string;
  heightMode?: SectionHeightMode; motionRole?: string; copyBlocks?: CopyBlock[]; graphicKind?: string;
  [key: string]: unknown;
};
export type PageData = { key: string; route: string; hero: { eyebrow: string; title: string; intro: string; variant: string; asset: string | null; actions: ContentLink[] }; sections: ContentSection[]; [key: string]: unknown };
export type CompanyFacts = { company: string; established: number; registration: string; location: string; region: string; availability: string; telephone: string; telephoneHref: string; email: string; emailHref: string; whatsapp: string; whatsappHref: string; hours: string };
export type ServiceData = {
  number: number;
  key: string;
  route: string;
  title: string;
  headline: string;
  asset: string;
  summary: string;
  intro: string;
  explanation: string;
  requirements: { title: string; body: string }[];
  considerations: string;
  legacyOverviewId: string;
};

type SiteSpec = {
  pages: PageData[];
  facts: CompanyFacts;
  services: ServiceData[];
  legalDocuments: Record<string, { title: string; intro: string; sections: [string, string][] }>;
  status: string;
};
type ApprovedCopy = {
  pages: { key: string; hero: PageData["hero"]; sections: { id: string; blocks: CopyBlock[] }[] }[];
  sections: Record<string, Record<string, { heightMode: SectionHeightMode; motionRole: string }>>;
  routeStories: Record<string, { sectionId: string; kind: string }>;
};

const baseline = source as unknown as SiteSpec;
const refinement = approvedCopy as unknown as ApprovedCopy;

// Keep the baseline routes, literal anchors, services and legal documents intact.
// The approved semantic overlay supplies richer nonlegal copy without runtime Markdown.
export const siteSpec: SiteSpec = {
  ...baseline,
  pages: baseline.pages.map((page) => {
    const copy = refinement.pages.find((entry) => entry.key === page.key);
    const story = refinement.routeStories[page.key];
    const hero = { ...page.hero, ...copy?.hero };
    if (!teamIsPublished) hero.actions = hero.actions.filter(action => action.href !== "/meet-the-team");
    if (page.key === "contact") {
      hero.variant = "split-ivory";
      hero.asset = "contact-cape-town";
      hero.actions = [{ label: "Send an enquiry", href: "#contact" }, { label: "Call the team", href: baseline.facts.telephoneHref }];
    } else if (page.key === "quote") {
      hero.variant = "split-ivory";
      hero.asset = "quote-container-detail";
      hero.actions = [{ label: "Start your cargo brief", href: "#form" }, { label: "Quote checklist", href: "/resources/quote-checklist" }];
    }
    return {
      ...page,
      hero,
      sections: page.sections.filter(section => teamIsPublished
        || !(["home", "about"].includes(page.key) && section.id === "people")).map((section) => {
        const blocks = copy?.sections.find((entry) => entry.id === section.id)?.blocks;
        return {
          ...section,
          ...refinement.sections[page.key]?.[section.id],
          links: section.links?.filter(link => teamIsPublished || link.href !== "/meet-the-team").map(link => page.key === "profile" && section.id === "document" && link.href.startsWith("https://drive.google.com/")
            ? { label: "Request company profile", href: "mailto:info@dynamicsolvents.co.za?subject=Company%20profile%20request" }
            : link),
          // This block documents how server vacancy branches work; it is never public copy.
          copyBlocks: section.layout === "live-careers" ? undefined : blocks,
          heading: section.layout === "live-careers" ? section.heading : blocks?.[0]?.heading ?? section.heading,
          graphicKind: story?.sectionId === section.id ? story.kind : undefined,
        };
      }),
    };
  }),
};

export function pageData(key: string): PageData {
  const page = siteSpec.pages.find((entry) => entry.key === key);
  if (!page) throw new Error("Missing approved public-site page: " + key);
  return page;
}

export function publicMetadata(key: string) {
  const page = pageData(key);
  return {
    title: page.hero.title,
    description: page.hero.intro,
    ...(!page.route.includes("[") ? { alternates: { canonical: page.route } } : {}),
    openGraph: { title: page.hero.title, description: page.hero.intro, type: "website" as const, ...(!page.route.includes("[") ? { url: page.route } : {}) },
  };
}

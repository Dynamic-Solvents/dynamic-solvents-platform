import type { ElementType, ReactNode } from "react";
import {
  ArrowRight, ArrowUpRight, Buildings, CalendarBlank, ChatCircleText, Check, Clock,
  ClipboardText, Compass, EnvelopeSimple, FileText, GlobeHemisphereEast, Handshake, MapPin,
  Package, Phone, Plus, Ruler, ShieldCheck, Snowflake, Truck, UserCircle, Warning,
} from "@phosphor-icons/react/ssr";
import { ContactForm, QuoteForm } from "./PublicEnquiryForms";
import { PlanningGraphic } from "./PlanningGraphic";
import { CopyNodes, InlineCopy, PublicCopy } from "./PublicCopy";
import { PublicHeading } from "./PublicHeading";
import { PublicLink } from "./PublicLink";
import { PublicPhoto } from "./PublicPhoto";
import { RouteGraphic } from "./RouteGraphic";
import {
  siteSpec, type ContentItem, type ContentLink, type ContentSection, type CopyNode, type PageData,
} from "./content";
import { teamMembers } from "./team-content";

const icons: Record<string, ElementType> = {
  ArrowRight, ArrowUpRight, Buildings, CalendarBlank, ChatCircleText, Check, Clock,
  ClipboardText, Compass, EnvelopeSimple, FileText, GlobeHemisphereEast, Handshake, MapPin,
  Package, Phone, Ruler, ShieldCheck, Snowflake, Truck, UserCircle, Warning,
};

function iconForTitle(title?: string): string {
  const value = (title ?? "").toLowerCase();
  if (/route|location|handover|border|access/.test(value)) return "MapPin";
  if (/timing|date|deadline|readiness|window/.test(value)) return "Clock";
  if (/document|status|safety|record|release|custom/.test(value)) return "FileText";
  if (/temperature|reefer|condition/.test(value)) return "Snowflake";
  if (/dangerous|regulated|classification/.test(value)) return "Warning";
  if (/trade|import|export|region/.test(value)) return "GlobeHemisphereEast";
  if (/weight|dimension/.test(value)) return "Ruler";
  if (/company|industry|business|manufactur/.test(value)) return "Buildings";
  if (/people|contact|team|email/.test(value)) return "UserCircle";
  return "Package";
}

function ItemIcon({ item, fallback = "Package", className }: { item?: ContentItem; fallback?: string; className?: string }) {
  const name = String(item?.icon ?? (item?.title ? iconForTitle(item.title) : fallback));
  const Icon = icons[name] ?? Package;
  return <Icon className={className} aria-hidden="true" weight="regular" />;
}

function Action({ link, variant = "text" }: { link: ContentLink; variant?: "text" | "button" | "light" }) {
  const external = /^(https?:|mailto:|tel:)/.test(link.href);
  const className = "ps-action" + (variant === "button" ? " ps-button ps-button-primary" : variant === "light" ? " ps-button ps-button-quiet" : "");
  const content = <>{link.label}<ArrowRight aria-hidden="true" /></>;
  return external
    ? <a className={className} href={link.href} target={/^https?:/.test(link.href) ? "_blank" : undefined} rel={/^https?:/.test(link.href) ? "noreferrer" : undefined}>{content}</a>
    : <PublicLink className={className} href={link.href}>{content}</PublicLink>;
}

function Links({ links, variant = "text" }: { links: ContentLink[]; variant?: "text" | "button" | "light" }) {
  if (!links.length) return null;
  return <div className={"ps-section-links ps-section-links--" + variant}>{links.map((link) => <Action key={link.href + link.label} link={link} variant={variant} />)}</div>;
}

function stableSection(section: ContentSection): boolean {
  if (section.motionRole) return section.motionRole.startsWith("static-");
  return ["faq-group", "career-application-form", "contact-form-split", "quote-form-with-sidebar", "legal-reading-with-toc", "legal-links", "quiet-note", "review-notice", "live-careers", "vacancy-copy", "static-checklist", "guide-step", "six-team-placeholders", "topic-links"].includes(section.layout);
}

function SectionHeading({ section }: { section: ContentSection }) {
  const headingLinks = section.layout === "service-grid" ? section.links ?? []
    : section.layout === "two-resource-links" && !section.copyBlocks?.length ? (section.links ?? []).slice(section.items?.length ?? 0)
      : [];
  const stable = stableSection(section);
  const introLayouts = ["service-grid-detailed", "service-grid", "two-column-six", "three-principles", "four-checks-diagram"];
  if (!section.heading && !section.eyebrow && !headingLinks.length) return null;
  return <header className={"ps-section-heading" + (headingLinks.length ? " ps-section-heading--actions" : "")}>
    <div className={headingLinks.length ? "ps-section-heading-copy" : undefined}>
      {section.eyebrow && <p className="ps-eyebrow" data-reveal={stable ? undefined : "group"}>{section.eyebrow}</p>}
      {section.heading && (stable ? <h2>{section.heading}</h2> : <PublicHeading as="h2">{section.heading}</PublicHeading>)}
      {!section.copyBlocks?.length && section.body?.length === 1 && introLayouts.includes(section.layout) && <p className="ps-section-intro" data-reveal={stable ? undefined : "group"}>{section.body[0]}</p>}
    </div>
    {headingLinks.length > 0 && <Links links={headingLinks} />}
  </header>;
}

function ItemCard({ item, index, icon = false, href, reveal = false }: { item: ContentItem; index?: number; icon?: boolean; href?: string; reveal?: boolean }) {
  const content = <>
    {icon && <ItemIcon item={item} className="ps-item-icon" />}
    {index !== undefined && <span className="ps-step-number">{String(index + 1).padStart(2, "0")}</span>}
    <div className="ps-item-copy">
      {item.title && <h3>{item.title}</h3>}
      {typeof item.body === "string" && <p>{item.body}</p>}
      {Array.isArray(item.bullets) && <ul>{(item.bullets as string[]).map((text) => <li key={text}>{text}</li>)}</ul>}
    </div>
    {href && <ArrowRight className="ps-row-arrow" aria-hidden="true" />}
  </>;
  return href
    ? <PublicLink className="ps-item-card ps-item-link" href={href} data-reveal={reveal ? "group" : undefined}>{content}</PublicLink>
    : <article className="ps-item-card" data-reveal={reveal ? "group" : undefined}>{content}</article>;
}

function SectionCopy({ section, reveal = !stableSection(section), className = "" }: { section: ContentSection; reveal?: boolean; className?: string }) {
  return section.copyBlocks?.length
    ? <PublicCopy blocks={section.copyBlocks} reveal={reveal} className={className} />
    : <div className={"ps-public-copy" + (className ? " " + className : "")}>{section.body?.map((text, index) => <p key={index} data-reveal={reveal ? "group" : undefined}>{text}</p>)}</div>;
}

function RichGroups({ section, columns = 3, numbered = false, className = "", itemIds }: {
  section: ContentSection; columns?: number; numbered?: boolean; className?: string; itemIds?: string[];
}) {
  const blocks = section.copyBlocks ?? [];
  const first = blocks[0];
  const groups = first?.nodes;
  const grouped = groups?.length && groups.every((node) => node.type === "paragraph" && node.children[0]?.type === "strong");
  if (!grouped || !groups) return <SectionCopy section={section} className={className} />;
  const reveal = !stableSection(section);
  return <div className={"ps-rich-content" + (className ? " " + className : "")}>
    <div className={"ps-rich-grid ps-rich-grid-" + columns}>{groups.map((node, index) => {
      if (node.type !== "paragraph") return null;
      const [title, ...body] = node.children;
      return <article className="ps-rich-card" id={itemIds?.[index]} key={index} data-reveal={reveal ? "group" : undefined}>
        {numbered ? <span className="ps-step-number">{String(index + 1).padStart(2, "0")}</span> : <span className="ps-short-rule" aria-hidden="true" />}
        <div><h3>{title.text}</h3><p><InlineCopy nodes={body} /></p></div>
      </article>;
    })}</div>
    {blocks.slice(1).map((block) => <div className="ps-copy-block" key={block.editorialLabel}>
      <h3 className="ps-copy-subheading" data-reveal={reveal ? "group" : undefined}>{block.heading}</h3>
      <CopyNodes nodes={block.nodes} reveal={reveal} />
    </div>)}
  </div>;
}

function ServiceRows({ detailed = false, reveal = false }: { detailed?: boolean; reveal?: boolean }) {
  return <div className={"ps-service-grid" + (detailed ? " ps-service-grid-detailed" : "")}>
    {siteSpec.services.map((service, index) => {
      const Icon = [Package, Truck, Snowflake, FileText, GlobeHemisphereEast, Warning][index] ?? Package;
      return <article id={service.legacyOverviewId} className="ps-service-row" key={service.key} data-reveal={reveal ? "group" : undefined}>
        <Icon className="ps-item-icon" aria-hidden="true" />
        <div><h3>{service.title}</h3><p>{detailed ? service.intro : service.summary}</p>
          {detailed && <><strong className="ps-prepare-label">Prepare:</strong><ul className="ps-check-list">{service.requirements.map((requirement) => <li key={requirement.title}><Check aria-hidden="true" />{requirement.title}</li>)}</ul></>}
          <PublicLink className="ps-action" href={service.route}>{detailed ? "Learn more" : "Explore service"} <ArrowRight aria-hidden="true" /></PublicLink>
        </div>
      </article>;
    })}
  </div>;
}

function TeamPlaceholders({ section }: { section: ContentSection }) {
  return <>
    {section.body?.[0] && <p className="ps-team-intro">{section.body[0]}</p>}
    <div className="ps-team-grid">{teamMembers.map((member) => <article className="ps-team-member" key={member.id} data-profile-null="true">
      <div className="ps-team-portrait"><span>Portrait to be supplied</span></div>
      <h3>Name to be confirmed</h3><p>Role to be confirmed</p><p>Biography to be supplied.</p>
    </article>)}</div>
  </>;
}

function ContactPanel({ section }: { section: ContentSection }) {
  return <div className="ps-contact-layout">
    <div className="ps-contact-methods"><SectionHeading section={section} /><SectionCopy section={section} reveal={false} /></div>
    <div className="ps-contact-form-panel"><ContactForm /></div>
  </div>;
}

function QuotePanel({ section }: { section: ContentSection }) {
  return <div className="ps-quote-layout">
    <div className="ps-quote-main"><SectionHeading section={section} /><SectionCopy section={section} reveal={false} className="ps-quote-intro" /><QuoteForm /></div>
    <aside className="ps-quote-aside">
      <article><FileText aria-hidden="true" /><div><h3>Prepare your cargo brief</h3><p>Gather the load, locations, timing and any special requirements. Mark what is still to be confirmed.</p><PublicLink href="/resources/quote-checklist" className="ps-action">Quote checklist <ArrowRight aria-hidden="true" /></PublicLink><PublicLink href="/resources/cargo-planning-guide" className="ps-action">Cargo planning guide <ArrowRight aria-hidden="true" /></PublicLink></div></article>
      <article><ChatCircleText aria-hidden="true" /><div><h3>Need help?</h3><p>Cape Town, South Africa. Monday to Saturday, 08:00–17:00 SAST.</p><a className="ps-action" href={siteSpec.facts.telephoneHref}>{siteSpec.facts.telephone} <ArrowUpRight aria-hidden="true" /></a><a className="ps-action" href={siteSpec.facts.emailHref}>{siteSpec.facts.email} <ArrowUpRight aria-hidden="true" /></a><PublicLink href="/contact" className="ps-action">Contact the team <ArrowRight aria-hidden="true" /></PublicLink></div></article>
    </aside>
  </div>;
}

function CareerRows({ section }: { section: ContentSection }) {
  const items = section.items ?? [];
  return items.length ? <div className="ps-career-list">{items.map((item) => <article key={String(item.id)}>
    <p>{[item.location, item.employment_type].filter(Boolean).join(" · ")}</p><h3>{item.title}</h3>
    {typeof item.closing_date === "string" && <p>Applications close {item.closing_date}</p>}
    <PublicLink className="ps-action" href={"/careers/" + String(item.id)}>View vacancy <ArrowRight aria-hidden="true" /></PublicLink>
  </article>)}</div> : <div className="ps-career-empty"><div><h3>{section.body?.[0]}</h3><p>{section.body?.[1]}</p><Links links={section.links ?? []} variant="button" /></div></div>;
}

function Faqs({ section }: { section: ContentSection }) {
  const pairs: { title: string; nodes: CopyNode[] }[] = [];
  for (const block of section.copyBlocks ?? []) {
    for (const node of block.nodes) {
      if (node.type === "heading") pairs.push({ title: node.text, nodes: [] });
      else if (pairs.length) pairs[pairs.length - 1].nodes.push(node);
    }
  }
  if (!pairs.length) {
    for (const item of section.items ?? []) pairs.push({ title: item.title ?? "", nodes: [{ type: "paragraph", children: [{ type: "text", text: item.body ?? "" }] }] });
  }
  return <div className="ps-faq-list">{pairs.map((item, index) => <details key={item.title} open={index === 0 && (section.id === "services-cargo" || section.id === "quotes-enquiries")}>
    <summary>{item.title}<Plus className="ps-faq-indicator" size={20} aria-hidden="true" /></summary><div className="ps-public-copy ps-faq-answer"><CopyNodes nodes={item.nodes} /></div>
  </details>)}</div>;
}

function StoryGraphic({ section, children }: { section: ContentSection; children: ReactNode }) {
  if (!section.graphicKind) return <>{children}</>;
  const figure = section.graphicKind === "home" || section.graphicKind === "coverage"
    ? <PlanningGraphic kind={section.graphicKind} /> : <RouteGraphic kind={section.graphicKind} />;
  return <div className="ps-content-and-graphic"><div className="ps-story-content">{children}</div>{figure}</div>;
}

function unreachableLayout(layout: never): never {
  throw new Error("Unimplemented approved public section layout: " + String(layout));
}

function renderSectionContent(section: ContentSection, page: PageData): ReactNode {
  const items = section.items ?? [];
  const links = section.links ?? [];
  const hasCopy = !!section.copyBlocks?.length;
  const reveal = !stableSection(section);
  const layout = section.layout;
  switch (layout) {
    case "three-inline": {
      const Heading = section.heading ? "h3" : "h2";
      return <div className="ps-facts-row">{items.map((item) => <article key={item.title}><ItemIcon item={item} fallback="GlobeHemisphereEast" /><div><Heading>{item.title}</Heading>{item.body && <p>{item.body}</p>}</div></article>)}</div>;
    }
    case "four-facts":
      return hasCopy ? <SectionCopy section={section} className="ps-company-facts" /> : <div className="ps-facts-grid">{items.map((item, index) => <article key={item.title}><ItemIcon item={item} fallback={["CalendarBlank", "MapPin", "GlobeHemisphereEast", "FileText"][index]} /><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>;
    case "split-photo-right": {
      const photo = section.asset ?? (page.key === "home" && section.id === "story" ? "home-terminal-story" : undefined);
      return <div className="ps-split-story"><div className="ps-copy"><SectionCopy section={section} /><Links links={links} /></div>{photo && <PublicPhoto asset={photo} ownerRoute={page.route} className="ps-story-photo" />}</div>;
    }
    case "editorial-two-column":
      return <div className="ps-editorial-content"><SectionCopy section={section} /><Links links={links} /></div>;
    case "service-grid":
    case "service-grid-detailed":
      return <><SectionCopy section={section} /><ServiceRows detailed={layout === "service-grid-detailed"} reveal={reveal} />{layout === "service-grid-detailed" && <Links links={links} />}</>;
    case "two-column-six":
    case "two-column-four":
    case "two-column-three":
    case "three-principles": {
      const columns = layout === "two-column-four" || layout === "two-column-six" ? 2 : 3;
      const itemIds = page.key === "industries" && section.id === "needs"
        ? ["importers-exporters", "manufacturing", "retail-distribution", "construction-projects", "temperature-sensitive", "regulated-cargo"] : undefined;
      return <>{hasCopy ? <RichGroups section={section} columns={columns} itemIds={itemIds} /> : <div className={"ps-item-grid ps-item-grid-" + (columns === 2 ? layout === "two-column-six" ? "2x3" : "2x2" : "3")}>{items.map((item) => <ItemCard item={item} key={item.title} icon reveal={reveal} />)}</div>}<Links links={links} /></>;
    }
    case "three-numbered":
      return <>{hasCopy ? <RichGroups section={section} numbered /> : <div className="ps-numbered-grid">{items.map((item, index) => <ItemCard item={item} index={index} key={item.title} reveal={reveal} />)}</div>}<Links links={links} /></>;
    case "navy-editorial":
      return <div className="ps-navy-editorial-copy"><SectionCopy section={section} /><Links links={links} variant="button" /></div>;
    case "navy-split-diagram":
    case "navy-regional-diagram":
      return <div className="ps-navy-editorial-copy"><SectionCopy section={section} /><Links links={links} variant="button" /></div>;
    case "four-checks-diagram":
      return hasCopy ? <SectionCopy section={section} /> : <div className="ps-four-checks">{items.map((item, index) => <article key={item.title} data-reveal={reveal ? "group" : undefined}><ItemIcon item={item} fallback={["Package", "ShieldCheck", "FileText", "Compass"][index]} /><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>;
    case "two-resource-links":
      return hasCopy ? <><RichGroups section={section} columns={2} /><Links links={links} /></> : <div className="ps-resource-grid">{items.map((item, index) => {
        const target = item.href ? String(item.href) : links[index]?.href;
        return <article key={item.title} data-reveal={reveal ? "group" : undefined}><ItemIcon item={item} fallback={index === 0 ? "FileText" : "ClipboardText"} /><div><h3>{item.title}</h3><p>{item.body}</p>{target && <PublicLink href={target} className="ps-action">{links[index]?.label ?? item.title} <ArrowRight aria-hidden="true" /></PublicLink>}</div></article>;
      })}</div>;
    case "six-team-placeholders":
      return <TeamPlaceholders section={section} />;
    case "photo-editorial":
      return <div className="ps-location-copy"><SectionCopy section={section} /><Links links={links} /></div>;
    case "document-panel":
      return <div className="ps-document-panel"><FileText aria-hidden="true" /><SectionCopy section={section} /><Links links={links} variant="button" /></div>;
    case "topic-links":
      return <nav className="ps-topic-links" aria-label={page.key === "cargo-guide" ? "Cargo planning guide" : "Frequently asked questions"}>{links.map((link) => <PublicLink key={link.href + link.label} href={link.href}>{link.label}<ArrowRight aria-hidden="true" /></PublicLink>)}</nav>;
    case "faq-group":
      return <Faqs section={section} />;
    case "guide-step":
      return <div className="ps-guide-reading"><SectionCopy section={section} reveal={false} /></div>;
    case "static-checklist":
      return hasCopy ? <SectionCopy section={section} reveal={false} /> : <div className="ps-static-checklist">{items.map((item) => <article key={item.title}><Check aria-hidden="true" /><div><h3>{item.title}</h3><p>{item.body}</p></div></article>)}</div>;
    case "navy-example-brief":
      return <div className="ps-brief-example"><SectionCopy section={section} reveal={false} /></div>;
    case "cta-band":
      return <div className="ps-cta-inner"><div><SectionHeading section={section} /><SectionCopy section={section} reveal={false} /></div><Links links={links} variant="button" /></div>;
    case "quiet-contact-band":
      return <div className="ps-quiet-contact"><SectionCopy section={section} reveal={false} /><Links links={links} variant="button" /></div>;
    case "quiet-note":
    case "review-notice":
      return <div className="ps-quiet-note" role={layout === "review-notice" ? "note" : undefined}><SectionCopy section={section} reveal={false} /><Links links={links} /></div>;
    case "contact-form-split":
      return <ContactPanel section={section} />;
    case "quote-form-with-sidebar":
      return <QuotePanel section={section} />;
    case "career-application-form":
      return <div className="ps-application-slot"><h2>{section.heading}</h2><SectionCopy section={section} reveal={false} /></div>;
    case "live-careers":
      return <CareerRows section={section} />;
    case "vacancy-copy":
      return <div className="ps-vacancy-copy">{section.body?.map((text, index) => <p className="ps-preserve-lines" key={index}>{text}</p>)}</div>;
    case "legal-reading-with-toc":
      return <LegalReading section={section} />;
    case "legal-links":
      return <div className="ps-legal-links">{links.map((link) => <PublicLink href={link.href} key={link.href}>{link.label}<ArrowRight aria-hidden="true" /></PublicLink>)}</div>;
    default:
      return unreachableLayout(layout);
  }
}

function LegalReading({ section }: { section: ContentSection }) {
  const all = [{ title: section.heading ?? "Overview", body: section.body?.[0] ?? "" }, ...(section.items ?? [])];
  return <div className="ps-legal-reading">
    <nav aria-label="On this page"><h2>On this page</h2>{all.map((item, index) => <a href={"#legal-" + index} key={item.title}>{item.title}</a>)}</nav>
    <div className="ps-legal-copy">{all.map((item, index) => <section id={"legal-" + index} key={item.title}><h2>{item.title}</h2><p>{item.body}</p></section>)}</div>
  </div>;
}

export function RecipeSection({ section, page, children }: { section: ContentSection; page: PageData; children?: ReactNode }) {
  const dark = section.layout.startsWith("navy-");
  const tone = section.tone === "strong" ? "ps-tone-strong" : section.tone === "light" ? "ps-tone-light" : "";
  const editorial = section.layout === "editorial-two-column" || section.layout === "navy-editorial";
  const stable = stableSection(section);
  const className = ["ps-section", "ps-layout-" + section.layout, "ps-height-" + (section.heightMode ?? "F"), dark ? "ps-section-dark" : "", tone, editorial ? "ps-editorial-chapter" : "", section.graphicKind ? "ps-section-has-graphic" : ""].filter(Boolean).join(" ");
  const content = children ?? renderSectionContent(section, page);
  const ownHeading = ["contact-form-split", "quote-form-with-sidebar", "legal-reading-with-toc", "career-application-form", "cta-band"].includes(section.layout);
  return <section id={section.id} className={className} data-height-mode={section.heightMode ?? "F"} data-no-motion={stable ? "" : undefined}>
    <div className="ps-shell">
      {!ownHeading && <SectionHeading section={section} />}
      <div className="ps-section-content">{children === undefined ? <StoryGraphic section={section}>{content}</StoryGraphic> : content}</div>
    </div>
  </section>;
}

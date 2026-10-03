"use client";

import Image from "./site-image";
import Link from "next/link";
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { EnquiryForm } from "./enquiry-form";
import {
  ArrowRight, Buildings, CalendarBlank, CaretDown, Check, ClipboardText, DownloadSimple,
  EnvelopeSimple, FileText, GlobeHemisphereEast, List, MapPin, Package, Phone,
  ShieldCheck, Snowflake, Truck, Warning, X, UserCircle,
} from "@phosphor-icons/react";
import { publicControls, publicFacts, publicFooter, publicNavigation, type MenuLink } from "./public-site/navigation";

type HeaderProps = { overlayForHomeHero?: boolean; theme?: "light" | "dark"; mobileTheme?: "light" | "home" };
type GroupLink = MenuLink & { description?: string };
type MenuColumn = { label: string; links: GroupLink[] };
type NavigationShape = {
  company: GroupLink[];
  services: { overview: GroupLink; groups: MenuColumn[]; support: GroupLink[] };
  resources: { overview: GroupLink; groups: MenuColumn[] };
  coverage: GroupLink; contact: GroupLink; login: GroupLink; primary: GroupLink;
};
const nav = publicNavigation as unknown as NavigationShape;
const footer = publicFooter as unknown as { summary: string; company: MenuLink[]; explore: MenuLink[]; resources: MenuLink[]; legal: MenuLink[]; copyright: string };
const facts = publicFacts as unknown as { company: string; location: string; telephone: string; telephoneHref: string; email: string; emailHref: string; whatsapp: string; whatsappHref: string; hours: string };
const controls = publicControls as unknown as { narrowQuoteLabel: string };

function SiteLink({ entry, onClick, className, children }: { entry: MenuLink; onClick?: () => void; className?: string; children?: ReactNode }) {
  const content = children ?? entry.label;
  return entry.href.startsWith("http") || entry.href.startsWith("mailto:") || entry.href.startsWith("tel:")
    ? <a href={entry.href} onClick={onClick} className={className} target={entry.href.startsWith("http") ? "_blank" : undefined} rel={entry.href.startsWith("http") ? "noreferrer" : undefined}>{content}</a>
    : <Link href={entry.href} onClick={onClick} className={className}>{content}</Link>;
}

function MenuPanel({ overview, groups, support, onNavigate }: { overview: GroupLink; groups: MenuColumn[]; support?: GroupLink[]; onNavigate: () => void }) {
  return <div className="ps-menu-position"><div className="ps-menu-panel" role="region" aria-label={overview.label + " links"}>
    <SiteLink entry={overview} onClick={onNavigate} className="ps-menu-overview"><FileText aria-hidden="true" /><span><strong>{overview.label}</strong><small>{overview.description}</small></span><ArrowRight aria-hidden="true" /></SiteLink>
    <div className="ps-menu-columns">{groups.map((group) => <div key={group.label} className="ps-menu-column">
      <h3>{group.label}</h3>
      {group.links.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={onNavigate} className="ps-menu-entry"><span><strong>{entry.label}</strong>{entry.description && <small>{entry.description}</small>}</span><ArrowRight aria-hidden="true" /></SiteLink>)}
    </div>)}</div>
    {support && <div className="ps-menu-support">{support.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={onNavigate} className="ps-menu-entry"><span><strong>{entry.label}</strong></span><ArrowRight aria-hidden="true" /></SiteLink>)}</div>}
  </div></div>;
}

function SimpleMenuPanel({ links, label, onNavigate }: { links: GroupLink[]; label: string; onNavigate: () => void }) {
  return <div className="ps-menu-position"><div className="ps-menu-panel ps-company-panel" role="region" aria-label={label + " links"}>
    {links.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={onNavigate} className="ps-menu-entry"><span><strong>{entry.label}</strong></span><ArrowRight aria-hidden="true" /></SiteLink>)}
  </div></div>;
}

export function SiteHeader({ overlayForHomeHero = false, theme, mobileTheme }: HeaderProps) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement | null>(null);
  const activeTheme = theme ?? "light";
  const compactTheme = mobileTheme ?? (overlayForHomeHero ? "home" : "light");

  function closeAll() {
    headerRef.current?.querySelectorAll("details[open]").forEach((element) => { (element as HTMLDetailsElement).open = false; });
  }
  function closeSummaryFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    const details = (event.target as HTMLElement).closest("details");
    if (!details?.open) return;
    event.preventDefault();
    const shouldReturn = details.contains(document.activeElement);
    details.open = false;
    if (shouldReturn) details.querySelector("summary")?.focus();
  }

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    closeAll();
    header.classList.add("ps-header-enhanced");
    const onScroll = () => header.classList.toggle("ps-header-scrolled", window.scrollY >= 48);
    const onPointer = (event: PointerEvent) => { if (!header.contains(event.target as Node)) closeAll(); };
    const onFocusOut = (event: FocusEvent) => {
      const details = (event.target as HTMLElement | null)?.closest("details");
      const next = event.relatedTarget as Node | null;
      if (details?.open && (!next || !details.contains(next))) details.open = false;
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const details = (event.target as HTMLElement | null)?.closest("details");
      if (!details?.open) return;
      const restore = details.contains(document.activeElement);
      details.open = false;
      if (restore) details.querySelector("summary")?.focus();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", onPointer);
    header.addEventListener("focusout", onFocusOut);
    header.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onPointer);
      header.removeEventListener("focusout", onFocusOut);
      header.removeEventListener("keydown", onKey);
      header.classList.remove("ps-header-enhanced", "ps-header-scrolled");
    };
  }, [pathname]);

  return <header ref={headerRef} className={"ps-header ps-header--" + activeTheme} data-hero-theme={activeTheme} data-mobile-theme={compactTheme}>
    <div className="ps-header-inner ps-shell">
      <Link href="/" className="ps-brand" aria-label="Dynamic Solvents home" onClick={closeAll}><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" priority /></Link>
      <nav className="ps-desktop-nav" aria-label="Primary navigation">
        <details name="public-desktop-menu" className="ps-nav-disclosure" data-motion-menu onKeyDown={closeSummaryFocus}><summary aria-controls="ps-company-menu">Company <CaretDown aria-hidden="true" /></summary><div id="ps-company-menu"><SimpleMenuPanel label="Company" links={nav.company} onNavigate={closeAll} /></div></details>
        <details name="public-desktop-menu" className="ps-nav-disclosure" data-motion-menu onKeyDown={closeSummaryFocus}><summary aria-controls="ps-services-menu">Services <CaretDown aria-hidden="true" /></summary><div id="ps-services-menu"><MenuPanel overview={nav.services.overview} groups={nav.services.groups} support={nav.services.support} onNavigate={closeAll} /></div></details>
        <SiteLink entry={nav.coverage} onClick={closeAll} />
        <details name="public-desktop-menu" className="ps-nav-disclosure" data-motion-menu onKeyDown={closeSummaryFocus}><summary aria-controls="ps-resources-menu">Resources <CaretDown aria-hidden="true" /></summary><div id="ps-resources-menu"><MenuPanel overview={nav.resources.overview} groups={nav.resources.groups} onNavigate={closeAll} /></div></details>
        <SiteLink entry={nav.contact} onClick={closeAll} />
      </nav>
      <Link className="ps-login-link" href={nav.login.href} onClick={closeAll}><UserCircle aria-hidden="true" />{nav.login.label}</Link>
      <Link className="ps-button ps-button-primary ps-header-quote" href={nav.primary.href} onClick={closeAll} data-narrow-label={controls.narrowQuoteLabel}>{nav.primary.label}</Link>
      <details className="ps-mobile-menu" data-motion-menu onKeyDown={closeSummaryFocus}>
        <summary aria-label="Navigation menu"><span className="ps-mobile-menu-label">Menu</span><List className="ps-menu-open-icon" aria-hidden="true" /><X className="ps-menu-close-icon" aria-hidden="true" /></summary>
        <div className="ps-mobile-menu-panel">
          <details name="public-mobile-group" data-motion-menu><summary>Company <CaretDown aria-hidden="true" /></summary><div className="ps-mobile-submenu">{nav.company.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}</div></details>
          <details name="public-mobile-group" data-motion-menu><summary>Services <CaretDown aria-hidden="true" /></summary><div className="ps-mobile-submenu"><SiteLink entry={nav.services.overview} onClick={closeAll} />{nav.services.groups.flatMap((group) => group.links).map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}{nav.services.support.map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}</div></details>
          <details name="public-mobile-group" data-motion-menu><summary>Resources <CaretDown aria-hidden="true" /></summary><div className="ps-mobile-submenu"><SiteLink entry={nav.resources.overview} onClick={closeAll} />{nav.resources.groups.flatMap((group) => group.links).map((entry) => <SiteLink key={entry.href} entry={entry} onClick={closeAll} />)}</div></details>
          <SiteLink entry={nav.coverage} onClick={closeAll} />
          <SiteLink entry={nav.contact} onClick={closeAll} />
          <SiteLink entry={nav.login} onClick={closeAll} />
          <Link className="ps-button ps-button-primary" href={nav.primary.href} onClick={closeAll}>{nav.primary.label}</Link>
        </div>
      </details>
    </div>
  </header>;
}

function FooterGroup({ title, links }: { title: string; links: MenuLink[] }) {
  return <nav className="ps-footer-group" aria-label={title}><h3>{title}</h3>{links.map((entry) => <SiteLink key={entry.href} entry={entry} />)}</nav>;
}
export function SiteFooter() {
  return <footer className="ps-footer">
    <div className="ps-footer-main ps-shell">
      <div className="ps-footer-brand"><Link href="/" aria-label="Dynamic Solvents home"><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" /></Link><p>{footer.summary}</p><strong>{facts.company}</strong></div>
      <FooterGroup title="Company" links={footer.company} />
      <FooterGroup title="Explore" links={footer.explore} />
      <FooterGroup title="Resources" links={footer.resources} />
      <div className="ps-footer-group ps-footer-contact"><h3>Contact</h3><span><MapPin aria-hidden="true" />{facts.location}</span><a href={facts.telephoneHref}><Phone aria-hidden="true" />{facts.telephone}</a><a href={facts.emailHref}><EnvelopeSimple aria-hidden="true" />{facts.email}</a><a href={facts.whatsappHref} target="_blank" rel="noreferrer"><Phone aria-hidden="true" />WhatsApp: {facts.whatsapp}</a><span><CalendarBlank aria-hidden="true" />{facts.hours}</span></div>
    </div>
    <div className="ps-footer-bottom ps-shell"><span>{footer.copyright}</span><nav aria-label="Legal information">{footer.legal.map((entry) => <SiteLink key={entry.href} entry={entry} />)}</nav></div>
  </footer>;
}

export function PageHero({ eyebrow, title, body, action = true }: { eyebrow: string; title: string; body: string; action?: boolean }) {
  return <section className="ps-hero ps-hero--ivory"><div className="ps-shell ps-hero-content"><p className="ps-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="ps-hero-intro">{body}</p>{action && <Link className="ps-button ps-button-primary" href="/request-a-quote">Request a quote <ArrowRight aria-hidden="true" /></Link>}</div></section>;
}

export function ContactForm() {
  return <EnquiryForm className="ps-enquiry-form ps-contact-form" kind="contact">
    <div className="ps-form-field"><label htmlFor="contact-name">Full name <span>*</span></label><input id="contact-name" name="name" autoComplete="name" required /></div>
    <div className="ps-form-field"><label htmlFor="contact-email">Email address <span>*</span></label><input id="contact-email" name="email" type="email" autoComplete="email" required /></div>
    <div className="ps-form-field"><label htmlFor="contact-company">Company <small>(optional)</small></label><input id="contact-company" name="company" autoComplete="organization" /></div>
    <div className="ps-form-field"><label htmlFor="contact-enquiry-type">Enquiry type <small>(optional)</small></label><select id="contact-enquiry-type" name="enquiryType" defaultValue="General enquiry">{["General enquiry", "Compliance documents", "Careers", "Partnership"].map((value) => <option key={value}>{value}</option>)}</select></div>
    <div className="ps-form-field"><label htmlFor="contact-message">Message <span>*</span></label><textarea id="contact-message" name="message" minLength={10} maxLength={4000} rows={6} required /></div>
    <label className="ps-consent"><input type="checkbox" name="consent" required /><span>I agree that these details may be used to respond to my enquiry. <b>*</b></span></label>
    <p className="ps-form-context">Read our <Link href="/legal/privacy">Privacy policy</Link>. This is an enquiry, not a confirmed booking.</p>
  </EnquiryForm>;
}

export function QuoteForm() {
  const services = [
    ["Containerised delivery", "Containerised delivery"], ["Break-bulk & consolidation", "Bulk load delivery"],
    ["Reefer container", "Reefer container"], ["Bonded cargo", "Bonded cargo"],
    ["Dangerous goods", "Dangerous goods"], ["Import / export container", "Import / export container"],
  ];
  return <EnquiryForm className="ps-enquiry-form ps-quote-form" kind="quote">
    <fieldset><legend><span aria-hidden="true">01</span>Contact details</legend><div className="ps-field-grid">
      <div className="ps-form-field"><label htmlFor="quote-name">Full name <b>*</b></label><input id="quote-name" name="name" autoComplete="name" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-company">Company name <b>*</b></label><input id="quote-company" name="company" autoComplete="organization" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-email">Email address <b>*</b></label><input id="quote-email" type="email" name="email" autoComplete="email" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-phone">Phone number <b>*</b></label><input id="quote-phone" type="tel" name="phone" autoComplete="tel" required /></div>
    </div></fieldset>
    <fieldset><legend><span aria-hidden="true">02</span>Cargo and route</legend><div className="ps-field-grid">
      <div className="ps-form-field"><label htmlFor="quote-service">Service type <b>*</b></label><select id="quote-service" name="serviceType" defaultValue="" required><option value="" disabled>Select a service type</option>{services.map(([label, value]) => <option key={value} value={value}>{label}</option>)}</select></div>
      <div className="ps-form-field"><label htmlFor="quote-cargo">Cargo description <b>*</b></label><input id="quote-cargo" name="cargo" required aria-describedby="quote-cargo-help" /><small id="quote-cargo-help">Include quantity, packaging, dimensions and weight.</small></div>
      <div className="ps-form-field"><label htmlFor="quote-collection">Collection address <b>*</b></label><input id="quote-collection" name="collection" required aria-describedby="quote-collection-help" /><small id="quote-collection-help">Include the country and exact collection location.</small></div>
      <div className="ps-form-field"><label htmlFor="quote-delivery">Delivery address <b>*</b></label><input id="quote-delivery" name="delivery" required aria-describedby="quote-delivery-help" /><small id="quote-delivery-help">Include the country and exact delivery location.</small></div>
      <div className="ps-form-field"><label htmlFor="quote-date">Preferred collection date <b>*</b></label><input id="quote-date" type="date" name="date" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-deadline">Delivery deadline <small>(optional)</small></label><input id="quote-deadline" type="date" name="deadline" /></div>
    </div></fieldset>
    <fieldset><legend><span aria-hidden="true">03</span>Handling requirements</legend>
      <div className="ps-check-grid">{[["Bonded cargo", "bonded"], ["Reefer / temperature control", "reefer"], ["Dangerous goods", "dangerousGoods"], ["Import / export movement", "importExport"]].map(([label, name]) => <label key={name}><input type="checkbox" name={name} /><span>{label}</span></label>)}</div>
      <div className="ps-form-field"><label htmlFor="quote-notes">Additional information <small>(optional)</small></label><textarea id="quote-notes" name="notes" rows={4} aria-describedby="quote-notes-help" /><small id="quote-notes-help">Tell us about access, timing, documentation or special handling needs.</small></div>
    </fieldset>
    <label className="ps-consent"><input type="checkbox" name="consent" required /><span>I agree that these details may be used to respond to my enquiry. <b>*</b></span></label>
    <p className="ps-form-context">Read our <Link href="/legal/privacy">Privacy policy</Link>. This is an enquiry, not a confirmed booking.</p>
  </EnquiryForm>;
}

export function FinalCta() {
  return <section className="ps-cta-band ps-cta-light"><div className="ps-shell ps-cta-inner"><div><p className="ps-eyebrow">Prepare your quote</p><h2>Share your cargo requirements.</h2></div><Link className="ps-button ps-button-primary" href="/request-a-quote">Request a quote <ArrowRight aria-hidden="true" /></Link></div></section>;
}

export { ArrowRight, Buildings, Check, ClipboardText, DownloadSimple, EnvelopeSimple, FileText, GlobeHemisphereEast, MapPin, Package, Phone, ShieldCheck, Snowflake, Truck, Warning, CalendarBlank, CaretDown, UserCircle, List, X };

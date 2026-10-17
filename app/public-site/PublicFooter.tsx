/* eslint-disable @next/next/no-img-element -- Pre-exported, dimensioned logo; hosting has no image transformation binding. */
import { ArrowUpRight, Clock, EnvelopeSimple, MapPin, Phone, WhatsappLogo } from "@phosphor-icons/react/ssr";
import { PublicLink } from "./PublicLink";
import { PublicLoginLink } from "./PublicLoginLink";
import { publicFacts, publicFooter, type MenuLink } from "./navigation";

function FooterGroup({ title, links }: { title: string; links: MenuLink[] }) {
  return (
    <nav className="ps-footer-group" aria-label={title} data-public-footer-reveal>
      <h3>{title}</h3>
      {links.map((entry) => <PublicLink key={entry.href} href={entry.href}>{entry.label}</PublicLink>)}
    </nav>
  );
}

export function PublicFooter() {
  const facts = publicFacts;
  const legal = [...publicFooter.legal, { label: "PAIA", href: "/legal/paia" }];
  return (
    <footer className="ps-footer" data-public-footer>
      <div className="ps-footer-main ps-shell">
        <div className="ps-footer-brand" data-public-footer-reveal>
          <PublicLink href="/" aria-label="Dynamic Solvents home"><img src="/dynamic-solvents-logo.webp" width={424} height={299} alt="Dynamic Solvents" loading="lazy" decoding="async" /></PublicLink>
          <p>{publicFooter.summary}</p>
          <p className="ps-footer-tagline">Freight planning with care.</p>
        </div>
        <FooterGroup title="Services" links={publicFooter.services} />
        <FooterGroup title="Who we help" links={publicFooter.industries} />
        <FooterGroup title="Company" links={publicFooter.company} />
        <FooterGroup title="Resources" links={publicFooter.resources} />
        <div className="ps-footer-group ps-footer-contact">
          <h3>Contact</h3>
          <a href={facts.telephoneHref}><Phone aria-hidden="true" />{facts.telephone}</a>
          <a href={facts.emailHref}><EnvelopeSimple aria-hidden="true" /><span>{facts.email}</span></a>
          <a href={facts.whatsappHref} target="_blank" rel="noreferrer"><WhatsappLogo aria-hidden="true" /><span>WhatsApp: {facts.whatsapp}</span></a>
          <p className="ps-footer-contact-detail"><Clock aria-hidden="true" /><span>{facts.hours}</span></p>
          <p className="ps-footer-contact-detail"><MapPin aria-hidden="true" /><span><strong>Legal &amp; PAIA correspondence</strong>{facts.legalAddress}</span></p>
          <div className="ps-footer-contact-actions">
            <PublicLink href="/request-a-quote" className="ps-footer-quote">Request a quote <ArrowUpRight aria-hidden="true" /></PublicLink>
            <PublicLoginLink>Login</PublicLoginLink>
          </div>
        </div>
      </div>
      <div className="ps-footer-bottom ps-shell">
        <span>{publicFooter.copyright}</span>
        <nav aria-label="Legal information">
          {legal.map((entry) => <PublicLink key={entry.href} href={entry.href}>{entry.label}</PublicLink>)}
          <PublicLink href="/legal/cookies#cookie-settings" data-cookie-settings>Cookie settings</PublicLink>
        </nav>
      </div>
    </footer>
  );
}

import Image from "../site-image";
import { PublicLink } from "./PublicLink";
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
          <PublicLink href="/" aria-label="Dynamic Solvents home"><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" /></PublicLink>
          <p>{publicFooter.summary}</p>
        </div>
        <FooterGroup title="Company" links={publicFooter.company} />
        <FooterGroup title="Explore" links={publicFooter.explore} />
        <FooterGroup title="Resources" links={publicFooter.resources} />
        <div className="ps-footer-group ps-footer-contact">
          <h3>Contact</h3>
          <a href={facts.telephoneHref}>{facts.telephone}</a>
          <a href={facts.emailHref}>{facts.email}</a>
          <a href={facts.whatsappHref} target="_blank" rel="noreferrer">WhatsApp: {facts.whatsapp}</a>
          <p>{facts.location}<br />{facts.hours}</p>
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

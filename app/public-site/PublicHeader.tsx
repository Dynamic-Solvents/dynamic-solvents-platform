/* eslint-disable @next/next/no-img-element -- Pre-exported, dimensioned logo; hosting has no image transformation binding. */
import { ArrowRight, ArrowUpRight, CaretDown, List, Plus, X } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import { PublicLink } from "./PublicLink";
import { PublicLoginLink } from "./PublicLoginLink";
import { PublicNavigationBehavior } from "./PublicNavigationBehavior";
import { publicControls, publicNavigation, type MenuLink } from "./navigation";

export type PublicHeaderProps = {
  theme?: "light" | "dark";
  mobileTheme?: "light" | "home" | "dark";
  overlayForHomeHero?: boolean;
};

type MenuColumn = { label: string; links: MenuLink[] };

function MenuEntry({ entry, overview = false }: { entry: MenuLink; overview?: boolean }) {
  return (
    <PublicLink href={entry.href} className={overview ? "ps-menu-overview" : "ps-menu-entry"} data-public-row>
      <span><strong>{entry.label}</strong>{entry.description && <small>{entry.description}</small>}</span>
      <ArrowRight size={16} aria-hidden="true" />
    </PublicLink>
  );
}

function GroupedMenu({ overview, groups, support }: { overview: MenuLink; groups: MenuColumn[]; support?: MenuLink[] }) {
  return (
    <>
      <MenuEntry entry={overview} overview />
      <div className="ps-menu-columns">
        {groups.map((group) => <div className="ps-menu-column" key={group.label}>
          <h3>{group.label}</h3>
          {group.links.map((entry) => <MenuEntry entry={entry} key={entry.href} />)}
        </div>)}
      </div>
      {support && <div className="ps-menu-support">{support.map((entry) => <MenuEntry entry={entry} key={entry.href} />)}</div>}
    </>
  );
}

function DesktopGroup({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <details className="ps-nav-disclosure" name="public-desktop-menu" data-public-disclosure="desktop">
      <summary id={id + "-summary"} aria-controls={id}>
        {label}<CaretDown className="ps-disclosure-icon" size={16} aria-hidden="true" />
      </summary>
      <div id={id} className="ps-menu-position ps-desktop-menu-position" data-public-panel>
        <div className={"ps-menu-panel" + (label === "Company" ? " ps-company-panel" : "")} role="region" aria-labelledby={id + "-summary"}>
          {children}
        </div>
      </div>
    </details>
  );
}

function CompactGroup({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <details name="public-mobile-group" data-public-disclosure="compact-group" data-public-row>
      <summary id={id + "-summary"} aria-controls={id}>
        {label}<Plus className="ps-disclosure-icon" size={24} aria-hidden="true" />
      </summary>
      <div id={id} className="ps-mobile-submenu" data-public-panel>
        <div className="ps-mobile-submenu-inner" role="region" aria-labelledby={id + "-summary"}>{children}</div>
      </div>
    </details>
  );
}

/** Complete native disclosures are rendered on the server; motion is a scoped enhancement. */
export function PublicHeader({ theme = "light", mobileTheme, overlayForHomeHero = false }: PublicHeaderProps) {
  const compactTheme = mobileTheme ?? (overlayForHomeHero ? "home" : theme);
  const nav = publicNavigation;
  return (
    <header id="public-header" className={"ps-header ps-header--" + theme} data-public-navigation data-hero-theme={theme} data-mobile-theme={compactTheme}>
      <div className="ps-header-inner ps-shell">
        <PublicLink href="/" className="ps-brand" aria-label="Dynamic Solvents home">
          <img src="/dynamic-solvents-logo.webp" width={424} height={299} alt="Dynamic Solvents" fetchPriority="high" />
        </PublicLink>
        <nav className="ps-desktop-nav" aria-label="Primary navigation">
          <DesktopGroup label="Company" id="ps-company-menu">{nav.company.map((entry) => <MenuEntry entry={entry} key={entry.href} />)}</DesktopGroup>
          <DesktopGroup label="Services" id="ps-services-menu"><GroupedMenu overview={nav.services.overview} groups={nav.services.groups} support={nav.services.support} /></DesktopGroup>
          <PublicLink href={nav.coverage.href}>{nav.coverage.label}</PublicLink>
          <DesktopGroup label="Resources" id="ps-resources-menu"><GroupedMenu overview={nav.resources.overview} groups={nav.resources.groups} /></DesktopGroup>
          <PublicLink href={nav.contact.href}>{nav.contact.label}</PublicLink>
        </nav>
        <PublicLoginLink className="ps-login-link">{nav.login.label}</PublicLoginLink>
        <PublicLink className="ps-button ps-button-primary ps-header-quote" href={nav.primary.href} aria-label={nav.primary.label}>
          <span className="ps-quote-label">{nav.primary.label}</span><span className="ps-quote-narrow-label" aria-hidden="true">{publicControls.narrowQuoteLabel}</span>
          <ArrowUpRight size={20} aria-hidden="true" />
        </PublicLink>
        <details className="ps-mobile-menu" data-public-disclosure="compact-main">
          <summary aria-label="Open navigation" aria-controls="ps-compact-navigation" id="ps-compact-navigation-summary">
            <span className="ps-menu-toggle-icons" aria-hidden="true"><List className="ps-menu-open-icon" size={24} /><X className="ps-menu-close-icon" size={24} /></span>
          </summary>
          <div className="ps-mobile-menu-panel" id="ps-compact-navigation" data-public-panel>
            <nav className="ps-compact-nav" aria-label="Compact primary navigation">
              <CompactGroup label="Company" id="ps-mobile-company-menu">{nav.company.map((entry) => <MenuEntry entry={entry} key={entry.href} />)}</CompactGroup>
              <CompactGroup label="Services" id="ps-mobile-services-menu"><GroupedMenu overview={nav.services.overview} groups={nav.services.groups} support={nav.services.support} /></CompactGroup>
              <CompactGroup label="Resources" id="ps-mobile-resources-menu"><GroupedMenu overview={nav.resources.overview} groups={nav.resources.groups} /></CompactGroup>
              <PublicLink href={nav.coverage.href} data-public-row>{nav.coverage.label}</PublicLink>
              <PublicLink href={nav.contact.href} data-public-row>{nav.contact.label}</PublicLink>
              <PublicLoginLink data-public-row>{nav.login.label}</PublicLoginLink>
              <PublicLink className="ps-button ps-button-primary" href={nav.primary.href} data-public-row>{nav.primary.label}<ArrowUpRight size={20} aria-hidden="true" /></PublicLink>
            </nav>
          </div>
        </details>
      </div>
      <PublicNavigationBehavior />
    </header>
  );
}

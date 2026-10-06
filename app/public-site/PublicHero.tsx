import { ArrowUpRight } from "@phosphor-icons/react/ssr";
import type { PageData } from "./content";
import { PublicPhoto } from "./PublicPhoto";
import { PublicHeading } from "./PublicHeading";
import { PublicLink } from "./PublicLink";
import { RouteGraphic } from "./RouteGraphic";

const splitPages = new Set(["about", "safety", "resources", "careers", "containerised", "break-bulk", "reefer", "bonded", "import-export", "dangerous-goods", "contact", "quote"]);

export function heroPresentation(page: PageData, asset: string | null = page.hero.asset) {
  const layout = asset ? splitPages.has(page.key) ? "split" : "landscape" : "ivory";
  const dark = layout === "landscape" && page.hero.variant === "photo-dark";
  return { layout, dark };
}

export function PublicHero({ page, assetOverride, copyOverride, imagePriority = true }: {
  page: PageData; assetOverride?: string | null; copyOverride?: { title: string; intro: string }; imagePriority?: boolean;
}) {
  const hero = page.hero;
  const asset = assetOverride === undefined ? hero.asset : assetOverride;
  const title = copyOverride?.title ?? hero.title;
  const intro = copyOverride?.intro ?? hero.intro;
  const { layout, dark } = heroPresentation(page, asset);
  const motif = page.key === "legal" ? "legal-" + page.route.split("/").at(-1) : page.key;
  const motifs = new Set(["team", "faqs", "cargo-guide", "quote-checklist", "legal-privacy", "legal-popia", "legal-terms", "legal-cookies", "legal-accessibility", "legal-paia"]);
  const stable = page.key === "vacancy";

  return (
    <section id="public-opening" className={"ps-hero ps-hero--" + layout + (dark ? " ps-hero-dark" : "") + (page.key === "home" ? " ps-hero--home" : "")}
      data-motion-hero="" data-no-motion={stable ? "" : undefined}>
      {asset && layout === "landscape" && <PublicPhoto asset={asset} ownerRoute={page.route} className="ps-hero-image" priority={imagePriority} sizes="100vw" />}
      <div className={"ps-shell ps-hero-grid" + (layout === "landscape" ? " ps-hero-grid--landscape" : "")}>
        <div className="ps-hero-content">
          <p className="ps-eyebrow" data-hero-eyebrow="">{hero.eyebrow}</p>
          <PublicHeading as="h1" motion={!stable}>{title}</PublicHeading>
          <p className="ps-hero-intro">{intro}</p>
          {hero.actions.length > 0 && <div className="ps-hero-actions">
            {hero.actions.map((action, index) => <PublicLink key={action.href + action.label} href={action.href}
              className={"ps-button " + (index === 0 ? "ps-button-primary" : "ps-button-quiet")}>
              {action.label}<ArrowUpRight aria-hidden="true" />
            </PublicLink>)}
          </div>}
        </div>
        {asset && layout === "split" && <PublicPhoto asset={asset} ownerRoute={page.route} className="ps-hero-photo" priority={imagePriority} sizes="(min-width:900px) 45vw, 100vw" />}
        {!asset && motifs.has(motif) && <div className="ps-hero-motif"><RouteGraphic kind={motif} animate={false} /></div>}
      </div>
    </section>
  );
}

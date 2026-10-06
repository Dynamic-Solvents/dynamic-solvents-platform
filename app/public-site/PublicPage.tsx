import { Fragment, type ReactNode } from "react";
import { PublicHero, heroPresentation } from "./PublicHero";
import type { ContentSection, PageData } from "./content";
import { RecipeSection } from "./Sections";
import { PublicHeader } from "./PublicHeader";
import { PublicFooter } from "./PublicFooter";
import { CookiePreferences } from "./CookiePreferences";
import { PublicNavigationPending } from "./PublicNavigationPending";
import { MotionEffects } from "../motion-effects";
import { publicAssets } from "./asset-map.generated";
import { PublicStructuredData } from "./PublicStructuredData";
import { PublicBreadcrumbs } from "./PublicBreadcrumbs";

export function PublicFrame({ children, theme = "light", page, overrides, includeMotion = true }: {
  children: ReactNode; theme?: "light" | "dark"; page?: PageData; overrides?: Record<string, ReactNode>; includeMotion?: boolean;
}) {
  const sections = page?.sections ?? [];
  return (
    <div id="public-site" className={"public-site" + (page?.key === "home" ? " ps-home" : "")} data-page={page?.key ?? "login"}>
      <a className="ps-skip-link" href="#public-main">Skip to content</a>
      {page && <PublicStructuredData page={page} />}
      <PublicNavigationPending rootId="public-site">
      <PublicHeader theme={page ? heroPresentation(page).dark ? "dark" : "light" : theme} />
      <div className="ps-page-content">
        <main className="ps-main" id="public-main">
          {page && <PublicHero page={page} />}
          {page && <PublicBreadcrumbs page={page} />}
          {sections.map((section: ContentSection) => Object.hasOwn(overrides ?? {}, section.id)
            ? <Fragment key={section.id}>{overrides?.[section.id]}</Fragment>
            : <RecipeSection key={section.id} section={section} page={page!} />)}
          {children}
        </main>
      </div>
      <PublicFooter />
      <CookiePreferences rootId="public-site" />
      {includeMotion && <MotionEffects rootId="public-site" />}
      </PublicNavigationPending>
    </div>
  );
}

export function PublicPage({ page, overrides = {}, heroAsset, heroCopy, after = null }: {
  page: PageData; overrides?: Record<string, ReactNode>; heroAsset?: string | null; heroCopy?: { title: string; intro: string }; after?: ReactNode;
}) {
  const asset = heroAsset === undefined ? page.hero.asset : heroAsset;
  const displayPage = heroCopy ? { ...page, hero: { ...page.hero, ...heroCopy } } : page;
  if (asset) {
    const image = publicAssets[asset as keyof typeof publicAssets];
    if (!image || image.ownerRoute !== page.route) throw new Error("Page " + page.route + " cannot use image " + asset);
  }
  return (
    <div id="public-site" className={"public-site" + (page.key === "home" ? " ps-home" : "")} data-page={page.key}>
      <a className="ps-skip-link" href="#public-main">Skip to content</a>
      <PublicStructuredData page={displayPage} />
      <PublicNavigationPending rootId="public-site">
      <PublicHeader theme={heroPresentation(page, asset).dark ? "dark" : "light"} mobileTheme={page.key === "home" ? "home" : "light"} overlayForHomeHero={page.key === "home"} />
      <main className="ps-main" id="public-main">
        <PublicHero page={page} assetOverride={asset} copyOverride={heroCopy} />
        <PublicBreadcrumbs page={displayPage} />
        {page.sections.map((section: ContentSection) => Object.hasOwn(overrides, section.id)
          ? <Fragment key={section.id}>{overrides[section.id]}</Fragment>
          : <RecipeSection key={section.id} section={section} page={page} />)}
        {after}
      </main>
      <PublicFooter />
      <CookiePreferences rootId="public-site" />
      <MotionEffects rootId="public-site" />
      </PublicNavigationPending>
    </div>
  );
}

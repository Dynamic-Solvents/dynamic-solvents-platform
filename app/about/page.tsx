"use client";

import { media } from "../ds/marketing/media";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import { Picture } from "../site-image";
import { FinalCta, PageHero, SiteFooter, SiteHeader, Check } from "../site-components";

export default function AboutPage() {
  return <PageTemplate><SiteHeader /><main><PageHero asset={media["ABT-01"]} mobile={media["ABT-01-portrait"]} eyebrow="About Dynamic Solvents" title="A logistics partner built around accountable delivery." body="Established in 2021, we help businesses move containerised, bulk, reefer and regulated cargo across South Africa and sub-Saharan Africa." />
    <section className="two-column shell section-pad"><div><p className="eyebrow">Our commitment</p><h2>Operational discipline from request to handover.</h2><p className="lead">Dynamic Solvents plans each movement around cargo requirements, route, documentation and delivery timing, with on-time and in-full delivery as the operating aim.</p><ul className="check-list"><li><Check /> Human-reviewed cargo requirements</li><li><Check /> Clear route and handling confirmation</li><li><Check /> Safety and documentation at every handover</li><li><Check /> Responsive communication throughout</li></ul></div><div className="rounded-image"><Picture asset={{ path: "/media/story-truck-branded-v3", width: 1122, height: 1402, alt: "Illustrative container truck with Dynamic Solvents branding on the cab" }} /></div></section>
    <section className="values-section"><div className="shell"><p className="eyebrow">What guides us</p><h2>Trust is earned in the details.</h2><div className="value-grid"><article><div className="td-card-photo"><Picture asset={media["ABT-02"]} /></div><span>01</span><h3>Reliability</h3><p>Plans and communication built around the realities of your cargo and route.</p></article><article><div className="td-card-photo"><Picture asset={media["ABT-03"]} /></div><span>02</span><h3>Safety</h3><p>Handling and documentation requirements reviewed before movement.</p></article><article><div className="td-card-photo"><Picture asset={media["ABT-04"]} /></div><span>03</span><h3>Professionalism</h3><p>A responsive, accountable partner for procurement and operations teams.</p></article></div></div></section><FinalCta /></main><SiteFooter /></PageTemplate>;
}

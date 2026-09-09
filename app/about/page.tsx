"use client";

import Image from "../site-image";
import { FinalCta, PageHero, SiteFooter, SiteHeader, Check } from "../site-components";

export default function AboutPage() {
  return <><SiteHeader /><main><PageHero eyebrow="About Dynamic Solvents" title="A logistics partner built around accountable delivery." body="Established in 2021, we help businesses move containerised, bulk, reefer and regulated cargo across South Africa and sub-Saharan Africa." />
    <section className="two-column shell section-pad"><div><p className="eyebrow">Our commitment</p><h2>Operational discipline from request to handover.</h2><p className="lead">Dynamic Solvents plans each movement around cargo requirements, route, documentation and delivery timing, with on-time and in-full delivery as the operating aim.</p><ul className="check-list"><li><Check /> Human-reviewed cargo requirements</li><li><Check /> Clear route and handling confirmation</li><li><Check /> Safety and documentation at every handover</li><li><Check /> Responsive communication throughout</li></ul></div><div className="rounded-image"><picture><source srcSet="/media/human-handover.avif" type="image/avif"/><Image src="/media/human-handover.webp" fill sizes="(max-width: 900px) 100vw, 50vw" alt="Illustrative scene of two people reviewing a cargo handover" /></picture></div></section>
    <section className="values-section"><div className="shell"><p className="eyebrow">What guides us</p><h2>Trust is earned in the details.</h2><div className="value-grid"><article><span>01</span><h3>Reliability</h3><p>Plans and communication built around the realities of your cargo and route.</p></article><article><span>02</span><h3>Safety</h3><p>Handling and documentation requirements reviewed before movement.</p></article><article><span>03</span><h3>Professionalism</h3><p>A responsive, accountable partner for procurement and operations teams.</p></article></div></div></section><FinalCta /></main><SiteFooter /></>;
}

"use client";

import Link from "next/link";
import { ArrowRight, FinalCta, PageHero, SiteFooter, SiteHeader, services } from "../site-components";

export default function ServicesPage() {
  return <><SiteHeader /><main><PageHero eyebrow="Logistics services" title="The right controls for every cargo movement." body="From port containers and bulk loads to reefers and regulated goods, we assess the route and handling requirements before dispatch." />
    <section className="shell section-pad service-list">{services.map(({ icon: Icon, title, body, id }, index) => <article id={id} key={id}><div className="service-index">0{index + 1}</div><Icon /><div><h2>{title}</h2><p>{body}</p><ul><li>Requirements reviewed by operations</li><li>Route and timing confirmation</li><li>Documentation aligned to the movement</li></ul></div><Link className="button button-secondary" href="/request-a-quote">Quote this service <ArrowRight /></Link></article>)}</section>
    <section className="coverage-band"><div className="shell"><div><p className="eyebrow">Regional delivery</p><h2>Road-freight movements across South Africa and sub-Saharan Africa.</h2><p>Every request is subject to cargo, route and operational review.</p></div><Link className="button button-primary" href="/contact">Discuss your route <ArrowRight /></Link></div></section><FinalCta /></main><SiteFooter /></>;
}

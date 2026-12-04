"use client";
import { Picture } from "../site-image";

import { media } from "../ds/marketing/media";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import Link from "next/link";
import { ArrowRight, FinalCta, PageHero, SiteFooter, SiteHeader, services } from "../site-components";

const photos = [media["SVC-01"], media["SVC-02"], media["SVC-03"], media["SVC-04"], media["SVC-05"], media["SVC-06"]] as const;

export default function ServicesPage() {
  return <PageTemplate><SiteHeader /><main><PageHero asset={{ path: "/media/hero-regional-road", width: 1672, height: 941, alt: "Illustrative elevated view of regional road freight" }} eyebrow="Logistics services" title="The right controls for every cargo movement." body="From port containers and bulk loads to reefers and regulated goods, we assess the route and handling requirements before dispatch." />
    <section className="shell section-pad service-list">{services.map(({ icon: Icon, title, body, id }, index) => <article id={id} key={id}><div className="td-card-photo"><Picture asset={photos[index]} /></div><div className="service-index">0{index + 1}</div><Icon /><div><h2>{title}</h2><p>{body}</p><ul><li>Requirements reviewed by operations</li><li>Route and timing confirmation</li><li>Documentation aligned to the movement</li></ul></div><Link className="button button-secondary" href="/request-a-quote">Quote this service <ArrowRight /></Link></article>)}</section>
    <section className="coverage-band"><div className="shell"><div><p className="eyebrow">Regional delivery</p><h2>Road-freight movements across South Africa and sub-Saharan Africa.</h2><p>Every request is subject to cargo, route and operational review.</p></div><Link className="button button-primary" href="/contact">Discuss your route <ArrowRight /></Link></div></section><FinalCta /></main><SiteFooter /></PageTemplate>;
}

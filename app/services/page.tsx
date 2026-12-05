"use client";
import { Picture } from "../site-image";

import { media } from "../ds/marketing/media";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import Link from "next/link";
import { ArrowRight, Check, FinalCta, OnThisPage, PageHero, SiteFooter, SiteHeader, services } from "../site-components";

const photos = [media["SVC-01"], media["SVC-02"], media["SVC-03"], media["SVC-04"], media["SVC-05"], media["SVC-06"]] as const;

export default function ServicesPage() {
  return <PageTemplate><SiteHeader /><main><PageHero crumb={["Services"]} asset={{ path: "/media/hero-regional-road", width: 1672, height: 941, alt: "Illustrative elevated view of regional road freight" }} eyebrow="Logistics services" title="The right controls for every cargo movement." body="From port containers and bulk loads to reefers and regulated goods, we assess the route and handling requirements before dispatch." />
    <section className="ip-svc-layout"><OnThisPage className="ip-hide-m" links={services.map(({ id, title }) => [`#${id}`, title])} />
      <div className="ip-svc-list">{services.map(({ title, body, id }, index) => <article id={id} key={id} className="ip-svc" data-tone={["white", "blue", "navy"][index % 3]} data-flip={index % 2 === 1}>
        <div className="ip-svc-photo"><Picture asset={photos[index]} /></div>
        <div className="ip-svc-copy"><span className="ip-num">0{index + 1}</span><h2>{title}</h2><p>{body}</p>
          <ul className="ip-checks"><li><Check />Requirements reviewed by operations</li><li><Check />Route and timing confirmation</li><li><Check />Documentation aligned to the movement</li></ul>
          <Link className="ip-arrow" href="/request-a-quote">Quote this service <ArrowRight weight="bold" /></Link></div></article>)}</div></section>
    <section className="ip-band ip-coverage"><div className="ip-band-photo"><Picture asset={{ path: "/media/regional-road-v1-first", width: 1920, height: 1080, alt: "Illustrative aerial view of a regional road through open country" }} /></div>
      <div className="ip-band-in ip-band-row"><div><p className="eyebrow">Regional delivery</p><h2>Road-freight movements across South Africa and <em>sub-Saharan Africa.</em></h2><p>Every request is subject to cargo, route and operational review.</p></div><Link className="button ip-pill-white" href="/contact">Discuss your route <ArrowRight weight="bold" /></Link></div></section>
    <FinalCta /></main><SiteFooter /></PageTemplate>;
}

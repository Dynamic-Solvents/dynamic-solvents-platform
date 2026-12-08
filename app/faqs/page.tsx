"use client";

import { media } from "../ds/marketing/media";
import type { CSSProperties } from "react";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import { Picture } from "../site-image";
import { PageHero, SiteFooter, SiteHeader } from "../site-components";

const faqs=[['Which areas do you cover?','Dynamic Solvents supports deliveries across South Africa and Southern Africa, subject to route and cargo review.'],['What information is needed for a quote?','Cargo type, collection address, delivery address, timing and any bonded, reefer or dangerous goods requirements.'],['Can you give an instant price?','No. Final pricing, availability and cargo acceptance are confirmed by the operations team after reviewing your requirements.'],['Do you transport reefers?','Yes. Reefer and refrigerated container movements are one of the company’s core service areas.'],['Can we request company and compliance documents?','Yes. Relevant company, safety, cargo handling and delivery documentation can be requested for onboarding or operational review.'],['Do you handle bonded and dangerous goods?','These movements are assessed individually. Requirements must be reviewed and accepted before confirmation.']];
export default function FaqPage(){return <PageTemplate><SiteHeader/><main><PageHero crumb={["FAQs"]} asset={media["RES-01"]} mobile={media["RES-01-portrait"]} eyebrow="Frequently asked questions" title="Clear answers before your cargo moves." body="Start here, then send the details of your route and cargo for a confirmed response."/><section className="ip-faq"><div className="faq-list ip-faq-list">{faqs.map(([q,a],index)=><details key={q} open={index<2} data-reveal="up" style={{"--reveal-i":index} as CSSProperties}><summary>{q}</summary><p>{a}</p></details>)}</div><div className="ip-faq-photo ip-hide-m" data-reveal="zoom"><Picture asset={media["SVC-01"]} /></div></section></main><SiteFooter/></PageTemplate>}

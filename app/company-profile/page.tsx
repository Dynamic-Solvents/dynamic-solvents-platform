"use client";
import { Picture } from "../site-image";

import { media } from "../ds/marketing/media";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import Link from "next/link";
import { ArrowRight, PageHero, SiteFooter, SiteHeader } from "../site-components";

export default function ProfilePage(){return <PageTemplate><SiteHeader/><main><PageHero crumb={["Company profile"]} asset={media["CPR-01"]} mobile={media["CPR-01-portrait"]} eyebrow="Company profile & documents" title="Information for procurement review." body="Review our approved company overview and contact the team for movement-specific supporting information."/>
  <section className="ip-split ip-profile"><article className="ip-navy-card" data-reveal="left"><h2>Company profile</h2><p>Dynamic Solvents (Pty) Ltd, registration number 2021/480980/07, was established in 2021 and provides road-freight services across sub-Saharan Africa.</p><a className="button button-primary" href="https://drive.google.com/file/d/1K3IZPls4PVwFxZejKd3itLHNHa8EHQLq/view" target="_blank" rel="noreferrer">View company profile <ArrowRight weight="bold"/></a></article><div className="ip-split-photo" data-reveal="right"><Picture asset={media["CPR-02"]} /></div></section>
  <section className="ip-grid-2 ip-profile-cards"><article data-tone="blue" data-reveal="left"><h2>Transport capability</h2><p>Services include general break-bulk and consolidation cargo, containers, reefers, dangerous goods and bonded goods. The fleet includes flat-deck trailers, skeletal triaxles and heavy-duty trucks.</p><Link className="button ip-pill-ink" href="/services">Explore services <ArrowRight weight="bold"/></Link></article><article data-tone="white" data-reveal="right"><h2>Visibility and safety</h2><p>Company vehicles are fitted with a tracking system monitored around the clock. Cargo acceptance and supporting documents remain subject to movement-specific review.</p><Link className="ip-arrow" href="/safety-compliance">Review our approach <ArrowRight weight="bold"/></Link></article></section></main><SiteFooter/></PageTemplate>}

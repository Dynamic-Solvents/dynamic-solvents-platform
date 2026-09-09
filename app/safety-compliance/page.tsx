"use client";

import Image from "../site-image";
import Link from "next/link";
import { ArrowRight, Check, FinalCta, PageHero, ShieldCheck, SiteFooter, SiteHeader, Warning, FileText } from "../site-components";

export default function SafetyPage() {
  return <><SiteHeader /><main><PageHero eyebrow="Safety & compliance" title="Compliance you can verify. Documents you can request." body="Cargo, route and documentation requirements are reviewed before acceptance and dispatch, with human confirmation at every stage." />
    <section className="shell section-pad compliance-grid"><article><Warning /><h2>Dangerous goods</h2><p>Requirements are assessed before cargo acceptance, routing and equipment confirmation.</p></article><article><ShieldCheck /><h2>Bonded cargo</h2><p>Controlled cargo movement supported by route, customs and documentation requirements.</p></article><article><FileText /><h2>Documentation</h2><p>Relevant company and operational documents will be shared only after review and approval.</p></article></section>
    <section className="proof-section safety-proof"><div className="proof-image"><Image src="/compliance-dossier.png" fill sizes="(max-width: 900px) 100vw, 50vw" alt="Illustrative cargo review documentation" /></div><div className="proof-copy"><p className="eyebrow">Supplier onboarding</p><h2>Prepare the right review<span>.</span></h2><p>Tell us what your procurement or operational review requires. Any supporting material remains subject to company approval.</p><ul><li><Check /> Company information request</li><li><Check /> Safety-process questions</li><li><Check /> Cargo handling requirements</li><li><Check /> Delivery and handover requirements</li></ul><Link className="button button-outline-light" href="/contact">Discuss requirements <ArrowRight /></Link></div></section>
    <section className="shell section-pad"><p className="eyebrow">Operational control</p><h2>Four checks across every movement.</h2><div className="process-grid"><div><span>01</span><h3>Review</h3><p>Assess cargo, route and handling needs.</p></div><div><span>02</span><h3>Confirm</h3><p>Agree timing, documents and controls.</p></div><div><span>03</span><h3>Monitor</h3><p>Manage the movement through dispatch.</p></div><div><span>04</span><h3>Complete</h3><p>Close out delivery and handover.</p></div></div></section><FinalCta /></main><SiteFooter /></>;
}

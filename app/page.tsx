"use client";
import Image from "./site-image";
import Link from "next/link";
import { ArrowRight, SiteFooter, SiteHeader } from "./site-components";
import { MotionEffects } from "./motion-effects";

const services = [
  ["Containerised freight", "/hero-port-truck.png", "Illustrative image of a freight vehicle at a port"],
  ["Reefer logistics", "/container-yard.png", "Illustrative container-handling image"],
  ["Bulk cargo", "/container-yard.png", "Illustrative cargo-handling image"],
  ["Cargo coordination", "/compliance-dossier.png", "Illustrative cargo documentation"],
];

export default function Home() {
  return <><MotionEffects/><SiteHeader/><main className="editorial-home">
    <section className="editorial-hero">
      <div className="hero-media"><Image src="/hero-port-truck.png" fill priority sizes="100vw" alt="Illustrative image of a freight vehicle at a port" data-parallax/></div>
      <div className="hero-title" data-reveal><p className="eyebrow">South & Southern Africa logistics</p><h1>Freight<br/><span>that</span><br/>moves<br/>industry<i>.</i></h1><p className="hero-summary">Containerised, bulk and reefer logistics<br/>across Southern Africa.</p><strong>Careful planning. Clear handovers.</strong><Link className="button button-primary hero-quote" href="/request-a-quote">Request a quote <ArrowRight weight="bold"/></Link></div>
      <div className="hero-dots" aria-hidden="true"><b/><i/><i/><i/><i/></div>
    </section>

    <section className="story-grid shell" data-reveal>
      <div className="story-copy"><p className="kicker">Our story</p><h2>Your cargo.<br/>Our starting point.</h2><p>We help importers, exporters and businesses create clarity and control across complex cargo movements in South and Southern Africa.</p><Link href="/about">Our approach <ArrowRight/></Link></div>
      <figure className="story-small"><Image src="/hero-port-truck.png" fill sizes="30vw" alt="Illustrative port freight image"/></figure>
      <figure className="story-tall"><Image src="/hero-port-truck.png" fill sizes="34vw" alt="Illustrative road freight image"/></figure>
    </section>

    <section className="services-showcase shell" data-reveal>
      <div className="services-heading"><div><p className="eyebrow">Built for complexity</p><h2>Logistics<br/><span>with</span><br/>care<i>.</i></h2></div><div><p>We help shape freight plans around the cargo, timing and compliance information available for each movement.</p><Link href="/services">Our services <ArrowRight/></Link></div></div>
      <div className="service-panels">{services.map(([title,src,alt],index)=><Link href="/services" key={title} className={`service-panel panel-${index}`}><span className="service-image"><Image src={src} fill sizes="25vw" alt={alt}/></span><strong>{title}</strong></Link>)}</div>
    </section>

    <section className="trade-band" data-reveal><div className="shell"><h2>Made for<br/><span>regional</span><br/>trade.</h2><p>Start with the route, cargo and timing. We use that brief to guide the next practical conversation about regional trade lanes in Southern Africa.</p></div></section>

    <section className="milestone-section shell" data-reveal aria-labelledby="movement-milestones"><div><p className="kicker">Import & export</p><h2 id="movement-milestones">A clearer<br/>movement brief.</h2><p>Early detail helps create a more useful discussion before any movement is confirmed.</p></div><ol><li><span>01</span><strong>Route brief</strong><p>Share origin, destination and timing.</p></li><li><span>02</span><strong>Cargo review</strong><p>Outline handling and document needs.</p></li><li><span>03</span><strong>Next steps</strong><p>Agree what information is still needed.</p></li></ol></section>

    <section className="operations-story shell" data-reveal>
      <figure className="operations-main"><Image src="/container-yard.png" fill sizes="55vw" alt="Illustrative cargo-operation image"/></figure>
      <div className="operations-copy"><p className="kicker">Human at the core</p><h2>Operations<br/><span>with context.</span></h2><p>Good freight conversations begin with the relevant cargo, route and timing information in view.</p><Link href="/about">How we work <ArrowRight/></Link></div>
      <div className="clearance-copy"><p className="kicker">Documentation & compliance</p><h2>Details<br/><span>before decisions.</span></h2><p>Documentation and compliance questions can be identified early, before the next step is agreed.</p><Link href="/safety-compliance">Our approach <ArrowRight/></Link></div>
      <figure className="operations-doc"><Image src="/compliance-dossier.png" fill sizes="50vw" alt="Illustrative cargo documentation"/></figure>
    </section>

    <section className="portal-introduction shell" data-reveal><p className="kicker">Operations portal</p><h2>In development.</h2><p>A staff-only workspace is being designed for future shipment visibility. It is not connected to live systems, customer data or staff access.</p><Link className="text-link" href="/staff-login">View development status <ArrowRight/></Link></section>

    <section className="cape-band"><Image src="/hero-port-truck.png" fill sizes="100vw" alt="Illustrative freight image"/><div className="shell"><p>Based in</p><h2>Cape Town<i>.</i></h2><span>South Africa</span></div></section>
  </main><SiteFooter/></>;
}

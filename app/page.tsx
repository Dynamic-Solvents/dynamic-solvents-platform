"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, DownloadSimple, FileText, ShieldCheck, SiteFooter, SiteHeader, capabilities, services, FinalCta } from "./site-components";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">South & Southern Africa logistics</p>
            <h1>Containerised, Bulk & Reefer Logistics Across Southern Africa<span>.</span></h1>
            <p>Complex cargo. Regulated requirements. Tight timelines. We deliver with operational assurance and full compliance.</p>
            <h2>On Time. In Full. No Errors.</h2>
            <div className="button-row">
              <Link className="button button-primary" href="/request-a-quote">Request a quote <ArrowRight weight="bold" /></Link>
              <Link className="button button-outline-light" href="/company-profile"><DownloadSimple /> Company profile</Link>
            </div>
            <div className="assurance-card">
              <h3>Operational assurance</h3>
              <span><Check /> Human-reviewed quotes</span>
              <span><Check /> Cargo and route requirements assessed</span>
              <span><Check /> Documentation available on request</span>
            </div>
          </div>
          <div className="hero-image"><Image src="/hero-port-truck.png" fill priority sizes="(max-width: 900px) 100vw, 50vw" alt="Container truck operating at a major port" /></div>
        </section>

        <section className="capability-rail shell" aria-label="Core capabilities">
          {capabilities.map(({ icon: Icon, title, text }) => <div key={title}><Icon /><strong>{title}</strong><span>{text}</span></div>)}
        </section>

        <section className="services-editorial">
          <div className="services-photo"><Image src="/container-yard.png" fill sizes="(max-width: 900px) 100vw, 50vw" alt="Reach stacker handling a container at a depot" /></div>
          <div className="services-copy">
            <p className="eyebrow">Our services</p>
            <h2>Built for complex cargo movements<span>.</span></h2>
            {services.slice(0, 4).map(({ icon: Icon, title, body, id }) => (
              <Link className="service-row" href={`/services#${id}`} key={id}>
                <Icon /><span><strong>{title}</strong><small>{body}</small></span><ArrowRight />
              </Link>
            ))}
            <Link className="text-link" href="/services">View all services <ArrowRight /></Link>
          </div>
        </section>

        <section className="process-section shell">
          <p className="eyebrow">Our process</p>
          <h2>Control at every handover.</h2>
          <div className="process-grid">
            {[['01','Review cargo','Requirements, handling and documents are assessed.'],['02','Confirm route','Route, timing and controls are agreed.'],['03','Dispatch & monitor','Your shipment is managed through the journey.'],['04','Delivery & handover','Cargo and delivery documentation are completed.']].map(([n,t,b]) => <div key={n}><span>{n}</span><h3>{t}</h3><p>{b}</p></div>)}
          </div>
        </section>

        <section className="proof-section">
          <div className="proof-copy">
            <p className="eyebrow">Proof you can review</p>
            <h2>Compliance you can verify. Documents you can request<span>.</span></h2>
            <p>We support supplier onboarding with the operational and company documentation your team needs to review.</p>
            <ul>
              <li><Check /> Company registration documents</li>
              <li><Check /> Safety processes and procedures</li>
              <li><Check /> Cargo and handling requirements</li>
              <li><Check /> Delivery documentation</li>
            </ul>
            <Link className="button button-outline-light" href="/safety-compliance"><ShieldCheck /> Review safety & compliance</Link>
          </div>
          <div className="proof-image"><Image src="/compliance-dossier.png" fill sizes="(max-width: 900px) 100vw, 50vw" alt="Compliance dossier and cargo documentation" /></div>
        </section>

        <section className="coverage shell">
          <div><p className="eyebrow">Our coverage</p><h2>Connected across South & Southern Africa<span>.</span></h2><p>Deliveries to ports, customers and depots across key trade routes.</p></div>
          <div className="country-grid">{['South Africa','Namibia','Botswana','Zimbabwe','Zambia','Malawi','Mozambique','Eswatini','Lesotho','Angola','DRC'].map(country => <span key={country}>{country}</span>)}</div>
        </section>

        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}

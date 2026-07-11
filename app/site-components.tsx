"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Buildings,
  CalendarBlank,
  CaretDown,
  Check,
  ClipboardText,
  DownloadSimple,
  EnvelopeSimple,
  FileText,
  GlobeHemisphereEast,
  List,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Snowflake,
  Truck,
  Warning,
  X,
} from "@phosphor-icons/react";

const nav = [
  ["Home", "/"],
  ["About", "/about"],
  ["Services", "/services"],
  ["Safety & Compliance", "/safety-compliance"],
  ["Careers", "/careers"],
  ["Contact", "/contact"],
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Dynamic Solvents home">
          <Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" priority />
        </Link>
        <nav className="desktop-nav" aria-label="Primary navigation">
          {nav.map(([label, href]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
        <Link className="button button-primary header-quote" href="/request-a-quote">
          Request a quote <ArrowRight weight="bold" />
        </Link>
        <button className="menu-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle navigation">
          {open ? <X /> : <List />}
        </button>
      </div>
      {open && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {nav.map(([label, href]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>
          ))}
          <Link className="button button-primary" href="/request-a-quote" onClick={() => setOpen(false)}>Request a quote</Link>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main shell">
        <div className="footer-brand">
          <Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" />
          <p>Reliable containerised, bulk and reefer logistics across South Africa and Southern Africa.</p>
          <span>On time. In full. No errors.</span>
        </div>
        <div>
          <h3>Services</h3>
          <Link href="/services#containerised">Containerised deliveries</Link>
          <Link href="/services#bulk">Bulk load deliveries</Link>
          <Link href="/services#reefer">Reefer containers</Link>
          <Link href="/services#bonded">Bonded cargo</Link>
          <Link href="/services#dangerous">Dangerous goods</Link>
        </div>
        <div>
          <h3>Company</h3>
          <Link href="/about">About</Link>
          <Link href="/safety-compliance">Safety & compliance</Link>
          <Link href="/company-profile">Company profile</Link>
          <Link href="/faqs">FAQs</Link>
          <Link href="/careers">Careers</Link>
        </div>
        <div>
          <h3>Contact</h3>
          <Link href="/contact"><Phone /> Phone details pending confirmation</Link>
          <Link href="/contact"><EnvelopeSimple /> Email details pending confirmation</Link>
          <span className="footer-line"><MapPin /> Johannesburg, South Africa</span>
          <Link className="footer-quote" href="/request-a-quote">Request a quote <ArrowRight /></Link>
        </div>
      </div>
      <div className="footer-bottom shell">
        <span>© 2026 Dynamic Solvents (Pty) Ltd.</span>
        <span>Privacy policy&nbsp;&nbsp;|&nbsp;&nbsp;Terms & conditions</span>
      </div>
    </footer>
  );
}

export function PageHero({ eyebrow, title, body, action = true }: { eyebrow: string; title: string; body: string; action?: boolean }) {
  return (
    <section className="page-hero">
      <div className="shell page-hero-inner">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="page-hero-copy">{body}</p>
        </div>
        {action && <Link className="button button-primary" href="/request-a-quote">Request a quote <ArrowRight weight="bold" /></Link>}
      </div>
    </section>
  );
}

export const capabilities = [
  { icon: GlobeHemisphereEast, title: "Southern Africa", text: "Regional coverage" },
  { icon: ShieldCheck, title: "Bonded cargo", text: "Controlled handling" },
  { icon: Warning, title: "Dangerous goods", text: "Requirements assessed" },
  { icon: Snowflake, title: "Reefer containers", text: "Temperature-sensitive loads" },
  { icon: Buildings, title: "Ports & depots", text: "Import and export support" },
  { icon: ClipboardText, title: "Accountable delivery", text: "On time. In full." },
];

export const services = [
  { id: "containerised", icon: Package, title: "Containerised deliveries", body: "FCL, LCL and container movements between ports, customers and depots across South and Southern Africa." },
  { id: "bulk", icon: Truck, title: "Bulk load deliveries", body: "Planned transport for bulk commodities and high-volume cargo, matched to route and handling requirements." },
  { id: "reefer", icon: Snowflake, title: "Reefer container deliveries", body: "Time-sensitive, temperature-controlled container transport for perishable and sensitive cargo." },
  { id: "bonded", icon: ShieldCheck, title: "Bonded & non-bonded cargo", body: "Controlled cargo movement supported by route, customs and documentation requirements." },
  { id: "import-export", icon: Buildings, title: "Import & export containers", body: "Coordinated port, depot and customer deliveries for inbound and outbound containers." },
  { id: "dangerous", icon: Warning, title: "Dangerous goods", body: "Cargo requirements reviewed before acceptance, routing and handling are confirmed by the operations team." },
];

export function QuoteForm() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <form className="quote-form" onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}>
      {submitted ? (
        <div className="form-success" role="status">
          <span><Check weight="bold" /></span>
          <h2>Request prepared</h2>
          <p>Your details have been captured in this prototype. The live site will route submissions to the Dynamic Solvents team for review.</p>
          <button type="button" className="button button-secondary" onClick={() => setSubmitted(false)}>Submit another request</button>
        </div>
      ) : (
        <>
          <fieldset>
            <legend>Contact details</legend>
            <div className="field-grid">
              <label>Full name<input required name="name" autoComplete="name" /></label>
              <label>Company name<input required name="company" autoComplete="organization" /></label>
              <label>Email address<input required type="email" name="email" autoComplete="email" /></label>
              <label>Phone number<input required type="tel" name="phone" autoComplete="tel" /></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Cargo and route</legend>
            <div className="field-grid">
              <label>Service type<select required defaultValue=""><option value="" disabled>Select a service</option><option>Containerised delivery</option><option>Bulk load delivery</option><option>Reefer container</option><option>Bonded cargo</option><option>Dangerous goods</option><option>Import / export container</option></select><CaretDown /></label>
              <label>Cargo description<input required name="cargo" placeholder="Type, volume or container details" /></label>
              <label>Collection address<input required name="collection" /></label>
              <label>Delivery address<input required name="delivery" /></label>
              <label>Preferred collection date<input required type="date" name="date" /><CalendarBlank /></label>
              <label>Delivery deadline<input type="date" name="deadline" /><CalendarBlank /></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Handling requirements</legend>
            <div className="check-grid">
              {['Bonded cargo','Reefer / temperature control','Dangerous goods','Import / export movement'].map((label) => <label key={label}><input type="checkbox" /> <span>{label}</span></label>)}
            </div>
            <label>Additional information<textarea name="notes" rows={4} placeholder="Tell us about access, timing, documentation or special handling needs." /></label>
          </fieldset>
          <label className="consent"><input required type="checkbox" /> <span>I consent to Dynamic Solvents using these details to assess and respond to this request.</span></label>
          <button className="button button-primary submit-button" type="submit">Submit quote request <ArrowRight weight="bold" /></button>
          <p className="form-note"><ShieldCheck /> Final pricing, cargo acceptance and equipment availability are confirmed by the operations team.</p>
        </>
      )}
    </form>
  );
}

export function FinalCta() {
  return (
    <section className="final-cta">
      <div className="shell final-cta-inner">
        <div><p className="eyebrow">Prepare your quote</p><h2>Send us your requirements. We’ll take it from there.</h2></div>
        <div className="cta-checks"><span><Check /> Cargo type and description</span><span><Check /> Collection and delivery</span><span><Check /> Timing and handling</span></div>
        <Link className="button button-primary" href="/request-a-quote">Request a quote <ArrowRight weight="bold" /></Link>
      </div>
    </section>
  );
}

export { ArrowRight, Check, DownloadSimple, FileText, MapPin, Phone, EnvelopeSimple, ShieldCheck, Truck, Package, Snowflake, Warning, Buildings };

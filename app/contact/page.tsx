"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, EnvelopeSimple, MapPin, PageHero, Phone, SiteFooter, SiteHeader } from "../site-components";

export default function ContactPage() {
  const [sent, setSent] = useState(false);
  return <><SiteHeader /><main><PageHero eyebrow="Contact" title="Speak to the Dynamic Solvents team." body="For formal freight pricing, use the dedicated quote request. For general questions, contact us directly." />
    <section className="shell section-pad contact-methods"><div><Phone /><span><strong>Call us</strong><small>Phone number pending client confirmation</small></span></div><div><EnvelopeSimple /><span><strong>Email us</strong><small>Email address pending client confirmation</small></span></div><div><MapPin /><span><strong>Head office</strong><small>Johannesburg, South Africa</small></span></div></section>
    <section className="contact-layout shell"><div><p className="eyebrow">General enquiry</p><h2>How can we help?</h2><p>Use this form for company, careers or document requests. Freight pricing belongs in the quote form so the team gets the right details.</p><Link className="text-link" href="/request-a-quote">Go to quote request <ArrowRight /></Link></div>{sent?<div className="form-success"><h2>Enquiry prepared</h2><p>Your general enquiry has been captured in this prototype.</p><button className="button button-secondary" onClick={()=>setSent(false)}>Send another</button></div>:<form className="contact-form" onSubmit={(e)=>{e.preventDefault();setSent(true)}}><label>Full name<input required /></label><label>Email address<input type="email" required /></label><label>Company<input /></label><label>Enquiry type<select defaultValue="General enquiry"><option>General enquiry</option><option>Compliance documents</option><option>Careers</option><option>Partnership</option></select></label><label className="full">Message<textarea required rows={5} /></label><button className="button button-primary full" type="submit">Send enquiry <ArrowRight /></button></form>}</section></main><SiteFooter /></>;
}

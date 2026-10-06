import Link from "next/link";
import { EnquiryForm } from "../enquiry-form";

export function ContactForm() {
  return <EnquiryForm className="ps-enquiry-form ps-contact-form" kind="contact">
    <div className="ps-form-field"><label htmlFor="contact-name">Full name <span>*</span></label><input id="contact-name" name="name" autoComplete="name" required /></div>
    <div className="ps-form-field"><label htmlFor="contact-email">Email address <span>*</span></label><input id="contact-email" name="email" type="email" autoComplete="email" required /></div>
    <div className="ps-form-field"><label htmlFor="contact-company">Company <small>(optional)</small></label><input id="contact-company" name="company" autoComplete="organization" /></div>
    <div className="ps-form-field"><label htmlFor="contact-enquiry-type">Enquiry type <small>(optional)</small></label><select id="contact-enquiry-type" name="enquiryType" defaultValue="General enquiry">{["General enquiry", "Compliance documents", "Careers", "Partnership"].map((value) => <option key={value}>{value}</option>)}</select></div>
    <div className="ps-form-field"><label htmlFor="contact-message">Message <span>*</span></label><textarea id="contact-message" name="message" minLength={10} maxLength={4000} rows={6} required /></div>
    <label className="ps-consent"><input type="checkbox" name="consent" required /><span>I agree that these details may be used to respond to my enquiry. <b>*</b></span></label>
    <p className="ps-form-context">Read our <Link href="/legal/privacy">Privacy policy</Link>. This is an enquiry, not a confirmed booking.</p>
  </EnquiryForm>;
}

export function QuoteForm() {
  const services = [
    ["Containerised delivery", "Containerised delivery"], ["Break-bulk & consolidation", "Bulk load delivery"],
    ["Reefer container", "Reefer container"], ["Bonded cargo", "Bonded cargo"],
    ["Dangerous goods", "Dangerous goods"], ["Import / export container", "Import / export container"],
  ];
  return <EnquiryForm className="ps-enquiry-form ps-quote-form" kind="quote">
    <fieldset><legend><span aria-hidden="true">01</span>Contact details</legend><div className="ps-field-grid">
      <div className="ps-form-field"><label htmlFor="quote-name">Full name <b>*</b></label><input id="quote-name" name="name" autoComplete="name" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-company">Company name <b>*</b></label><input id="quote-company" name="company" autoComplete="organization" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-email">Email address <b>*</b></label><input id="quote-email" type="email" name="email" autoComplete="email" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-phone">Phone number <b>*</b></label><input id="quote-phone" type="tel" name="phone" autoComplete="tel" required /></div>
    </div></fieldset>
    <fieldset><legend><span aria-hidden="true">02</span>Cargo and route</legend><div className="ps-field-grid">
      <div className="ps-form-field"><label htmlFor="quote-service">Service type <b>*</b></label><select id="quote-service" name="serviceType" defaultValue="" required><option value="" disabled>Select a service type</option>{services.map(([label, value]) => <option key={value} value={value}>{label}</option>)}</select></div>
      <div className="ps-form-field"><label htmlFor="quote-cargo">Cargo description <b>*</b></label><input id="quote-cargo" name="cargo" required aria-describedby="quote-cargo-help" /><small id="quote-cargo-help">Include quantity, packaging, dimensions and weight.</small></div>
      <div className="ps-form-field"><label htmlFor="quote-collection">Collection address <b>*</b></label><input id="quote-collection" name="collection" required aria-describedby="quote-collection-help" /><small id="quote-collection-help">Include the country and exact collection location.</small></div>
      <div className="ps-form-field"><label htmlFor="quote-delivery">Delivery address <b>*</b></label><input id="quote-delivery" name="delivery" required aria-describedby="quote-delivery-help" /><small id="quote-delivery-help">Include the country and exact delivery location.</small></div>
      <div className="ps-form-field"><label htmlFor="quote-date">Preferred collection date <b>*</b></label><input id="quote-date" type="date" name="date" required /></div>
      <div className="ps-form-field"><label htmlFor="quote-deadline">Delivery deadline <small>(optional)</small></label><input id="quote-deadline" type="date" name="deadline" /></div>
    </div></fieldset>
    <fieldset><legend><span aria-hidden="true">03</span>Handling requirements</legend>
      <div className="ps-check-grid">{[["Bonded cargo", "bonded"], ["Reefer / temperature control", "reefer"], ["Dangerous goods", "dangerousGoods"], ["Import / export movement", "importExport"]].map(([label, name]) => <label key={name}><input type="checkbox" name={name} /><span>{label}</span></label>)}</div>
      <div className="ps-form-field"><label htmlFor="quote-notes">Additional information <small>(optional)</small></label><textarea id="quote-notes" name="notes" rows={4} aria-describedby="quote-notes-help" /><small id="quote-notes-help">Tell us about access, timing, documentation or special handling needs.</small></div>
    </fieldset>
    <label className="ps-consent"><input type="checkbox" name="consent" required /><span>I agree that these details may be used to respond to my enquiry. <b>*</b></span></label>
    <p className="ps-form-context">Read our <Link href="/legal/privacy">Privacy policy</Link>. This is an enquiry, not a confirmed booking.</p>
  </EnquiryForm>;
}


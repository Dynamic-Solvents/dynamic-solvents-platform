"use client";
import { useState, type FormEvent } from "react";

export function CareerApplicationForm({ vacancyId }: { vacancyId: string }) {
  const [status, setStatus] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setStatus("");
    const form = new FormData(event.currentTarget); form.set("vacancyId", vacancyId);
    try {
      const response = await fetch("/api/careers/applications", { method: "POST", body: form });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Please try again.");
      setSent(true); setStatus("Application received. An acknowledgement is queued for delivery.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Please try again."); }
    setBusy(false);
  }
  if (sent) return <p className="ps-application-status" role="status" data-no-motion="">{status}</p>;
  return <form className="ps-career-form" onSubmit={submit} data-no-motion="" aria-busy={busy}>
    <p>Your application and CV are kept private and used to review your suitability for this vacancy.</p>
    <div className="ps-career-fields">
      <label htmlFor="application-name">Full name <span>*</span><input id="application-name" name="name" required minLength={2} maxLength={120} autoComplete="name"/></label>
      <label htmlFor="application-email">Email <span>*</span><input id="application-email" name="email" type="email" required maxLength={254} autoComplete="email"/></label>
      <label htmlFor="application-phone">Phone <span>*</span><input id="application-phone" name="phone" type="tel" required maxLength={40} autoComplete="tel"/></label>
      <label className="ps-career-wide" htmlFor="application-cover-note">Cover note <small>(optional)</small><textarea id="application-cover-note" name="coverNote" maxLength={4000} rows={5}/></label>
      <label className="ps-career-wide" htmlFor="application-cv">CV (PDF, maximum 5 MB) <span>*</span><input id="application-cv" name="cv" type="file" required accept="application/pdf,.pdf"/><small>PDF only. Maximum file size 5 MB.</small></label>
    </div>
    <label className="ps-consent"><input name="consent" type="checkbox" required/> <span>I agree to Dynamic Solvents using my details and CV to assess this application and contact me about it. <b>*</b></span></label>
    <button className="ps-button ps-button-primary" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>
    {status && <p className="ps-application-error" role="alert">{status}</p>}
  </form>;
}

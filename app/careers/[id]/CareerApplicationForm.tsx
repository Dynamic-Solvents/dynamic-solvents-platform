"use client";
import { Turnstile } from "../../Turnstile";
import { useState, type FormEvent } from "react";

export function CareerApplicationForm({ vacancyId }: { vacancyId: string }) {
  const [attempt, setAttempt] = useState(0);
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
    setAttempt(value => value + 1);
    setBusy(false);
  }
  if (sent) return <p role="status">{status}</p>;
  return <form className="career-form" onSubmit={submit}><h2>Apply for this role</h2><p>Your application and CV are kept private and used to review your suitability for this vacancy.</p><label>Full name<input name="name" required minLength={2} maxLength={120} autoComplete="name"/></label><label>Email<input name="email" type="email" required maxLength={254} autoComplete="email"/></label><label>Phone<input name="phone" type="tel" required maxLength={40} autoComplete="tel"/></label><label>Cover note (optional)<textarea name="coverNote" maxLength={4000} rows={5}/></label><label>CV (PDF, maximum 5 MB)<input name="cv" type="file" required accept="application/pdf,.pdf"/></label><label className="consent"><input name="consent" type="checkbox" required/> <span>I agree to Dynamic Solvents using my details and CV to assess this application and contact me about it.</span></label><Turnstile key={attempt} action="careers" /><button className="button button-primary" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>{status && <p role="alert">{status}</p>}</form>;
}

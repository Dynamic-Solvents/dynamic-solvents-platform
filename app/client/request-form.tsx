"use client";
import { FormEvent, useState } from "react";

export function ClientRequestForm() {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/client", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ reference: form.get("reference"), details: form.get("details") }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setPending(false);
    if (response.ok) window.location.reload();
    else setMessage(result.error ?? "Request could not be submitted.");
  }
  return <section><h2>New request</h2><form onSubmit={submit}><p><label>Your reference <input name="reference" required maxLength={120} /></label></p>
    <p><label>Transport details <textarea name="details" required minLength={10} maxLength={2000} rows={5} /></label></p>
    <button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit for review"}</button>
    {message && <p role="alert">{message}</p>}</form></section>;
}

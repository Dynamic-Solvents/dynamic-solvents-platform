"use client";
import { FormEvent, useState } from "react";

export function ClientRequestForm() {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const values = new FormData(event.currentTarget);
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/client", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference: values.get("reference"), details: values.get("details") }) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Request could not be submitted. Your entries are still here; retry when ready.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. Your entries are still here; retry when ready."
        : error instanceof Error ? error.message : "Request could not be submitted. Your entries are still here; retry when ready.");
    } finally { setPending(false); }
  }
  return <section><h2>New request</h2><form onSubmit={submit}><p><label>Your reference <input name="reference" required maxLength={120} /></label></p>
    <p><label>Transport details <textarea name="details" required minLength={10} maxLength={2000} rows={5} /></label></p>
    <button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit for review"}</button>
    {message && <p role="alert">{message}</p>}</form></section>;
}

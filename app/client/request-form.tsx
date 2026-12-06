"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle } from "@phosphor-icons/react";
import { isClientRequestReceipt } from "../../lib/operations/client-workflow";
import styles from "./client-finish.module.css";

type RequestIntent = { key: string; payload: { reference: string; details: string } };
type SubmittedRequest = { id: string; reference: string; status: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ClientRequestForm({ userId, clientId }: { userId: string; clientId: string }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [failed, setFailed] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedRequest | null>(null);
  const intent = useRef<RequestIntent | null>(null);
  const pendingRef = useRef(false);
  const storageKey = "dynamic-solvents-client-request:" + userId + ":" + clientId;

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
      const stored = JSON.parse(window.sessionStorage.getItem(storageKey) || "null") as RequestIntent | null;
      if (!stored || !UUID.test(stored.key) || typeof stored.payload?.reference !== "string" || typeof stored.payload?.details !== "string"
        || stored.payload.reference.length > 120 || stored.payload.details.length > 2000) return;
      intent.current = stored;
      setReference(stored.payload.reference);
      setDetails(stored.payload.details);
      setNeedsConfirmation(true);
      setMessage("An earlier submission needs confirmation. Retry this request to check its outcome.");
      } catch { /* An unavailable tab store does not prevent an in-memory retry. */ }
    });
    return () => { active = false; };
  }, [storageKey]);

  function clearIntent() {
    intent.current = null;
    try { window.sessionStorage.removeItem(storageKey); } catch { /* Keep the usable in-memory state. */ }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current || submitted) return;
    if (!intent.current) {
      const payload = { reference: reference.trim(), details: details.trim() };
      intent.current = { key: crypto.randomUUID(), payload };
      setReference(payload.reference);
      setDetails(payload.details);
      try { window.sessionStorage.setItem(storageKey, JSON.stringify(intent.current)); } catch { /* Keep the same key in this open form. */ }
    }
    const attempted = intent.current;
    pendingRef.current = true;
    setPending(true);
    setFailed(false);
    setMessage("");
    try {
      const response = await fetch("/api/client", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": attempted.key },
        body: JSON.stringify(attempted.payload) });
      const result = await response.json().catch(() => null) as { error?: string; code?: string; request?: SubmittedRequest } | null;
      if (!response.ok) {
        const uncertain = response.status >= 500 || response.status === 408 || response.status === 429 || result?.code === "IDEMPOTENCY_CONFLICT";
        if (!uncertain) clearIntent();
        setNeedsConfirmation(uncertain);
        setFailed(!uncertain);
        setMessage(uncertain ? "We could not confirm the outcome. Retry this same request; it will not create a second submission."
          : result?.error ?? "The request could not be submitted. Review your entries and try again.");
        return;
      }
      if (!isClientRequestReceipt(result)) throw new TypeError("The outcome could not be confirmed.");
      setSubmitted(result.request);
      setNeedsConfirmation(false);
      setMessage("Request submitted for operations review.");
      clearIntent();
      router.refresh();
    } catch {
      setNeedsConfirmation(true);
      setMessage("The connection failed before we could confirm the outcome. Retry this same request; your entries are still here.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  const locked = pending || needsConfirmation || failed || Boolean(submitted);
  return <section id="new-request" className={styles.requestForm} aria-labelledby="new-request-title"><h2 id="new-request-title">New request</h2><p>Describe the transport you need. Operations will review it before accepting work.</p>
    {submitted ? <div className={styles.success} role="status"><CheckCircle aria-hidden="true" /><div><strong>{submitted.reference}</strong><p>{message}</p></div></div> : <form onSubmit={submit} aria-busy={pending}>
      <label htmlFor="client-reference">Your reference<input id="client-reference" name="reference" required maxLength={120} autoComplete="off" value={reference} onChange={event => setReference(event.target.value)} readOnly={locked} /></label>
      <label htmlFor="client-details">Transport details<textarea id="client-details" name="details" required minLength={10} maxLength={2000} rows={6} value={details} onChange={event => setDetails(event.target.value)} readOnly={locked} aria-describedby="request-details-hint" /></label>
      <p id="request-details-hint" className={styles.hint}>Include cargo, pickup, delivery and any handling requirements.</p>
      {message && <p className={styles.error} role="alert">{message}</p>}
      <div className={styles.actions}><button className={styles.primary} type="submit" disabled={pending || failed}>{pending ? "Submitting…" : needsConfirmation ? "Retry this request" : "Submit for review"}<ArrowRight aria-hidden="true" /></button>
        {failed && <button className={styles.secondary} type="button" disabled={pending} onClick={() => { clearIntent(); setFailed(false); setMessage(""); }}>Edit request</button>}</div>
    </form>}
    {submitted && <button className={styles.secondary} type="button" onClick={() => { setSubmitted(null); setReference(""); setDetails(""); setMessage(""); }}>Start another request</button>}
  </section>;
}

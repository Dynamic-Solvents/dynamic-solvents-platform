"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import styles from "./operations.module.css";

type Document = { id: string; original_filename: string; status: string; scan_status: string; created_at: string };
type JobChoice = { id: string; job_number: string };

export function OperationsDocumentsPanel({ jobs, jobId, jobNumber, onChanged }: { jobs?: JobChoice[]; jobId?: string; jobNumber?: string; onChanged?: () => Promise<void> }) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const suffix = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
      const response = await fetch(`/api/operations/documents${suffix}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({})) as { documents?: Document[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Documents unavailable. Retry shortly.");
      setDocuments(data.documents ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Documents unavailable. Retry shortly.");
    } finally { setLoading(false); }
  }, [jobId]);

  useEffect(() => {
    let active = true;
    const suffix = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
    void fetch(`/api/operations/documents${suffix}`, { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json().catch(() => ({})) as { documents?: Document[]; error?: string } }))
      .then(({ response, body }) => {
        if (!active) return;
        if (!response.ok) setLoadError(body.error ?? "Documents unavailable. Retry shortly.");
        else { setDocuments(body.documents ?? []); setLoadError(""); setMessage(""); }
      })
      .catch(() => { if (active) setLoadError("Documents unavailable. Check your connection and retry."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [jobId]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true); setMessage("");
    try {
      const form = new FormData(formElement);
      if (jobId) form.set("jobId", jobId);
      const response = await fetch("/api/operations/documents", { method: "POST", body: form });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Upload failed. Your file is still selected; retry when the connection is available.");
      formElement.reset();
      setMessage("Document quarantined. A trusted scanner must clear it before staff verification.");
      await load();
      await onChanged?.();
    } catch (error) {
      setMessage(error instanceof TypeError ? "The connection failed. Your selected file is still here; retry when ready."
        : error instanceof Error ? error.message : "Upload failed. Your file is still selected; retry when the connection is available.");
    } finally { setPending(false); }
  }

  async function verify(id: string) {
    setBusyId(id); setMessage("");
    try {
      const response = await fetch("/api/operations/documents", { method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: id }) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Verification failed. Retry when the connection is available.");
      setMessage("Document verified for staff use.");
      await load();
      await onChanged?.();
    } catch (error) {
      setMessage(error instanceof TypeError ? "The connection failed. You can retry verification when ready."
        : error instanceof Error ? error.message : "Verification failed. Retry when the connection is available.");
    } finally { setBusyId(""); }
  }

  return <section className={styles.sectionBlock} aria-labelledby="operations-documents-title">
    <h2 id="operations-documents-title">{jobId ? `Documents${jobNumber ? ` for ${jobNumber}` : ""}` : "Operational source documents"}</h2>
    <p>Upload source evidence privately. Scanning and staff verification must finish before a document can support readiness, charges or a client share.</p>
    <form onSubmit={upload} className={styles.driverActions}>
      <label>PDF, JPEG or PNG (up to 5 MB)<input type="file" name="document" accept="application/pdf,image/jpeg,image/png" required /></label>
      {jobId ? <input type="hidden" name="jobId" value={jobId} /> : <label>Job<select name="jobId" required defaultValue=""><option value="" disabled>Select job</option>{jobs?.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>}
      <button type="submit" disabled={pending || (!jobId && !jobs?.length)}>{pending ? "Queueing…" : "Queue for scan"}</button>
    </form>
    {message && <p role="status">{message}</p>}
    <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Loading…" : "Refresh documents"}</button>
    {loading ? <p aria-live="polite">Loading source documents…</p> : loadError ? <div role="alert"><p>{loadError}</p><button type="button" onClick={() => void load()}>Retry loading documents</button></div> : documents.length === 0 ? <p>No uploaded source documents are linked here yet.</p> :
      <ul>{documents.map((doc) => <li key={doc.id}><strong>{doc.original_filename}</strong> · {doc.status} · scan {doc.scan_status}<br />
        <code>{doc.id}</code> {doc.scan_status === "clean" && <a href={`/api/operations/documents/${doc.id}`}>Download</a>}
        {doc.scan_status === "clean" && doc.status === "needs_review" && <button type="button" disabled={busyId === doc.id} onClick={() => void verify(doc.id)}>{busyId === doc.id ? "Verifying…" : "Verify source"}</button>}
      </li>)}</ul>}
  </section>;
}

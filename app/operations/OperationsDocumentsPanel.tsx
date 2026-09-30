"use client";
import { FormEvent, useEffect, useState } from "react";
import styles from "./operations.module.css";

type Document = { id: string; original_filename: string; status: string; scan_status: string; created_at: string };
export function OperationsDocumentsPanel({ jobs }: { jobs: { id: string; job_number: string }[] }) {
  const [documents, setDocuments] = useState<Document[]>([]), [message, setMessage] = useState("");
  async function load() {
    const response = await fetch("/api/operations/documents", { cache: "no-store" });
    const data = await response.json().catch(() => ({})) as { documents?: Document[]; error?: string };
    if (response.ok) setDocuments(data.documents ?? []); else setMessage(data.error ?? "Documents unavailable.");
  }
  useEffect(() => { let active = true;
    void fetch("/api/operations/documents", { cache: "no-store" }).then(async (response) => {
      const data = await response.json() as { documents?: Document[]; error?: string };
      if (!active) return; if (response.ok) setDocuments(data.documents ?? []); else setMessage(data.error ?? "Documents unavailable.");
    }).catch(() => { if (active) setMessage("Documents unavailable."); });
    return () => { active = false; };
  }, []);
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/operations/documents", { method: "POST", body: form });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Document quarantined. A trusted scanner must clear it before staff verification." : result.error ?? "Upload failed.");
    if (response.ok) await load();
  }
  async function verify(id: string) {
    const response = await fetch("/api/operations/documents", { method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ documentId: id }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Document verified for staff use." : result.error ?? "Verification failed.");
    if (response.ok) await load();
  }
  return <section className={styles.sectionBlock}><h2>Operational source documents</h2>
    <p>Upload source evidence privately. Scanning and staff verification must finish before a document can support readiness, charges or a client share.</p>
    <form onSubmit={upload} className={styles.driverActions}><label>PDF, JPEG or PNG (up to 5 MB)
      <input type="file" name="document" accept="application/pdf,image/jpeg,image/png" required/></label>
      <label>Job <select name="jobId" required defaultValue=""><option value="" disabled>Select job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>
      <button type="submit" disabled={!jobs.length}>Queue for scan</button></form>
    {message && <p role="status">{message}</p>}
    <button type="button" onClick={() => void load()}>Refresh documents</button>
    <ul>{documents.map((doc) => <li key={doc.id}><strong>{doc.original_filename}</strong> · {doc.status} · scan {doc.scan_status}<br/>
      <code>{doc.id}</code> {doc.scan_status === "clean" && <a href={`/api/operations/documents/${doc.id}`}>Download</a>}
      {doc.scan_status === "clean" && doc.status === "needs_review" && <button type="button" onClick={() => void verify(doc.id)}>Verify source</button>}
    </li>)}</ul></section>;
}

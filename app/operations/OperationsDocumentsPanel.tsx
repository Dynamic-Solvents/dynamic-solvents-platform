"use client";

import { fileSubmission } from "../../lib/operations/file-submission";
import { CommandIdentityContext } from "../../lib/operations/command-context";
import { useSubmission } from "../../lib/operations/use-submission";
import { SubmissionRecovery } from "./SubmissionRecovery";
import { FormEvent, useContext, useCallback, useEffect, useRef, useState } from "react";
import styles from "./operations.module.css";

type Document = { id: string; original_filename: string; status: string; scan_status: string; created_at: string };
type JobChoice = { id: string; job_number: string };

export function OperationsDocumentsPanel({ jobs, jobId, jobNumber, onChanged }: { jobs?: JobChoice[]; jobId?: string; jobNumber?: string; onChanged?: () => Promise<void> }) {
  const identity=useContext(CommandIdentityContext);
  const verification=useSubmission({scope:`document-verify:${jobId??"all"}`,endpoint:"/api/operations/documents",method:"PATCH"});
  const uploadScope=identity?`ds-submission:${identity.userId}:${identity.organizationId}:document-upload:${jobId??"all"}`:null;
  const [unconfirmedUpload,setUnconfirmedUpload]=useState(false);
  useEffect(()=>{const timer=window.setTimeout(()=>{try{setUnconfirmedUpload(!!(uploadScope&&sessionStorage.getItem(uploadScope)));}catch{setUnconfirmedUpload(true);}},0);return()=>window.clearTimeout(timer);},[uploadScope]);
  const [search,setSearch]=useState(""),[cursor,setCursor]=useState<{at:string;id:string}|null>(null),[nextCursor,setNextCursor]=useState<{at:string;id:string}|null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState("");

  const readGeneration=useRef(0);
  const load = useCallback(async () => {
    const generation=++readGeneration.current;
    setLoading(true);setNextCursor(null);
    setLoadError("");
    try {
      const params=new URLSearchParams({q:search});if(jobId)params.set("jobId",jobId);if(cursor)params.set("cursor",JSON.stringify(cursor));
      const suffix=`?${params}`;
      const response = await fetch(`/api/operations/documents${suffix}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({})) as { documents?: Document[]; nextCursor?:{at:string;id:string}|null;error?: string };
      if (!response.ok) throw new Error(data.error ?? "Documents unavailable. Retry shortly.");
      if(generation!==readGeneration.current)return;
      setDocuments(data.documents ?? []);setNextCursor(data.nextCursor??null);
    } catch (error) {
      if(generation!==readGeneration.current)return;
      setLoadError(error instanceof Error ? error.message : "Documents unavailable. Retry shortly.");
    } finally { if(generation===readGeneration.current)setLoading(false); }
  }, [jobId,search,cursor]);

  useEffect(()=>{const generation=readGeneration;const timer=window.setTimeout(()=>void load(),0);return()=>{generation.current++;window.clearTimeout(timer);};},[load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true); setMessage("");
    try {
      const form = new FormData(formElement);
      if (jobId) form.set("jobId", jobId);
      if(!uploadScope)throw new Error("Current workspace identity is unavailable. Sign in again.");
      const file=form.get("document");if(!(file instanceof File)||file.size<8||file.size>5*1024*1024)throw new Error("Select the original file.");
      const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())),byte=>byte.toString(16).padStart(2,"0")).join("");
      const intent=fileSubmission(sessionStorage.getItem(uploadScope),{jobId:String(form.get("jobId")),sha,name:file.name,size:file.size,mime:file.type});
      sessionStorage.setItem(uploadScope,JSON.stringify(intent));setUnconfirmedUpload(true);
      const response = await fetch("/api/operations/documents", { method: "POST",headers:{"Idempotency-Key":intent.key},body: form });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Upload failed. Your file is still selected; retry when the connection is available.");
      sessionStorage.removeItem(uploadScope);setUnconfirmedUpload(false);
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
      const intent=verification.prepare({documentId:id});
      const response = await fetch("/api/operations/documents", { method: "PATCH", headers: { "content-type": "application/json","Idempotency-Key":intent.key },body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Verification failed. Retry when the connection is available.");
      verification.reset();setMessage("Document verified for staff use.");
      await load();
      await onChanged?.();
    } catch (error) {
      setMessage(error instanceof TypeError ? "The connection failed. You can retry verification when ready."
        : error instanceof Error ? error.message : "Verification failed. Retry when the connection is available.");
    } finally { setBusyId(""); }
  }

  return <section className={styles.sectionBlock} aria-labelledby="operations-documents-title">
    <h2 id="operations-documents-title">{jobId ? `Documents${jobNumber ? ` for ${jobNumber}` : ""}` : "Operational source documents"}</h2>
    <SubmissionRecovery submission={verification} onRecovered={()=>void load()}/>
    {unconfirmedUpload&&<aside role="status"><p>An upload may already be saved. Select the same file and shipment to confirm it safely; file contents are not stored in this retry record.</p><button type="button" onClick={()=>{if(uploadScope&&window.confirm("Have you reviewed the current documents? Discarding a retry does not remove a saved file.")){sessionStorage.removeItem(uploadScope);setUnconfirmedUpload(false);}}}>Discard upload retry after reviewing documents</button></aside>}
    <p>Upload source evidence privately. Scanning and staff verification must finish before a document can support readiness, charges or a client share.</p>
    <form onSubmit={upload} className={styles.driverActions}>
      <label>PDF, JPEG or PNG (up to 5 MB)<input type="file" name="document" accept="application/pdf,image/jpeg,image/png" required /></label>
      {jobId ? <input type="hidden" name="jobId" value={jobId} /> : <label>Job<select name="jobId" required defaultValue=""><option value="" disabled>Select job</option>{jobs?.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>}
      <button type="submit" disabled={pending || (!jobId && !jobs?.length)}>{pending ? "Queueing…" : "Queue for scan"}</button>
    </form>
    {message && <p role="status">{message}</p>}
    <form onSubmit={event=>{event.preventDefault();const query=String(new FormData(event.currentTarget).get("q")??"");if(query===search&&!cursor){void load();return;}readGeneration.current++;setNextCursor(null);setLoading(true);setCursor(null);setSearch(query);}}><label>Search document names<input name="q" type="search" maxLength={80}/></label><button>Search all documents</button></form>
    <nav aria-label="Document pages"><button type="button" disabled={!cursor||loading} onClick={()=>{readGeneration.current++;setNextCursor(null);setLoading(true);setCursor(null);}}>First page</button><button type="button" disabled={!nextCursor||loading} onClick={()=>{readGeneration.current++;setLoading(true);setCursor(nextCursor);setNextCursor(null);}}>Next 25</button></nav>
    <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Loading…" : "Refresh documents"}</button>
    {loading ? <p aria-live="polite">Loading source documents…</p> : loadError ? <div role="alert"><p>{loadError}</p><button type="button" onClick={() => void load()}>Retry loading documents</button></div> : documents.length === 0 ? <p>No uploaded source documents are linked here yet.</p> :
      <ul>{documents.map((doc) => <li key={doc.id}><strong>{doc.original_filename}</strong> · {doc.status} · scan {doc.scan_status}<br />
        <code>{doc.id}</code> {doc.scan_status === "clean" && <a href={`/api/operations/documents/${doc.id}`}>Download</a>}
        {doc.scan_status === "clean" && doc.status === "needs_review" && <button type="button" disabled={busyId === doc.id} onClick={() => void verify(doc.id)}>{busyId === doc.id ? "Verifying…" : "Verify source"}</button>}
      </li>)}</ul>}
  </section>;
}

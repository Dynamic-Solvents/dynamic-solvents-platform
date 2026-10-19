"use client";

import { FormEvent, useState } from "react";
import { CheckCircle, FileText, ShareNetwork, ShieldCheck } from "@phosphor-icons/react";
import { availableClientRequests, clientStatusLabel, type ClientJobOption } from "../../lib/operations/client-workflow";
import { SubmissionRecovery } from "./SubmissionRecovery";
import { useClientMutation, useClientWorkflow } from "./client-workflow-state";
import styles from "./client-workflow.module.css";

type JobChoice = { id: string; job_number: string; status: string };
export function ClientHandoverPanel({ jobId, jobs = [], onChanged }: { jobId?: string; jobs?: JobChoice[]; onChanged?: () => void | Promise<void> }) {
  const choices = jobs.filter(job => job.status !== "draft" && job.status !== "cancelled");
  const [chosenId, setChosenId] = useState("");
  const selectedId = jobId || chosenId || choices[0]?.id;
  const workflow = useClientWorkflow(selectedId);
  const mutation = useClientMutation(async () => { await workflow.load(); await onChanged?.(); },`client-handover:${jobId??"overview"}`);
  const [clientId, setClientId] = useState("");
  const [requestId, setRequestId] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [selectedShare, setSelectedShare] = useState<string | null>(null);
  const data = workflow.data;
  const selectedJob: ClientJobOption | undefined = data?.jobs.find(job => job.id === selectedId);
  const linkedClient = data?.clients.find(client => client.id === selectedJob?.client_organization_id);
  const selectedClient = data?.clients.find(client => client.id === clientId);
  const requests = availableClientRequests(data?.requests ?? [], clientId);
  const linkedRequests = availableClientRequests(data?.requests ?? [], linkedClient?.id ?? "");
  const documents = data?.documents.filter(document => document.job_id === selectedJob?.id) ?? [];
  const selectedDocument = documents.find(document => document.id === documentId);
  const confirmationScope = selectedJob && linkedClient && selectedDocument ? JSON.stringify([selectedJob.id, linkedClient.id, selectedDocument.id, displayName.trim()]) : "";
  const confirmed = Boolean(confirmation && confirmation === confirmationScope);
  const shares = data?.shares.filter(share => share.job_id === selectedJob?.id && share.client_organization_id === selectedJob?.client_organization_id) ?? [];
  const audience = data?.members.filter(member => member.client_organization_id === selectedJob?.client_organization_id) ?? [];
  const activeAudience = audience.filter(member => member.access_status === "active");
  const pendingAudience = audience.filter(member => member.access_status === "pending_setup");
  const locked = mutation.locked || workflow.loading || Boolean(workflow.error);

  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedJob || !selectedClient) return;
    await mutation.run("/api/operations/client", { command: "link_job", jobId: selectedJob.id, clientId, ...(requestId ? { requestId } : {}) },
      requestId ? "Request accepted and job linked to the client." : "Job linked to the client.");
  }
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedJob || !linkedClient) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const label = String(values.get("label") ?? "").trim();
    const eta = String(values.get("confirmedEtaAt") ?? "");
    const confirmedEtaAt = eta ? new Date(eta).toISOString() : undefined;
    const saved = await mutation.run("/api/operations/client", { command: "milestone", jobId: selectedJob.id, label, ...(confirmedEtaAt ? { confirmedEtaAt } : {}) }, "Approved update published to the client.");
    if (saved) form.reset();
  }
  async function share(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedJob || !linkedClient || !selectedDocument || !confirmed) return;
    const saved = await mutation.run("/api/operations/client", { command: "share", jobId: selectedJob.id, documentId: selectedDocument.id, displayName: displayName.trim() }, "Document shared with the confirmed client audience.");
    if (saved) { setDocumentId(""); setDisplayName(""); setConfirmation(null); }
  }

  return <section className={styles.panel} aria-labelledby="client-handover-title">
    <div className={styles.heading}><div><p className={styles.kicker}>Client handover</p><h2 id="client-handover-title">Approved updates and files</h2></div><ShieldCheck aria-hidden="true" className={styles.headingIcon} /></div>
    {mutation.submissions.map((submission,index)=><SubmissionRecovery key={index} submission={submission} onRecovered={()=>{void mutation.recovered();}}/>)}
    {!jobId && <label className={styles.field}>Accepted job<select value={selectedId ?? ""} onChange={event => { setChosenId(event.target.value); setClientId(""); setRequestId(""); setDocumentId(""); setDisplayName(""); setConfirmation(null); }} disabled={mutation.locked}><option value="">Choose a job</option>{choices.map(job => <option key={job.id} value={job.id}>{job.job_number} · {clientStatusLabel(job.status)}</option>)}</select></label>}
    {workflow.loading && <p role="status" className={styles.notice}>Loading client handover…</p>}
    {workflow.error && <div className={styles.error} role="alert"><p>{workflow.error}</p><button className={styles.secondary} type="button" disabled={workflow.loading || mutation.pending} onClick={() => void workflow.load()}>Retry loading</button></div>}
    {mutation.message && <div className={mutation.saved ? styles.success : styles.error} role={mutation.saved ? "status" : "alert"}><p>{mutation.message}</p>{mutation.uncertain && mutation.retryable && <button className={styles.secondary} type="button" disabled={mutation.pending} onClick={() => void mutation.retry()}>{mutation.pending ? "Confirming…" : "Retry the same action"}</button>}</div>}
    {!workflow.loading && !workflow.error && !selectedJob && <p className={styles.empty}>Choose an accepted job to link its client, approve updates and share verified files.</p>}
    {selectedJob && <>
      {selectedJob.client_organization_id && !linkedClient ? <p className={styles.error} role="alert">This job’s linked client is unavailable in the current list. Refresh client handover before publishing or changing its audience.</p> : !linkedClient ? <form className={styles.form} onSubmit={link}><p className={styles.notice}>This job is not linked to a client. Confirm the client and, if applicable, the request being accepted.</p><fieldset disabled={locked}>
        <label>Client<select required value={clientId} onChange={event => { setClientId(event.target.value); setRequestId(""); }}><option value="">Choose a client</option>{data?.clients.map(client => <option key={client.id} value={client.id}>{client.display_name}</option>)}</select></label>
        <label>Client request <span>(optional)</span><select value={requestId} onChange={event => setRequestId(event.target.value)} disabled={!clientId}><option value="">Link without accepting a request</option>{requests.map(request => <option key={request.id} value={request.id}>{request.reference} · {clientStatusLabel(request.status)}</option>)}</select></label>
        {requestId && <p className={styles.preview}>{requests.find(request => request.id === requestId)?.details}</p>}
        {selectedClient && <p className={styles.preview}>Audience: <strong>{selectedClient.display_name}</strong>. {requestId ? "This request will be accepted and linked to " : "Accepted work will be visible for "}<strong>{selectedJob.job_number}</strong>.</p>}
        <button className={styles.primary} type="submit" disabled={!clientId}>{mutation.pending ? "Saving…" : requestId ? "Accept request and link job" : "Confirm client link"}</button>
      </fieldset></form> : <>
        <div className={styles.audience}><ShareNetwork aria-hidden="true" /><div><strong>{linkedClient.display_name}</strong><p>Client audience for {selectedJob.job_number}. {activeAudience.length} member{activeAudience.length === 1 ? "" : "s"} with portal access shown.{pendingAudience.length > 0 && <> {pendingAudience.length} awaiting account setup.</>}{audience.length > activeAudience.length + pendingAudience.length && <> Some invitations are unavailable.</>}</p>{!activeAudience.length && <p>Only members with portal access can view the handover. None are shown in this view; review client access before relying on it.</p>}</div></div>
        {!!linkedRequests.length && <form className={styles.form} onSubmit={async event => { event.preventDefault(); if (!requestId || !linkedRequests.some(request => request.id === requestId)) return; const saved = await mutation.run("/api/operations/client", { command: "link_job", jobId: selectedJob.id, clientId: linkedClient.id, requestId }, "Client request accepted and linked to this job."); if (saved) setRequestId(""); }}><h3>Accept a client request for this job</h3><fieldset disabled={locked}><label>Pending request<select required value={requestId} onChange={event => setRequestId(event.target.value)}><option value="">Choose a request</option>{linkedRequests.map(request => <option key={request.id} value={request.id}>{request.reference} · {clientStatusLabel(request.status)}</option>)}</select></label>{requestId && <p className={styles.preview}>{linkedRequests.find(request => request.id === requestId)?.details}</p>}<button className={styles.primary} type="submit" disabled={!requestId}>Confirm request acceptance</button></fieldset></form>}
        <form className={styles.form} onSubmit={publish}><h3>Publish an approved update</h3><fieldset disabled={locked}><label>Client update<input name="label" required minLength={2} maxLength={160} placeholder="Describe a confirmed milestone" /></label><label>Staff confirmed ETA <span>(optional)</span><input name="confirmedEtaAt" type="datetime-local" /></label><p className={styles.hint}>Only record an ETA operations has confirmed. The date uses your device’s local time.</p><button className={styles.primary} type="submit">{mutation.pending ? "Saving…" : "Publish update"}</button></fieldset></form>
        <form className={styles.form} onSubmit={share}><h3>Share a verified file</h3><fieldset disabled={locked}><label>Job-linked document<select required value={documentId} onChange={event => { const selected = documents.find(document => document.id === event.target.value); setDocumentId(event.target.value); setDisplayName(selected?.original_filename ?? ""); setConfirmation(null); }}><option value="">Choose a verified file</option>{documents.map(document => <option key={document.id} value={document.id}>{document.original_filename}</option>)}</select></label>
          {!documents.length && <p className={styles.empty}>No verified, clean files are linked to this job yet. Review and link a document before sharing it.</p>}
          {selectedDocument && <><p className={styles.verified}><CheckCircle aria-hidden="true" /> Staff verified · Security scan clean</p><label>Client file name<input value={displayName} onChange={event => { setDisplayName(event.target.value); setConfirmation(null); }} required minLength={1} maxLength={160} /></label><div className={styles.preview}><FileText aria-hidden="true" /><div><strong>{displayName || selectedDocument.original_filename}</strong><p>Share with <strong>{linkedClient.display_name}</strong> for <strong>{selectedJob.job_number}</strong>.</p></div></div><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={event => setConfirmation(event.target.checked ? confirmationScope : null)} required /> I confirm this file and client audience.</label></>}
          <button className={styles.primary} type="submit" disabled={!selectedDocument || !confirmed || !displayName.trim()}>{mutation.pending ? "Sharing…" : "Confirm document share"}</button>
        </fieldset></form>
        <section className={styles.shareList} aria-labelledby="active-client-shares-title"><h3 id="active-client-shares-title">Active document shares</h3>{shares.length ? <ul>{shares.map(item => <li key={item.id}><div><strong>{item.display_name}</strong><small>Shared {new Date(item.shared_at).toLocaleDateString("en-ZA")}</small></div>{selectedShare === item.id ? <div className={styles.actions}><span>Remove client access to this file?</span><button className={styles.secondary} type="button" disabled={locked} onClick={() => setSelectedShare(null)}>Keep shared</button><button className={styles.danger} type="button" disabled={locked} onClick={async () => { const saved = await mutation.run("/api/operations/client", { command: "revoke_share", jobId: selectedJob.id, shareId: item.id }, "Client access to the document was revoked."); if (saved) setSelectedShare(null); }}>Confirm revoke</button></div> : <button className={styles.secondary} type="button" disabled={locked} onClick={() => setSelectedShare(item.id)}>Revoke share</button>}</li>)}</ul> : <p className={styles.empty}>No documents are currently shared for this job.</p>}</section>
      </>}
      {data && (data.totals.documents > data.documents.length || data.totals.shares > data.shares.length || data.totals.members > data.members.length) && <p className={styles.hint}>This view shows up to 300 verified files, 200 shares and 100 current memberships. Some older records may be outside this view.</p>}
    </>}
  </section>;
}

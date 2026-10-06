"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import styles from "./operations.module.css";

type Job = { id: string; job_number: string; status: string };
type Client = { id: string; display_name: string };
type Request = { id: string; reference: string; details: string; status: string; client_organization_id: string };

export function ClientOperationsPanel({ jobs, canManageClientAccounts, canViewDirectorOverview }: { jobs: Job[]; canManageClientAccounts: boolean; canViewDirectorOverview: boolean }) {
  const [clients, setClients] = useState<Client[]>([]); const [requests, setRequests] = useState<Request[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => { void fetch("/api/operations/client", { cache: "no-store" }).then((response) => response.json() as Promise<{ clients?: Client[]; requests?: Request[] }>)
    .then((data) => { setClients(data.clients ?? []); setRequests(data.requests ?? []); })
    .catch(() => setMessage("Client data unavailable.")); }, []);
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const command = String(form.get("command"));
    const body: Record<string, string> = { command, jobId: String(form.get("jobId")) };
    for (const key of ["clientId","requestId","label","confirmedEtaAt","documentId","displayName","shareId"]) {
      const value = form.get(key); if (value) body[key] = String(value);
    }
    if (body.confirmedEtaAt) body.confirmedEtaAt = new Date(body.confirmedEtaAt).toISOString();
    const response = await fetch("/api/operations/client", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Client publication saved." : result.error ?? "Could not save client publication.");
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/operations/client/invitations", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ clientId: form.get("clientId"), email: form.get("email"), role: form.get("role") }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Client invitation sent." : result.error ?? "Invitation failed.");
  }
  async function organizationAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/operations/client/organizations", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form)) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Client access updated. Refresh to see the change." : result.error ?? "Could not update client access.");
  }
  return <section className={styles.sectionBlock}><div className={styles.sectionTitle}><div><p className={styles.kicker}>Client access</p><h2>Requests and approved updates</h2></div></div>
    {message && <p role="status">{message}</p>}
    <p>Only accepted linked jobs appear to clients. Staff must approve each milestone, ETA and file.</p>
    {requests.length ? <ul>{requests.map((request) => <li key={request.id}><strong>{request.reference}</strong> · {clients.find((c) => c.id === request.client_organization_id)?.display_name ?? "Client"} · {request.status}<p>{request.details}</p></li>)}</ul> : <p>No client requests.</p>}
    {canManageClientAccounts && <><form onSubmit={organizationAction} className={styles.driverActions}><input type="hidden" name="action" value="create" />
      <label>Client organisation <input name="name" required minLength={2} maxLength={160} /></label><button type="submit">Create client</button></form>
      <form onSubmit={organizationAction} className={styles.driverActions}><input type="hidden" name="action" value="revoke_member" />
        <label>Client membership ID <input name="membershipId" required /></label><button type="submit">Revoke member access</button></form></>}
    {canManageClientAccounts && <form onSubmit={invite} className={styles.driverActions}>
      <label>Client <select name="clientId" required>{clients.map((client) => <option key={client.id} value={client.id}>{client.display_name}</option>)}</select></label>
      <label>Request <select name="requestId"><option value="">No request</option>{requests.filter((request) => request.status !== "accepted").map((request) => <option key={request.id} value={request.id}>{request.reference}</option>)}</select></label>
      <label>Email <input name="email" type="email" required /></label>
      <label>Access <select name="role"><option value="viewer">Viewer</option><option value="client_admin">Client administrator</option></select></label>
      <button type="submit" disabled={!clients.length}>Invite client member</button></form>}
    <form onSubmit={publish} className={styles.driverActions}><input type="hidden" name="command" value="link_job" />
      <label>Job <select name="jobId" required>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>
      <label>Client <select name="clientId" required>{clients.map((client) => <option key={client.id} value={client.id}>{client.display_name}</option>)}</select></label>
      <button type="submit" disabled={!jobs.length || !clients.length}>Link job to client</button></form>
    <form onSubmit={publish} className={styles.driverActions}><input type="hidden" name="command" value="milestone" />
      <label>Linked job <select name="jobId" required>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>
      <label>Public update <input name="label" minLength={2} maxLength={160} required /></label>
      <label>Staff confirmed ETA <input name="confirmedEtaAt" type="datetime-local" /></label>
      <button type="submit" disabled={!jobs.length}>Publish update</button></form>
    <form onSubmit={publish} className={styles.driverActions}><input type="hidden" name="command" value="share" />
      <label>Linked job <select name="jobId" required>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>
      <label>Verified document ID <input name="documentId" required /></label>
      <label>Client file name <input name="displayName" maxLength={160} required /></label>
      <button type="submit" disabled={!jobs.length}>Share document</button></form>
    <form onSubmit={publish} className={styles.driverActions}><input type="hidden" name="command" value="revoke_share" />
      <label>Linked job <select name="jobId" required>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_number}</option>)}</select></label>
      <label>Share ID <input name="shareId" required /></label><button type="submit" disabled={!jobs.length}>Revoke document share</button></form>
    {canViewDirectorOverview && <p><Link href="/operations/director">Director overview</Link></p>}
  </section>;
}

"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { UsersThree } from "@phosphor-icons/react";
import { clientMemberAccessLabel, clientStatusLabel } from "../../lib/operations/client-workflow";
import { ClientHandoverPanel } from "./ClientHandoverPanel";
import { useClientMutation, useClientWorkflow } from "./client-workflow-state";
import styles from "./client-workflow.module.css";

type Job = { id: string; job_number: string; status: string };
export function ClientOperationsPanel({ jobs, canManageClientAccounts, canViewDirectorOverview }: { jobs: Job[]; canManageClientAccounts: boolean; canViewDirectorOverview: boolean }) {
  const workflow = useClientWorkflow();
  const mutation = useClientMutation(workflow.load);
  const [clientId, setClientId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [revokeConfirmed, setRevokeConfirmed] = useState(false);
  const [reviewedAccess, setReviewedAccess] = useState(false);
  const data = workflow.data;
  const client = data?.clients.find(item => item.id === clientId);
  const members = data?.members.filter(item => item.client_organization_id === clientId) ?? [];
  const member = members.find(item => item.id === memberId);
  const invitations = data?.invitations.filter(item => item.client_organization_id === clientId) ?? [];
  const locked = mutation.locked || workflow.loading || Boolean(workflow.error);

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReviewedAccess(false);
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") ?? "").trim();
    const saved = await mutation.run("/api/operations/client/organizations", { action: "create", name }, "Client organization created.", false, "organization");
    if (saved) form.reset();
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReviewedAccess(false);
    if (!client) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const saved = await mutation.run("/api/operations/client/invitations", { clientId: client.id, email: String(values.get("email") ?? "").trim().toLowerCase(), role: String(values.get("role") ?? "viewer") },
      "Invitation queued. The client access list will show its current status.", true, "invitation");
    if (saved) form.reset();
  }
  async function revoke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReviewedAccess(false);
    if (!member || !revokeConfirmed) return;
    const saved = await mutation.run("/api/operations/client/organizations", { action: "revoke_member", membershipId: member.id },
      "Client member access revoked.", false, "revocation");
    if (saved) { setMemberId(""); setRevokeConfirmed(false); }
  }

  return <div className={styles.adminGrid} style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
    <section className={styles.panel} aria-labelledby="client-requests-admin-title">
      <div className={styles.heading}><div><p className={styles.kicker}>Client workflow</p><h2 id="client-requests-admin-title">Requests and client access</h2></div><UsersThree className={styles.headingIcon} aria-hidden="true" /></div>
      <p>Operations accepts each request and approves every update and file shared with a client.</p>
      {workflow.loading && <p role="status" className={styles.notice}>Loading client requests and access…</p>}
      {workflow.error && <div className={styles.error} role="alert"><p>{workflow.error}</p><button className={styles.secondary} type="button" disabled={workflow.loading || mutation.pending} onClick={() => void workflow.load()}>Retry loading clients</button></div>}
      {mutation.message && <div className={mutation.saved ? styles.success : styles.error} role={mutation.saved ? "status" : "alert"}><p>{mutation.message}</p>{mutation.uncertain && <div className={styles.actions}>
        {mutation.retryable ? <button className={styles.secondary} type="button" disabled={mutation.pending} onClick={() => void mutation.retry()}>{mutation.pending ? "Confirming…" : "Retry the same action"}</button> : <><button className={styles.secondary} type="button" disabled={workflow.loading} onClick={async () => setReviewedAccess(await workflow.load())}>Refresh access list</button><button className={styles.secondary} type="button" disabled={!reviewedAccess || workflow.loading || Boolean(workflow.error)} onClick={mutation.reviewed}>Continue after reviewing the list</button></>}
      </div>}</div>}
      {data && <>
        <ul className={styles.records}>{data.requests.map(request => <li key={request.id}><div className={styles.recordDetails}><strong>{request.reference}</strong><small>{data.clients.find(item => item.id === request.client_organization_id)?.display_name ?? "Client outside this list"} · {clientStatusLabel(request.status)}</small><details><summary>Request details</summary><p>{request.details}</p></details>{request.status === "accepted" && request.job_id && <Link className={styles.link} href={"/operations/jobs/" + request.job_id}>Open accepted job</Link>}</div><time dateTime={request.created_at}>{new Date(request.created_at).toLocaleDateString("en-ZA")}</time></li>)}</ul>
        {!data.requests.length && !workflow.error && <p className={styles.empty}>No client requests have been submitted.</p>}
        {data.totals.requests > data.requests.length && <p className={styles.hint}>Showing the latest {data.requests.length} of {data.totals.requests} client requests.</p>}
        {canManageClientAccounts && <div className={styles.adminGrid}>
          <form className={styles.form} onSubmit={createClient}><h3>Create a client organization</h3><fieldset disabled={locked}><label>Organization name<input name="name" minLength={2} maxLength={160} required autoComplete="organization" /></label><button className={styles.primary} type="submit">{mutation.pending ? "Saving…" : "Create client"}</button></fieldset></form>
          <div className={styles.form}><h3>Manage a client’s access</h3><label className={styles.field}>Client organization<select value={clientId} onChange={event => { setClientId(event.target.value); setMemberId(""); setRevokeConfirmed(false); }} disabled={mutation.locked || workflow.loading}><option value="">Choose a client</option>{data.clients.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select></label>
            {client && <>
              <form className={styles.form} onSubmit={invite}><h3>Invite a member</h3><fieldset disabled={locked}><label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" /></label><label>Client role<select name="role"><option value="viewer">Viewer</option><option value="client_admin">Client administrator</option></select></label><p className={styles.hint}>The invitation goes to this address for {client.display_name}.</p><button className={styles.primary} type="submit">{mutation.pending ? "Queuing…" : "Queue invitation"}</button></fieldset></form>
              <section className={styles.shareList}><h3>Pending invitations</h3>{invitations.length ? <ul>{invitations.map(item => <li key={item.id}><div><strong>{item.canonical_email}</strong><small>{item.requested_role === "client_admin" ? "Client administrator" : "Viewer"} · {clientStatusLabel(item.status)} · expires {new Date(item.expires_at).toLocaleDateString("en-ZA")}</small></div></li>)}</ul> : <p className={styles.empty}>No pending invitations in this view.</p>}</section>
              <section className={styles.shareList}><h3>Members &amp; access</h3>{members.length ? <><ul>{members.map(item => <li key={item.id}><div><strong>{item.display_name}</strong><small>{item.role === "client_admin" ? "Client administrator" : "Viewer"} · {clientMemberAccessLabel(item.access_status)}</small></div></li>)}</ul><form className={styles.form} onSubmit={revoke}><fieldset disabled={locked}><label>Member to revoke<select required value={memberId} onChange={event => { setMemberId(event.target.value); setRevokeConfirmed(false); }}><option value="">Choose a member</option>{members.map(item => <option key={item.id} value={item.id}>{item.display_name} · {clientMemberAccessLabel(item.access_status)}</option>)}</select></label>{member && <label className={styles.check}><input type="checkbox" required checked={revokeConfirmed} onChange={event => setRevokeConfirmed(event.target.checked)} />Remove {member.display_name}’s access to {client.display_name}, including any pending invitation.</label>}<button className={styles.danger} type="submit" disabled={!member || !revokeConfirmed}>{mutation.pending ? "Saving…" : "Confirm revoke access"}</button></fieldset></form></> : <p className={styles.empty}>No current memberships in this view.</p>}</section>
            </>}
          </div>
        </div>}
        {(data.totals.clients > data.clients.length || data.totals.members > data.members.length || data.totals.invitations > data.invitations.length) && <p className={styles.hint}>This view shows up to 200 clients, 100 current memberships and 100 pending invitations.</p>}
      </>}
      {canViewDirectorOverview && <p><Link className={styles.link} href="/operations/director">Director overview</Link></p>}
    </section>
    <ClientHandoverPanel jobs={jobs} onChanged={async () => { await workflow.load(); }} />
  </div>;
}

"use client";

import Link from "next/link";
import { useSubmission } from "../../../lib/operations/use-submission";
import { SubmissionRecovery } from "../../operations/SubmissionRecovery";
import { useCallback, useEffect, useRef, useState } from "react";

type Member = { id: string; display_name: string; role: string; is_active: boolean };
type Grant = { id: string; movement_id: string; assignee_type: string; assignee_name: string; assignee_membership_id: string | null; driver_membership_id: string | null; expires_at: string; revoked_at: string | null };

export function ExternalAccessManager() {
  const submission=useSubmission({scope:"external-access-management",endpoint:"/api/operations/external-access",method:"PATCH"});
  const [members, setMembers] = useState<Member[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [message, setMessage] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const mutationLock = useRef(false);
  const load = useCallback(async () => {
    const res = await fetch("/api/operations/external-access", { cache: "no-store" });
    if (!res.ok) throw new Error("Accounts are unavailable.");
    const data = await res.json() as { members: Member[]; grants: Grant[] };
    if (!Array.isArray(data.members) || !Array.isArray(data.grants)) throw new Error("Accounts are unavailable.");
    return data;
  }, []);
  useEffect(() => {
    let active = true;
    void load().then(data => { if (active) { setMembers(data.members); setGrants(data.grants); setLoaded(true); } })
      .catch(error => { if (active) setLoadError(error instanceof Error ? error.message : "Accounts are unavailable."); });
    return () => { active = false; };
  }, [load]);
  async function refresh() {
    try {
      const updated = await load(); setMembers(updated.members); setGrants(updated.grants); setLoaded(true); setLoadError(""); setNeedsReload(false);
    } catch { setLoadError("Accounts could not be refreshed. Retry loading before making another change."); }
  }
  async function send(body: unknown) {
    if (mutationLock.current || needsReload || !loaded || loadError) return;
    mutationLock.current = true; setBusy(true); setMessage(""); setMutationError("");
    try {
      const intent=submission.prepare(body);
      const res = await fetch("/api/operations/external-access", { method:"PATCH",
        headers: { "content-type": "application/json", "Idempotency-Key":intent.key }, body:intent.body });
      const data = await res.json() as { error?: string; notificationWarning?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not save the change.");
      }
      submission.reset();setMessage("Saved.");
      setNeedsReload(true); await refresh();
    } catch (error) { setMutationError(error instanceof Error ? error.message : "Could not save the change."); }
    finally { mutationLock.current = false; setBusy(false); }
  }
  return <>
    <SubmissionRecovery submission={submission} onRecovered={()=>{void refresh();setMessage("Original account or assignment change confirmed.");}}/>
    {!loaded && !loadError && <p role="status">Loading accounts…</p>}
    {loadError && <p role="alert">{loadError}</p>}
    <button type="button" disabled={busy} onClick={() => void refresh()}>Refresh accounts</button>
    {mutationError && <p role="alert">{mutationError}</p>}
    {message && <p role="status">{message}</p>}
    <p><Link href="/operations/people">Invite Driver accounts in People &amp; access</Link></p>
    <section><h2>Accounts</h2>{loaded && !loadError && members.length === 0 && <p>No external accounts yet.</p>}<ul>{members.map(member => <li key={member.id}>
      {member.display_name} · {member.role} · {member.is_active ? "Active" : "Pending or revoked"}{" "}
      {member.is_active && <button type="button" disabled={busy || needsReload || !loaded || Boolean(loadError)} onClick={() => {
        if (window.confirm(`Revoke ${member.display_name}'s access?`)) void send({ action: "revoke", membershipId: member.id });
      }}>Revoke</button>}
    </li>)}</ul></section>
    <section><h2>Movement assignments</h2><p>Only explicitly linked accounts can open a movement.</p>
      {loaded && !loadError && grants.length === 0 && <p>No current movement assignments.</p>}<ul>{grants.map(grant => {
        const eligible = members.filter(m => m.is_active && m.role === grant.assignee_type &&
          (grant.assignee_type !== "driver" || m.id === grant.driver_membership_id));
        return <li key={grant.id} style={{ marginBottom: "1rem" }}>
          Movement {grant.movement_id} · {grant.assignee_name} · {grant.assignee_type}<br />
          <label>Account <select disabled={busy || needsReload || !loaded || Boolean(loadError) || eligible.length === 0} value={grant.assignee_membership_id ?? ""}
            onChange={event => { if (event.target.value) void send({ action: "link", accessId: grant.id, membershipId: event.target.value }); }}>
            <option value="">No account linked</option>
            {eligible.map(m => <option value={m.id} key={m.id}>{m.display_name}</option>)}
          </select></label>
        </li>;
      })}</ul>
    </section>
  </>;
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./operations.module.css";

import { useSubmission } from "../../lib/operations/use-submission";
import { SubmissionRecovery } from "./SubmissionRecovery";

type StaffRole = "administrator" | "director" | "coordinator";
type Staff = { id: string; email: string; displayName: string; role: string; active: boolean; status: string };
const roleOptions: { value: StaffRole; label: string }[] = [
  { value: "coordinator", label: "Coordinator" },
  { value: "director", label: "Director" },
  { value: "administrator", label: "Administrator" },
];

export function StaffAccessPanel() {
  const submission=useSubmission({scope:"staff-access-management",endpoint:"/api/staff/access",method:"PATCH"});
  const [members, setMembers] = useState<Staff[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const mutationLock = useRef(false);
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/staff/access", { cache: "no-store" });
      const body = await response.json() as { members?: Staff[]; error?: string };
      if (response.status === 403) { setNeedsMfa(true); return; }
      if (!response.ok) throw new Error(body.error ?? "Staff access could not be loaded.");
      if (!Array.isArray(body.members)) throw new Error("Staff access could not be loaded.");
      setMembers(body.members); setNeedsMfa(false); setLoadError(""); setLoaded(true); setNeedsReload(false);
    } catch (cause) { setLoadError(cause instanceof Error ? cause.message : "Staff access could not be loaded."); }
  }, []);
  useEffect(() => {
    let active = true;
    void fetch("/api/staff/access", { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json() as { members?: Staff[]; error?: string } }))
      .then(({ response, body }) => {
        if (!active) return;
        if (response.status === 403) { setNeedsMfa(true); return; }
        if (!response.ok || !Array.isArray(body.members)) { setLoadError(body.error ?? "Staff access could not be loaded."); return; }
        setMembers(body.members); setNeedsMfa(false); setLoaded(true);
      })
      .catch(() => { if (active) setLoadError("Staff access could not be loaded."); });
    return () => { active = false; };
  }, []);

  async function change(member: Staff, action: "role" | "revoke", role?: string) {
    if (action === "revoke" && !window.confirm(`Revoke DS workspace access for ${member.email || member.displayName}?`)) return;
    if (mutationLock.current || needsReload || !loaded || loadError) return;
    mutationLock.current = true; setBusy(true); setMessage(""); setError("");
    try {
      const intent=submission.prepare({action,membershipId:member.id,...(role?{role}:{})});
      const response = await fetch("/api/staff/access", { method: "PATCH", headers: { "content-type": "application/json", "Idempotency-Key":intent.key },body:intent.body });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Access could not be changed.");
      submission.reset();
      setNeedsReload(true);
      setMessage(action === "revoke" ? "DS workspace access revoked." : "Role updated.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Access could not be changed."); }
    finally { mutationLock.current = false; setBusy(false); }
  }

  return <section id="staff-access" className={styles.sectionBlock}>
    <div className={styles.sectionTitle}><div><p className={styles.kicker}>Portal administration</p><h2>Staff access</h2></div>
      <button type="button" onClick={() => void load()}>Refresh</button></div>
    {needsMfa ? <p>Verify your administrator sign-in to manage access. <Link href="/account-security">Verify authenticator</Link></p> : <>
      <p><Link href="/operations/people">Invite or re-invite users in People &amp; access</Link></p>
      <div className={styles.staffList}>
        {loaded && !loadError && members.length === 0 && <p>No staff access records yet.</p>}
        {members.map((member) => <article key={member.id}>
          <div><strong>{member.email || member.displayName}</strong><small>{member.status === "active" || (member.active && member.status === "accepted") ? "Active" : member.status}</small></div>
          {member.active ? <div className={styles.staffActions}>
            <form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void change(member, "role", String(form.get("role"))); }}>
              <label>Role <select name="role" defaultValue={member.role === "staff" || member.role === "portal_admin" ? "" : member.role} key={`${member.id}-${member.role}`} required>
                {(member.role === "staff" || member.role === "portal_admin") && <option value="">Select modern role to migrate legacy access</option>}
                {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
              <button type="submit" disabled={busy || needsReload || !loaded || Boolean(loadError)}>Save role</button>
            </form>
            <button type="button" disabled={busy || needsReload || !loaded || Boolean(loadError)} onClick={() => void change(member, "revoke")}>Revoke</button>
          </div> : <p><Link href="/operations/people">Review invitations or grant access again in People &amp; access</Link></p>}
        </article>)}
      </div>
    </>}
    <SubmissionRecovery submission={submission} onRecovered={()=>{void load();setMessage("Original staff access change confirmed.");}}/>
    {!loaded && !loadError && !needsMfa && <p role="status">Loading staff access…</p>}
    {loadError && <p role="alert">{loadError} Retry Refresh to check current access before another change.</p>}
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </section>;
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./operations.module.css";

type StaffRole = "administrator" | "director_manager" | "operations_controller" | "coordinator" | "staff" | "portal_admin";
type Staff = { id: string; email: string; displayName: string; role: StaffRole; active: boolean; status: string };
const roleOptions: { value: Exclude<StaffRole, "staff" | "portal_admin">; label: string }[] = [
  { value: "operations_controller", label: "Operations controller" },
  { value: "coordinator", label: "Coordinator" },
  { value: "director_manager", label: "Director / manager" },
  { value: "administrator", label: "Administrator" },
];

export function StaffAccessPanel() {
  const [members, setMembers] = useState<Staff[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(false);
  const pendingRequest = useRef<{ key: string; id: string } | null>(null);
  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/staff/access", { cache: "no-store" });
      const body = await response.json() as { members?: Staff[]; error?: string };
      if (response.status === 403) { setNeedsMfa(true); return; }
      if (!response.ok) throw new Error(body.error ?? "Staff access could not be loaded.");
      setMembers(body.members ?? []); setNeedsMfa(false); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Staff access could not be loaded."); }
  }, []);
  useEffect(() => {
    let active = true;
    void fetch("/api/staff/access", { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json() as { members?: Staff[]; error?: string } }))
      .then(({ response, body }) => {
        if (!active) return;
        if (response.status === 403) { setNeedsMfa(true); return; }
        if (!response.ok) { setError(body.error ?? "Staff access could not be loaded."); return; }
        setMembers(body.members ?? []); setNeedsMfa(false);
      })
      .catch(() => { if (active) setError("Staff access could not be loaded."); });
    return () => { active = false; };
  }, []);

  async function grant(email: string, role: string) {
    setBusy(true); setMessage(""); setError("");
    try {
      const key = `${email.trim().toLowerCase()}|${role}`;
      if (pendingRequest.current?.key !== key) pendingRequest.current = { key, id: crypto.randomUUID() };
      const response = await fetch("/api/staff/invitations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, role, requestId: pendingRequest.current.id }) });
      const body = await response.json() as { error?: string; status?: string; deliveryStatus?: string };
      if (!response.ok) throw new Error(body.error ?? "Access could not be granted.");
      pendingRequest.current = null;
      setMessage(body.status === "active" ? "Access granted. Notification queued." : "Invitation queued. Access begins after password setup.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Access could not be granted."); }
    finally { setBusy(false); }
  }

  async function change(member: Staff, action: "role" | "revoke", role?: string) {
    if (action === "revoke" && !window.confirm(`Revoke DS workspace access for ${member.email || member.displayName}?`)) return;
    setBusy(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/staff/access", { method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, membershipId: member.id, ...(role ? { role } : {}) }) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Access could not be changed.");
      setMessage(action === "revoke" ? "DS workspace access revoked." : "Role updated.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Access could not be changed."); }
    finally { setBusy(false); }
  }

  return <section id="staff-access" className={styles.sectionBlock}>
    <div className={styles.sectionTitle}><div><p className={styles.kicker}>Portal administration</p><h2>Staff access</h2></div>
      <button type="button" onClick={() => void load()}>Refresh</button></div>
    {needsMfa ? <p>Verify your administrator sign-in to manage access. <Link href="/account-security">Verify authenticator</Link></p> : <>
      <form className={styles.staffGrant} onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void grant(String(form.get("email")), String(form.get("role"))); }}>
        <label>Email <input name="email" type="email" required maxLength={254} /></label>
        <label>Role <select name="role" defaultValue="operations_controller">{roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <button type="submit" disabled={busy}>Grant access</button>
      </form>
      <div className={styles.staffList}>
        {members.length === 0 && <p>No staff access records yet.</p>}
        {members.map((member) => <article key={member.id}>
          <div><strong>{member.email || member.displayName}</strong><small>{member.status === "active" || (member.active && member.status === "accepted") ? "Active" : member.status}</small></div>
          {member.active ? <div className={styles.staffActions}>
            <form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void change(member, "role", String(form.get("role"))); }}>
              <label>Role <select name="role" defaultValue={member.role === "staff" || member.role === "portal_admin" ? "" : member.role} key={`${member.id}-${member.role}`} required>
                {(member.role === "staff" || member.role === "portal_admin") && <option value="">Select modern role to migrate legacy access</option>}
                {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
              <button type="submit" disabled={busy}>Save role</button>
            </form>
            <button type="button" disabled={busy} onClick={() => void change(member, "revoke")}>Revoke</button>
          </div> : <form className={styles.staffActions} onSubmit={(event) => {
            event.preventDefault(); const form = new FormData(event.currentTarget);
            void grant(member.email, String(form.get("role")));
          }}>
            <label>Role <select name="role" defaultValue={member.role === "staff" || member.role === "portal_admin" ? "" : member.role} required>
              {(member.role === "staff" || member.role === "portal_admin") && <option value="">Select modern role</option>}
              {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <button type="submit" disabled={busy || !member.email}>
              {member.status === "pending" || member.status === "expired" ? "Resend invitation" : "Grant again"}</button>
          </form>}
        </article>)}
      </div>
    </>}
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </section>;
}

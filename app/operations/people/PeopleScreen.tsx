"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { Block, Button, DataTable, DetailPanel, Field, NavStrip, Pill, Toast } from "../../ds";
import { INVITABLE_STAFF_ROLES, ROLE_DISPLAY_NAMES, STAFF_ROLES } from "../../../lib/domain/roles";
import { actionLabel, type AccessEvent, type PeopleMember, type PeopleSnapshot } from "./model";
import styles from "./styles";

const timeFormat = new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Johannesburg" });
const accessSummary = {
  admin: "Manage staff access and review access history.",
  director: "Review operations and escalations. The People & access screen is Admin-only.",
  ops_controller: "Coordinate operations and sign off readiness.",
  staff: "Handle day-to-day jobs, intake and enquiries.",
  driver: "Open assigned work with a one-time job link.",
} as const;
const statusOrder = { Expired: 0, Invited: 1, Revoked: 2, Active: 3 } as const;

function EventTime({ event }: { event?: AccessEvent }) {
  if (!event) return <span>No action recorded</span>;
  return <><strong>{actionLabel(event.kind)}</strong><time dateTime={event.at}>{timeFormat.format(new Date(event.at))} SAST</time></>;
}

export function PeopleScreen({ members, recent }: PeopleSnapshot) {
  const router = useRouter();
  const rows = [...members].sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || a.name.localeCompare(b.name));
  const [current, setCurrent] = useState<string | null>(rows[0]?.id ?? null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();
  const [busy, setBusy] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const detail = useRef<HTMLDivElement>(null);
  const invitationRoleId = useId();
  const changeRoleId = useId();
  const selected = rows.find(member => member.id === current);
  const count = (status: PeopleMember["status"]) => rows.filter(member => member.status === status).length;
  const names = new Map(rows.map(member => [member.id, member.name]));

  function select(member: PeopleMember) {
    setCurrent(member.id);
    setConfirmRevoke(false);
    requestAnimationFrame(() => detail.current?.focus());
  }

  async function submit(path: string, method: "POST" | "PATCH", body: Record<string, unknown>, success: string) {
    setBusy(true); setFeedback(undefined);
    try {
      const response = await fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json() as { error?: string; notificationWarning?: string };
      if (!response.ok) throw new Error(result.error ?? "The change could not be saved.");
      setFeedback({ error: Boolean(result.notificationWarning), text: result.notificationWarning ?? success });
      setConfirmRevoke(false);
      router.refresh();
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "The change could not be saved." });
    } finally { setBusy(false); }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void submit("/api/staff/invitations", "POST", { email: form.get("email"), role: form.get("role") }, "Invitation processed.");
  }

  return <main className={`ds-surface ${styles.page}`}>
    <aside className={styles.navigation}>
      <Link href="/operations">← Operations</Link>
      <span aria-current="page">People &amp; access</span>
    </aside>
    <div className={styles.content}>
      <h1>People &amp; access</h1>
      <NavStrip eyebrow="Admin only" title={`${rows.length} staff ${rows.length === 1 ? "account" : "accounts"}`}
        counts={[{ label: "Active", value: count("Active") }, { label: "Invited", value: count("Invited") },
          { label: "Expired", value: count("Expired"), tone: "high" }, { label: "Revoked", value: count("Revoked") }]}
        actions={<a className={styles.inviteLink} href="#invite">Invite someone</a>} />
      <Block title="Who can do what">
        <ul className={styles.roleList}>{STAFF_ROLES.map(role =>
          <li key={role}><Pill>{ROLE_DISPLAY_NAMES[role]} · {rows.filter(member => member.role === role).length}</Pill></li>)}</ul>
        <p>Drivers use one-time job links. Client access is separate.</p>
      </Block>
      {feedback && <Toast tone={feedback.error ? "error" : "success"} title={feedback.text} />}
      <div className={styles.split}>
        <Block className={styles.table}>
          <DataTable caption="Staff members" rows={rows} rowKey={member => member.id} columns={[
            { key: "member", label: "Member", rowHeader: true, render: member => <Button variant="secondary"
                className={styles.member} aria-pressed={selected?.id === member.id} onClick={() => select(member)}>{member.name}</Button> },
            { key: "role", label: "Role", render: member => <Pill>{ROLE_DISPLAY_NAMES[member.role]}</Pill> },
            { key: "status", label: "Status", render: member => <span className={styles.status} data-state={member.status}>{member.status}</span> },
            { key: "last", label: "Last action", render: member => <span className={styles.event}><EventTime event={member.lastAction} /></span> },
          ]} emptyMessage="No staff memberships yet." />
        </Block>
        <div ref={detail} tabIndex={-1} className={styles.detail} aria-label="Selected member">
          {selected ? <DetailPanel title={selected.name} reference={selected.email || undefined}>
            <p><Pill>{ROLE_DISPLAY_NAMES[selected.role]}</Pill> <span className={styles.status} data-state={selected.status}>{selected.status}</span></p>
            <p>{accessSummary[selected.role]}</p>
            <h3>Last recorded action</h3><p className={styles.event}><EventTime event={selected.lastAction}/></p>
            {selected.status === "Active" && <form key={`${selected.id}:${selected.role}`} className={styles.form}
              onSubmit={event => {
                event.preventDefault();
                const role = new FormData(event.currentTarget).get("role");
                if (role !== selected.role) void submit("/api/staff/access", "PATCH",
                  { membershipId: selected.id, action: "role", role }, "Role updated.");
              }}>
              <label htmlFor={changeRoleId}>New role</label>
              <select id={changeRoleId} name="role" defaultValue={selected.role} disabled={busy}>
                {STAFF_ROLES.map(role => <option key={role} value={role}>{ROLE_DISPLAY_NAMES[role]}</option>)}
              </select>
              <Button type="submit" disabled={busy}>Save role</Button>
            </form>}
            {(selected.status === "Active" || selected.status === "Invited" || selected.status === "Expired") &&
              (confirmRevoke ? <div className={styles.revoke} aria-live="polite"><p>Revoke workspace access for {selected.name}?</p>
                <Button variant="ink" disabled={busy} onClick={() => void submit("/api/staff/access", "PATCH",
                  { membershipId: selected.id, action: "revoke" }, "Access revoked.")}>Confirm revocation</Button>{" "}
                <Button variant="secondary" onClick={() => setConfirmRevoke(false)}>Cancel</Button></div> :
                <Button variant="secondary" disabled={busy} onClick={() => setConfirmRevoke(true)}>Revoke access</Button>)}
            {selected.status !== "Active" && selected.email && selected.role !== "driver" &&
              <Button variant="secondary" disabled={busy} onClick={() => void submit("/api/staff/invitations", "POST",
                { email: selected.email, role: selected.role }, "Invitation processed.")}>{selected.status === "Invited" ? "Resend invitation" : "Invite again"}</Button>}
          </DetailPanel> : <Block title="Member details"><p>Select a staff member to review access.</p></Block>}
        </div>
      </div>
      <div className={styles.split}>
        <section id="invite"><Block title="Invite someone">
          <form onSubmit={invite} className={styles.form}>
            <Field name="email" label="Work email" type="email" autoComplete="email" maxLength={254} required />
            <label htmlFor={invitationRoleId}>Role</label>
            <select id={invitationRoleId} name="role" defaultValue="staff" disabled={busy}>
              {INVITABLE_STAFF_ROLES.map(role => <option key={role} value={role}>{ROLE_DISPLAY_NAMES[role]}</option>)}
            </select>
            <Button type="submit" disabled={busy}>Send invitation</Button>
          </form>
        </Block></section>
        <Block title="Recent access changes">
          {recent.length ? <ul className={styles.history}>{recent.map((event, i) =>
            <li key={`${event.memberId}:${event.at}:${i}`}>
              <span>{names.get(event.memberId) ?? "Staff membership"}</span> <span className={styles.event}><EventTime event={event} /></span>
            </li>)}</ul> : <p>No access changes recorded.</p>}
        </Block>
      </div>
    </div>
  </main>;
}

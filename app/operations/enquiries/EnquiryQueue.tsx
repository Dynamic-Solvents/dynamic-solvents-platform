"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import styles from "./enquiries.module.css";

type Enquiry = { id: string; kind: string; name: string; email: string; company: string | null; phone: string | null;
  subject: string; message: string; details: Record<string, unknown>; status: string; outcome: string | null;
  assigned_membership_id: string | null; followup_at: string | null; version: number; linked_job_id: string | null; created_at: string };
type Member = { id: string; display_name: string; role: string };
type History = { id: number; enquiry_id: string; actor_membership_id: string; action: string; note: string | null; created_at: string };
type Queue = { enquiries: Enquiry[]; members: Member[]; history: History[]; canTriage: boolean };

export function EnquiryQueue({ role }: { role: string }) {
  const [data, setData] = useState<Queue>({ enquiries: [], members: [], history: [], canTriage: false });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const settingsManager = ["administrator", "portal_admin", "director_manager"].includes(role);
  const manager = settingsManager || data.canTriage;
  const load = useCallback(async () => {
    const response = await fetch("/api/operations/enquiries", { cache: "no-store" });
    const result = await response.json().catch(() => ({})) as Queue & { error?: string };
    if (response.ok) { setData(result); setMessage(""); }
    else setMessage(result.error ?? "Could not load enquiries.");
    setLoading(false);
  }, []);
  useEffect(() => {
    let active = true;
    void fetch("/api/operations/enquiries", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({})) as Queue & { error?: string };
        if (active) {
          if (response.ok) { setData(result); setMessage(""); }
          else setMessage(result.error ?? "Could not load enquiries.");
          setLoading(false);
        }
      })
      .catch(() => { if (active) { setMessage("Could not load enquiries."); setLoading(false); } });
    return () => { active = false; };
  }, []);
  const current = data.enquiries.find((item) => item.id === selected) ?? data.enquiries[0];
  const memberName = (id: string | null) => data.members.find((m) => m.id === id)?.display_name ?? "Unassigned";
  async function submit(command: Record<string, unknown>): Promise<boolean> {
    if (!current) return false;
    setMessage("Saving…");
    const response = await fetch("/api/operations/enquiries", { method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ enquiryId: current.id, expectedVersion: current.version, ...command }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) { setMessage(result.error ?? "Could not save this enquiry."); return false; }
    await load();
    return true;
  }
  return <main className={styles.shell}>
    <header><Link href="/operations">← Operations</Link><h1>Enquiries</h1><p>{manager ? "Triage, assign and follow up on public requests." : "Your assigned enquiries and follow-ups."}</p>
      {settingsManager && <p><Link href="/operations/enquiries/triage">Configure owners and reminder calendar</Link></p>}</header>
    <p role="status">{message}</p>
    <div className={styles.layout}>
      <aside className={styles.list} aria-label="Enquiry queue">
        {loading ? <p>Loading enquiries…</p> : data.enquiries.length === 0 ? <p>No enquiries in your queue.</p> :
          data.enquiries.map((item) => <button type="button" key={item.id} className={item.id === current?.id ? styles.selected : ""} onClick={() => setSelected(item.id)}>
            <strong>{item.subject}</strong><span>{item.name} · {item.status.replaceAll("_", " ")}</span><small>{new Date(item.created_at).toLocaleString("en-ZA")}</small>
          </button>)}
      </aside>
      {current && <article className={styles.detail} key={current.id}>
        <h2>{current.subject}</h2><p><strong>{current.name}</strong> · <a href={`mailto:${current.email}`}>{current.email}</a>{current.phone && <> · {current.phone}</>}</p>
        {current.company && <p>Company: {current.company}</p>}
        <p className={styles.message}>{current.message}</p>
        {Object.keys(current.details ?? {}).length > 0 && <dl>{Object.entries(current.details).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>}
        <p>Status: <strong>{current.status.replaceAll("_", " ")}</strong>{current.outcome && <> · {current.outcome}</>}{current.linked_job_id && <> · <Link href="/operations">Linked draft job</Link></>}</p>
        <p>Assignee: {memberName(current.assigned_membership_id)} · Follow-up: {current.followup_at ? new Date(current.followup_at).toLocaleString("en-ZA") : "Not set"} · Version {current.version}</p>
        {current.status !== "closed" && <section className={styles.actions} aria-label="Enquiry actions">
          {manager && <CommandForm title="Assign or reassign" action="assign" members={data.members} onSubmit={submit} />}
          {current.assigned_membership_id && <>
            <CommandForm title="Record note" action="note" onSubmit={submit} />
            <CommandForm title="Mark in progress" action="progress" onSubmit={submit} />
            <CommandForm title="Await customer" action="await_customer" onSubmit={submit} />
          </>}
          {manager && <>
            <CommandForm title="Close enquiry" action="close" onSubmit={submit} />
            {current.assigned_membership_id && <ConvertForm enquiry={current} members={data.members} onSubmit={submit} />}
          </>}
        </section>}
        {current.status === "closed" && current.outcome !== "converted" && manager &&
          <section className={styles.actions} aria-label="Reopen enquiry"><CommandForm title="Reopen enquiry" action="reopen" members={data.members} onSubmit={submit} /></section>}
        <section><h3>History</h3><ol>{data.history.filter((event) => event.enquiry_id === current.id).map((event) =>
          <li key={event.id}>{new Date(event.created_at).toLocaleString("en-ZA")} · {memberName(event.actor_membership_id)} · {event.action}{event.note && <> — {event.note}</>}</li>)}</ol></section>
      </article>}
    </div>
  </main>;
}

function CommandForm({ title, action, members, onSubmit }: { title: string; action: string; members?: Member[]; onSubmit: (value: Record<string, unknown>) => Promise<boolean> }) {
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const values = new FormData(form);
    const saved = await onSubmit({ action, assigneeId: values.get("assigneeId"),
      followupAt: values.get("followupAt") ? new Date(String(values.get("followupAt"))).toISOString() : null,
      note: values.get("note"), outcome: values.get("outcome") });
    if (saved) form.reset();
  }
  return <form onSubmit={(event) => void handle(event)}><h3>{title}</h3>
    {["assign", "reopen"].includes(action) && <label>Assignee<select name="assigneeId" required><option value="">Choose staff member</option>{members?.filter((m) => !["driver", "subcontractor", "finance_read_only"].includes(m.role)).map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label>}
    {["assign", "progress", "await_customer", "reopen"].includes(action) && <label>Next follow-up<input name="followupAt" type="datetime-local" required /></label>}
    {action === "close" && <label>Outcome<select name="outcome" required><option value="">Choose outcome</option><option value="declined">Declined</option><option value="spam">Spam</option><option value="resolved">Resolved</option></select></label>}
    <label>Note<textarea name="note" maxLength={4000} required={["note", "await_customer", "close", "reopen"].includes(action)} /></label>
    <button type="submit">{title}</button>
  </form>;
}

function ConvertForm({ enquiry, members, onSubmit }: { enquiry: Enquiry; members: Member[]; onSubmit: (value: Record<string, unknown>) => Promise<boolean> }) {
  const [key, setKey] = useState(() => crypto.randomUUID());
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget);
    const get = (name: string) => String(values.get(name) ?? "").trim();
    const saved = await onSubmit({ action: "convert", conversionKey: key, note: get("note"), job: {
      clientName: get("clientName"), customerReference: get("customerReference"), serviceType: get("serviceType"),
      direction: get("direction"), cargoSummary: get("cargoSummary"), primaryOwnerId: get("primaryOwnerId"),
      backupOwnerId: get("backupOwnerId"), handlingRequirements: [], stops: [
        { type: "pickup", name: get("pickupName"), address: get("pickupAddress") },
        { type: "delivery", name: get("deliveryName"), address: get("deliveryAddress") },
      ],
    } });
    if (saved) setKey(crypto.randomUUID());
  }
  const owners = members.filter((m) => !["driver", "subcontractor", "finance_read_only"].includes(m.role));
  return <form onSubmit={(event) => void handle(event)}><h3>Convert to draft job</h3>
    <label>Client name<input name="clientName" defaultValue={enquiry.company ?? enquiry.name} required maxLength={160} /></label>
    <label>Customer reference<input name="customerReference" maxLength={160} /></label>
    <label>Service<select name="serviceType" required><option value="">Choose service</option><option value="containerised">Containerised</option><option value="bulk">Bulk</option><option value="reefer">Reefer</option><option value="general_road">General road</option></select></label>
    <label>Direction<select name="direction" required><option value="">Choose direction</option><option value="import">Import</option><option value="export">Export</option><option value="domestic">Domestic</option><option value="cross_border">Cross border</option></select></label>
    <label>Cargo<input name="cargoSummary" defaultValue={String(enquiry.details.cargo ?? "")} required maxLength={500} /></label>
    <label>Primary owner<select name="primaryOwnerId" required><option value="">Choose owner</option>{owners.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label>
    <label>Backup owner<select name="backupOwnerId" required><option value="">Choose backup</option>{owners.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label>
    <label>Pickup name<input name="pickupName" required maxLength={160} /></label><label>Pickup address<input name="pickupAddress" defaultValue={String(enquiry.details.collection ?? "")} required maxLength={500} /></label>
    <label>Delivery name<input name="deliveryName" required maxLength={160} /></label><label>Delivery address<input name="deliveryAddress" defaultValue={String(enquiry.details.delivery ?? "")} required maxLength={500} /></label>
    <label>Conversion note<textarea name="note" required maxLength={4000} /></label><button type="submit">Create linked draft job</button>
  </form>;
}

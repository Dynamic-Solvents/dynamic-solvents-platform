"use client";

import Image from "../site-image";
import Link from "next/link";
import { ArrowClockwise, Plus, ShieldCheck, SignOut, UserCircle } from "@phosphor-icons/react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import styles from "./operations.module.css";
import { ExecutionPanel } from "./ExecutionPanel";
import { OperationsDocumentsPanel } from "./OperationsDocumentsPanel";
import { ClientOperationsPanel } from "./ClientOperationsPanel";

type Props = { displayName: string; email: string; role: string };
type Member = { id: string; display_name: string; role: string };
type Stop = { id: string; sequence_number: number; name: string; address_text: string };
type Movement = { id: string; sequence_number: number; status: string; version: number; operations_stops: Stop[] };
type Job = { id: string; job_number: string; client_name: string; service_type: string; direction: string; status: string; cargo_summary: string; handling_requirements: string[]; primary_owner_membership_id: string; backup_owner_membership_id: string; version: number; operations_movements: Movement[] };

const NEXT_ACTION: Record<string, { action: string; label: string }> = {
  draft: { action: "accept", label: "Accept job" }, accepted: { action: "plan", label: "Confirm plan" },
  completed: { action: "close", label: "Close with evidence" },
};

export function OperationsPortal({ displayName, email, role }: Props) {
  const isAdmin = ["administrator", "portal_admin", "director_manager"].includes(role);
  const [jobs, setJobs] = useState<Job[]>([]); const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true); const [message, setMessage] = useState(""); const [showCreate, setShowCreate] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); const response = await fetch("/api/operations/jobs", { cache: "no-store" });
    const result = await response.json().catch(() => ({})) as { jobs?: Job[]; members?: Member[]; error?: string };
    if (response.ok) { setJobs(result.jobs ?? []); setMembers(result.members ?? []); setMessage(""); } else setMessage(result.error ?? "Operations data is unavailable.");
    setLoading(false);
  }, []);
  useEffect(() => {
    let active = true;
    void fetch("/api/operations/jobs", { cache: "no-store" })
      .then(async (response) => ({ response, result: await response.json().catch(() => ({})) as { jobs?: Job[]; members?: Member[]; error?: string } }))
      .then(({ response, result }) => {
        if (!active) return;
        if (response.ok) { setJobs(result.jobs ?? []); setMembers(result.members ?? []); }
        else setMessage(result.error ?? "Operations data is unavailable.");
        setLoading(false);
      });
    return () => { active = false; };
  }, []);
  async function command(job: Job) {
    const next = NEXT_ACTION[job.status]; if (!next) return;
    const evidenceReference = next.action === "close" ? window.prompt("Enter the proof-of-delivery or completion evidence reference")?.trim() : undefined;
    if (next.action === "close" && !evidenceReference) return;
    setMessage("Saving…");
    const response = await fetch("/api/operations/jobs", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: job.id, expectedVersion: job.version, action: next.action, evidenceReference }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) { setMessage(result.error ?? "The command could not be saved."); return; }
    await load();
  }
  async function movementCommand(job: Job, movement: Movement, action: string) {
    setMessage("Saving movement…");
    const response = await fetch("/api/operations/movements", { method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ movementId: movement.id, expectedMovementVersion: movement.version, expectedJobVersion: job.version, action }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) { setMessage(result.error ?? "Movement could not be updated."); return; }
    await load();
  }
  return <main className={styles.appShell}>
    <aside className={styles.sidebar}><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" /><nav aria-label="Operations navigation"><span>Action board</span><Link href="/operations/sources">Source reports</Link><Link href="/operations/fleet">Fleet visibility</Link><Link href="/operations/notifications">Critical alerts</Link>{isAdmin && <Link href="/operations/careers">Careers administration</Link>}</nav><div className={styles.sidebarStatus}><span><i /> Secure session</span><small>Staff access verified</small></div><form action="/api/auth/logout" method="post"><button className={styles.exitButton} type="submit"><SignOut /> Logout</button></form></aside>
    <section className={styles.workspace}><header className={styles.topbar}><div><p>Private operations</p><strong>Action board</strong></div><div className={styles.topActions}><span className={styles.roleSelect}><UserCircle /> {displayName}</span></div></header>
      <div className={styles.content}><section className={styles.pageHeading}><div><p className={styles.kicker}>Operational control</p><h1>Jobs and movements</h1><p>Signed in as {email}. Changes are recorded against your staff identity.</p></div><button className={styles.newButton} type="button" onClick={() => setShowCreate((value) => !value)}><Plus /> New job</button></section>
        {showCreate && <CreateJobForm members={members} onCreated={async () => { setShowCreate(false); await load(); }} />}{message && <p className={styles.statusMessage} role="status">{message}</p>}
        <section className={styles.sectionBlock}><div className={styles.sectionTitle}><div><p className={styles.kicker}>Live records</p><h2>Operations queue</h2></div><button type="button" onClick={() => void load()}><ArrowClockwise /> Refresh</button></div>
          {loading ? <p>Loading jobs…</p> : jobs.length === 0 ? <div className={styles.reviewNotice}><ShieldCheck /><div><strong>No active jobs</strong><p>Create the first job from a confirmed client instruction.</p></div></div> : <div className={styles.jobGrid}>{jobs.map((job) => <JobCard key={job.id} job={job} members={members} onCommand={() => void command(job)} onMovementCommand={(movement, action) => void movementCommand(job, movement, action)} onChanged={load} />)}</div>}
        </section><OperationsDocumentsPanel jobs={jobs}/><ExecutionPanel jobs={jobs} members={members} onChanged={load}/><ClientOperationsPanel jobs={jobs} isDirector={isAdmin}/>{isAdmin && <InvitationPanel />}<p><Link href="/">Return to the public website</Link></p>
      </div></section>
  </main>;
}

function JobCard({ job, members, onCommand, onMovementCommand, onChanged }: { job: Job; members: Member[]; onCommand: () => void; onMovementCommand: (movement: Movement, action: string) => void; onChanged: () => Promise<void> }) {
  const owner = (id: string) => members.find((member) => member.id === id)?.display_name ?? "Unknown";
  const next = NEXT_ACTION[job.status];
  return <article className={styles.jobCard}><header><div><small>{job.job_number}</small><h3>{job.client_name}</h3></div><span className={styles.jobStatus}>{job.status.replaceAll("_", " ")}</span></header><p>{job.cargo_summary}</p><dl><div><dt>Service</dt><dd>{job.service_type} · {job.direction}</dd></div><div><dt>Owners</dt><dd>{owner(job.primary_owner_membership_id)} / {owner(job.backup_owner_membership_id)}</dd></div></dl>
    {[...job.operations_movements].sort((a,b)=>a.sequence_number-b.sequence_number).map((movement) => <section key={movement.id}><h4>Movement {movement.sequence_number} · {movement.status}</h4><ol className={styles.stopList}>{[...movement.operations_stops].sort((a,b)=>a.sequence_number-b.sequence_number).map((stop) => <li key={stop.id}><strong>{stop.name}</strong><span>{stop.address_text}</span></li>)}</ol>
      {!["draft","closed","cancelled"].includes(job.status) && <p>{movement.status === "planned" ? <button type="button" onClick={() => onMovementCommand(movement,"mark_ready")}>Confirm readiness</button> : movement.status === "ready" ? <button type="button" onClick={() => onMovementCommand(movement,"dispatch")}>Dispatch movement</button> : movement.status === "dispatched" ? <button type="button" onClick={() => onMovementCommand(movement,"complete")}>Complete with reviewed proof</button> : null}</p>}
      {movement.status === "planned" && <ReadinessForm movementId={movement.id} onChanged={onChanged}/>}</section>)}
    {job.handling_requirements.length > 0 && <div className={styles.tagList}>{job.handling_requirements.map((item) => <span key={item}>{item.replaceAll("_", " ")}</span>)}</div>}
    {["draft","accepted","planned"].includes(job.status) && <AddMovementForm job={job} onChanged={onChanged}/>}
    <ChargeForm jobId={job.id}/>
    <footer>{next && <button type="button" onClick={onCommand}>{next.label}</button>}<small>Version {job.version}</small></footer></article>;
}

function ChargeForm({ jobId }: { jobId: string }) {
  const [message, setMessage] = useState("");
  const [charges, setCharges] = useState<{ id: string; amount_minor: number; currency: string; description: string; supersedes_id: string | null }[]>([]);
  const loadCharges = useCallback(async () => {
    const response = await fetch(`/api/operations/charges?jobId=${jobId}`, { cache: "no-store" });
    if (response.ok) { const data = await response.json() as { charges: typeof charges }; setCharges(data.charges); }
  }, [jobId]);
  useEffect(() => { let active = true;
    void fetch(`/api/operations/charges?jobId=${jobId}`, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) return; const data = await response.json() as { charges: typeof charges };
      if (active) setCharges(data.charges);
    });
    return () => { active = false; };
  }, [jobId]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/operations/charges", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId, amountMinor: Number(form.get("amountMinor")), currency: form.get("currency"),
        sourceDocumentId: form.get("sourceDocumentId"), description: form.get("description") }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Sourced internal charge recorded." : result.error ?? "Charge could not be recorded.");
    if (response.ok) await loadCharges();
  }
  return <details><summary>Record internal charge</summary><form onSubmit={submit} className={styles.jobForm}>
    <label>Amount in minor units (for example, cents) <input name="amountMinor" type="number" min={0} step={1} required/></label>
    <label>Currency (ISO 4217) <input name="currency" defaultValue="ZAR" pattern="[A-Za-z]{3}" maxLength={3} required/></label>
    <label>Verified source document ID <input name="sourceDocumentId" required/></label>
    <label>Description <input name="description" required minLength={3} maxLength={240}/></label>
    <button type="submit">Record charge</button>{message && <p role="status">{message}</p>}</form>
    <ul>{charges.map((charge) => <li key={charge.id}>{charge.description} · {charge.amount_minor} minor units {charge.currency}{charge.supersedes_id && " · amendment"}</li>)}</ul></details>;
}

function AddMovementForm({ job, onChanged }: { job: Job; onChanged: () => Promise<void> }) {
  const [count, setCount] = useState(2); const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const stops = Array.from({ length: count }, (_, index) => ({ type: form.get(`type${index}`), name: form.get(`name${index}`), address: form.get(`address${index}`) }));
    const response = await fetch("/api/operations/movements", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: job.id, expectedVersion: job.version, stops, handlingRequirements: form.getAll("handlingRequirements"), containerReference: form.get("containerReference") }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (response.ok) { setMessage(""); await onChanged(); } else setMessage(result.error ?? "Movement could not be added.");
  }
  return <details><summary>Add movement</summary><form onSubmit={submit} className={styles.jobForm}>
    {Array.from({ length: count }, (_, index) => <fieldset key={index}><legend>Stop {index + 1}</legend>
      <label>Type <select name={`type${index}`} defaultValue={index === 0 ? "pickup" : "delivery"}><option value="pickup">Pickup</option><option value="delivery">Delivery</option><option value="terminal">Terminal</option><option value="depot">Depot</option><option value="customer">Customer</option><option value="border">Border</option><option value="other">Other</option></select></label>
      <label>Name <input name={`name${index}`} required maxLength={160}/></label><label>Address <input name={`address${index}`} required maxLength={500}/></label></fieldset>)}
    <button type="button" onClick={() => setCount((value) => Math.min(value + 1, 12))} disabled={count >= 12}>Add stop</button><button type="button" onClick={() => setCount((value) => Math.max(value - 1, 2))} disabled={count <= 2}>Remove last stop</button>
    <label>Container reference (optional) <input name="containerReference" maxLength={32}/></label>
    <fieldset><legend>Movement handling</legend>{["reefer","bonded","dangerous_goods"].map((item) => <label key={item}><input type="checkbox" name="handlingRequirements" value={item}/> {item.replaceAll("_"," ")}</label>)}</fieldset>
    <button type="submit">Save movement</button>{message && <p role="alert">{message}</p>}</form></details>;
}

function ReadinessForm({ movementId, onChanged }: { movementId: string; onChanged: () => Promise<void> }) {
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/operations/movements", { method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "readiness", movementId, code: form.get("code"), documentId: form.get("documentId"), note: form.get("note") }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setMessage(response.ok ? "Readiness fact recorded." : result.error ?? "Readiness fact could not be saved.");
    if (response.ok) await onChanged();
  }
  return <details><summary>Record reviewed readiness fact</summary><form onSubmit={submit} className={styles.jobForm}>
    <label>Fact <select name="code">{["cargo_checked","carrier_release","customs_cleared","terminal_available","empty_container_collected","vgm_cutoff","terminal_acceptance","reefer_setpoint","dangerous_goods_docs","bonded_docs"].map((code) => <option key={code} value={code}>{code.replaceAll("_"," ")}</option>)}</select></label>
    <label>Verified document ID (required except cargo check) <input name="documentId"/></label><label>Review note <input name="note" required minLength={3} maxLength={500}/></label>
    <button type="submit">Record fact</button>{message && <p role="status">{message}</p>}</form></details>;
}

function CreateJobForm({ members, onCreated }: { members: Member[]; onCreated: () => Promise<void> }) {
  const [pending, setPending] = useState(false); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(""); const form = new FormData(event.currentTarget);
    const response = await fetch("/api/operations/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientName: form.get("clientName"), customerReference: form.get("customerReference"), serviceType: form.get("serviceType"), direction: form.get("direction"), cargoSummary: form.get("cargoSummary"), containerReference: form.get("containerReference"), handlingRequirements: form.getAll("handlingRequirements"), primaryOwnerId: form.get("primaryOwnerId"), backupOwnerId: form.get("backupOwnerId"), stops: [{ type: "pickup", name: form.get("pickupName"), address: form.get("pickupAddress") }, { type: "delivery", name: form.get("deliveryName"), address: form.get("deliveryAddress") }] }) });
    const result = await response.json().catch(() => ({})) as { error?: string }; setPending(false); if (!response.ok) { setError(result.error ?? "The job could not be created."); return; } await onCreated();
  }
  return <section className={styles.sectionBlock}><div className={styles.sectionTitle}><div><p className={styles.kicker}>Confirmed instruction</p><h2>Create job</h2></div></div><form className={styles.jobForm} onSubmit={submit}>
    <label>Client name<input name="clientName" required maxLength={160} /></label><label>Customer reference<input name="customerReference" maxLength={160} /></label><label>Service<select name="serviceType"><option value="containerised">Containerised</option><option value="bulk">Bulk</option><option value="reefer">Reefer</option><option value="general_road">General road</option></select></label><label>Direction<select name="direction"><option value="import">Import</option><option value="export">Export</option><option value="domestic">Domestic</option><option value="cross_border">Cross-border</option></select></label><label className={styles.wideField}>Cargo summary<textarea name="cargoSummary" required maxLength={500} /></label><label>Container reference (optional)<input name="containerReference" maxLength={32} /></label>
    <label>Primary owner<select name="primaryOwnerId" required defaultValue=""><option value="" disabled>Select owner</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label><label>Backup owner<select name="backupOwnerId" required defaultValue=""><option value="" disabled>Select backup</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label><label>Pickup name<input name="pickupName" required maxLength={160} /></label><label>Pickup address<input name="pickupAddress" required maxLength={500} /></label><label>Delivery name<input name="deliveryName" required maxLength={160} /></label><label>Delivery address<input name="deliveryAddress" required maxLength={500} /></label>
    <fieldset className={styles.wideField}><legend>Handling requirements</legend>{["reefer","bonded","non_bonded","dangerous_goods"].map((value) => <label key={value}><input type="checkbox" name="handlingRequirements" value={value} /> {value.replaceAll("_", " ")}</label>)}</fieldset><button className={styles.newButton} type="submit" disabled={pending}>{pending ? "Creating…" : "Create job"}</button>{error && <p role="alert">{error}</p>}
  </form></section>;
}

function InvitationPanel() {
  const [state, setState] = useState<{ pending?: boolean; message?: string; error?: boolean }>({});
  async function invite(formData: FormData) { setState({ pending: true }); const response = await fetch("/api/staff/invitations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: formData.get("email"), role: formData.get("role") }) }); const result = await response.json().catch(() => ({})) as { error?: string }; setState(response.ok ? { message: "Invitation sent." } : { error: true, message: result.error ?? "We could not create that invitation." }); }
  return <section className={styles.sectionBlock}><div className={styles.sectionTitle}><div><p className={styles.kicker}>Portal administration</p><h2>Invite staff</h2></div></div><form action={invite} className={styles.driverActions}><label>Email <input name="email" type="email" required maxLength={254} /></label><label>Role <select name="role" defaultValue="staff"><option value="staff">Staff</option><option value="portal_admin">Portal administrator</option></select></label><button type="submit" disabled={state.pending}>{state.pending ? "Sending…" : "Send invitation"}</button></form>{state.message && <p role={state.error ? "alert" : "status"}>{state.message}</p>}</section>;
}

"use client";
import { EnquiryHistory } from "./EnquiryHistory";
import type { HistoryCursor } from "../../../lib/operations/staff-history";
import { SubmissionRecovery } from "../SubmissionRecovery";
import { useSubmission } from "../../../lib/operations/use-submission";
import { BookingReviewQueue } from "./BookingReviewQueue";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import styles from "./enquiries.module.css";

type Enquiry = { id: string; kind: string; name: string; email: string; company: string | null; phone: string | null;
  subject: string; message: string; details: Record<string, unknown>; status: string; outcome: string | null;
  assigned_membership_id: string | null; followup_at: string | null; version: number; linked_job_id: string | null; created_at: string };
type Member = { id: string; display_name: string; role: string };
type Queue = { enquiries: Enquiry[]; members: Member[]; history: never[]; nextCursor?:HistoryCursor|null;membersCursor?:HistoryCursor|null; canTriage: boolean };

export function EnquiryQueue({ canTriageEnquiries,canReviewBookings=true }: { canTriageEnquiries: boolean;canReviewBookings?:boolean }) {
  const submission=useSubmission({scope:"public-enquiry-command",endpoint:"/api/operations/enquiries",method:"PATCH"});
  const [data, setData] = useState<Queue>({ enquiries: [], members: [], history: [], canTriage: false });
  const loadGeneration=useRef(0);
  const [staffSearch,setStaffSearch]=useState("");
  const [staffLoading,setStaffLoading]=useState(false);
  const [query,setQuery]=useState("");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const settingsManager = canTriageEnquiries;
  const manager = settingsManager || data.canTriage;
  const load = useCallback(async (before?:HistoryCursor) => {
    const generation=++loadGeneration.current;
    setLoading(true);
    setLoadError("");
    try {
      const params=new URLSearchParams({q:query});if(before)params.set("cursor",JSON.stringify(before));
      const response = await fetch(`/api/operations/enquiries?${params}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({})) as Queue & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load enquiries.");
      if(generation!==loadGeneration.current)return;
      setData(old=>({...result,enquiries:before?[...old.enquiries,...result.enquiries]:result.enquiries,members:Array.from(new Map([...old.members,...result.members].map(member=>[member.id,member])).values())}));
      setMessage("");
    } catch (error) {
      if(generation===loadGeneration.current)setLoadError(error instanceof Error ? error.message : "Could not load enquiries. Check your connection and retry.");
    } finally {
      if(generation===loadGeneration.current)setLoading(false);
    }
  }, [query]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);
  const current = data.enquiries.find((item) => item.id === selected) ?? data.enquiries[0];
  const memberName = (id: string | null) => data.members.find((m) => m.id === id)?.display_name ?? "Unassigned";
  async function loadMembers(before?:HistoryCursor,search=staffSearch){
    setStaffLoading(true);
    try{const params=new URLSearchParams({kind:"staff_members",q:search});if(before)params.set("cursor",JSON.stringify(before));else setStaffSearch(search);const response=await fetch(`/api/operations/history?${params}`,{cache:"no-store"}),page=await response.json() as {items:Member[];nextCursor:HistoryCursor|null;error?:string};if(!response.ok)throw new Error(page.error??"Staff options unavailable.");setData(old=>({...old,members:Array.from(new Map([...old.members,...page.items].map(member=>[member.id,member])).values()),membersCursor:page.nextCursor}));}catch(error){setMessage(error instanceof Error?error.message:"Staff options unavailable.");}finally{setStaffLoading(false);}
  }
  async function submit(command: Record<string, unknown>): Promise<boolean> {
    if (!current || pending) return false;
    setPending(true);
    setMessage("Saving…");
    try {
      const intent=submission.prepare({enquiryId:current.id,expectedVersion:current.version,...command});
      const response = await fetch("/api/operations/enquiries", { method: "PATCH", headers: { "content-type": "application/json","Idempotency-Key":intent.key },body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (response.status === 409) {
        submission.reset();await load();
        setMessage("This enquiry changed while you were reviewing it. The record has been refreshed; review it again before saving.");
        return false;
      }
      if (!response.ok) throw new Error(result.error ?? "Could not save this enquiry. Your entries are still here; retry when ready.");
      submission.reset();await load();
      setMessage("Changes saved.");
      return true;
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. Your entries are still here; retry when ready."
        : error instanceof Error ? error.message : "Could not save this enquiry. Your entries are still here; retry when ready.");
      return false;
    } finally {
      setPending(false);
    }
  }
  return <main className={styles.shell}><SubmissionRecovery submission={submission} onRecovered={()=>void load()}/>
    <header className={styles.header}><p className={styles.kicker}>Operations</p><h1>Bookings &amp; enquiries</h1><p>{manager ? "Triage, assign and follow up on public requests." : "Your assigned enquiries and follow-ups."}</p>
      <Link className={styles.configLink} href="/operations/tools#client-accounts">Review client booking requests</Link>
      {settingsManager && <Link className={styles.configLink} href="/operations/enquiries/triage">Configure owners and reminders <span aria-hidden="true">→</span></Link>}</header>
    {canReviewBookings&&<BookingReviewQueue/>}

    {message && <p className={styles.feedback} role="status" aria-live="polite">{message}</p>}
    <div className={styles.layout}>
      <aside className={styles.list} aria-label="Enquiry queue" aria-busy={loading}>
        <div className={styles.listHeader}><h2>Queue</h2><button type="button" onClick={() => void load()} disabled={loading || pending}>{loading ? "Loading…" : "Refresh"}</button></div>
        <form onSubmit={event=>{event.preventDefault();setQuery(String(new FormData(event.currentTarget).get("search")??"").trim());}}><label>Search enquiries<input name="search" type="search" maxLength={120}/></label><button disabled={pending}>Search</button></form>
        {loading ? <p className={styles.state} role="status">Loading enquiries…</p> : loadError ? <div className={styles.errorState} role="alert"><p>{loadError}</p><button type="button" onClick={() => void load()}>Retry loading enquiries</button></div> : data.enquiries.length === 0 ? <p className={styles.state}>No enquiries in your queue.</p> :
          data.enquiries.map((item) => <button type="button" key={item.id} className={item.id === current?.id ? styles.selected : ""} onClick={() => setSelected(item.id)}>
            <strong>{item.subject}</strong><span>{item.name}</span><small><span className={styles.status} data-status={item.status}>{item.status.replaceAll("_", " ")}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("en-ZA")}</time></small>
          </button>)}
        {data.nextCursor&&!loadError&&<button disabled={loading||pending} onClick={()=>void load(data.nextCursor??undefined)}>Load older enquiries</button>}
      </aside>
      {current && !loading && !loadError && <article className={styles.detail} key={current.id} aria-busy={pending}>
        <div className={styles.detailHeader}><div><p className={styles.kicker}>{current.kind.replaceAll("_", " ")}</p><h2>{current.subject}</h2></div><span className={styles.status} data-status={current.status}>{current.status.replaceAll("_", " ")}</span></div>
        <p className={styles.contact}><strong>{current.name}</strong><a href={`mailto:${current.email}`}>{current.email}</a>{current.phone && <a href={`tel:${current.phone}`}>{current.phone}</a>}</p>
        {current.company && <p>Company: {current.company}</p>}
        <p className={styles.message}>{current.message}</p>
        {Object.keys(current.details ?? {}).length > 0 && <dl>{Object.entries(current.details).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>}
        <div className={styles.facts}><p><span>Assignee</span><strong>{memberName(current.assigned_membership_id)}</strong></p><p><span>Next follow-up</span><strong>{current.followup_at ? new Date(current.followup_at).toLocaleString("en-ZA") : "Not set"}</strong></p>{current.outcome && <p><span>Outcome</span><strong>{current.outcome.replaceAll("_", " ")}</strong></p>}{current.linked_job_id && <p><span>Linked record</span><Link href={`/operations/jobs/${current.linked_job_id}`}>Open linked job</Link></p>}</div>
        {manager&&<section aria-label="Staff options"><form onSubmit={event=>{event.preventDefault();void loadMembers(undefined,String(new FormData(event.currentTarget).get("staffSearch")??"").trim());}}><label>Find staff for assignment<input type="search" name="staffSearch" maxLength={120}/></label><button disabled={staffLoading}>Find staff</button></form>{data.membersCursor&&<button disabled={staffLoading} onClick={()=>void loadMembers(data.membersCursor??undefined)}>Load more staff options</button>}</section>}
        {current.status !== "closed" && <section className={styles.actions} aria-label="Enquiry actions">
          {manager && <CommandForm title="Assign or reassign" action="assign" members={data.members} onSubmit={submit} pending={pending} />}
          {current.assigned_membership_id && <>
            <CommandForm title="Record note" action="note" onSubmit={submit} pending={pending} />
            <CommandForm title="Mark in progress" action="progress" onSubmit={submit} pending={pending} />
            <CommandForm title="Await customer" action="await_customer" onSubmit={submit} pending={pending} />
          </>}
          {manager && <>
            <CommandForm title="Close enquiry" action="close" onSubmit={submit} pending={pending} />
            {current.assigned_membership_id && <ConvertForm enquiry={current} members={data.members} onSubmit={submit} pending={pending} />}
          </>}
        </section>}
        {current.status === "closed" && current.outcome !== "converted" && manager &&
          <section className={styles.actions} aria-label="Reopen enquiry"><CommandForm title="Reopen enquiry" action="reopen" members={data.members} onSubmit={submit} pending={pending} /></section>}
        <EnquiryHistory key={`${current.id}:${current.version}`} enquiryId={current.id} memberName={memberName}/>
      </article>}
    </div>
  </main>;
}

function CommandForm({ title, action, members, onSubmit, pending }: { title: string; action: string; members?: Member[]; onSubmit: (value: Record<string, unknown>) => Promise<boolean>; pending: boolean }) {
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
    <button type="submit" disabled={pending}>{pending ? "Saving…" : title}</button>
  </form>;
}

function ConvertForm({ enquiry, members, onSubmit, pending }: { enquiry: Enquiry; members: Member[]; onSubmit: (value: Record<string, unknown>) => Promise<boolean>; pending: boolean }) {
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
    <label>Conversion note<textarea name="note" required maxLength={4000} /></label><button type="submit" disabled={pending}>{pending ? "Saving…" : "Create linked draft job"}</button>
  </form>;
}

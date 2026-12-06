"use client";
import { SubmissionRecovery } from "./SubmissionRecovery";
import { ActionBoard } from "./ActionBoard";
import { CargoFields,cargoFieldsValue } from "./CargoFields";

import Link from "next/link";
import { Plus, X } from "@phosphor-icons/react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./operations.module.css";
import queueStyles from "./operations-queue.module.css";
import { WorkspaceShell } from "../workspace/WorkspaceShell";
import { useSubmission } from "../../lib/operations/use-submission";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import { profileRoleLabel } from "../../lib/profile/validation";

type Member = { id: string; display_name: string; role: string };
type MembersState = { members: Member[]; error: string } | null;

/** Work queue: what needs doing now. The full shipment list lives at /operations/shipments. */
export function OperationsPortal({ identity }: { identity: WorkspaceIdentity }) {
  return <WorkspaceShell identity={identity}><WorkQueue identity={identity} /></WorkspaceShell>;
}

export function WorkQueue({ identity }: { identity: Pick<WorkspaceIdentity, "role" | "capabilities"> }) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [membersState, setMembersState] = useState<MembersState>(null);
  const [membersAttempt, setMembersAttempt] = useState(0);

  // Owners are only needed to create a job, so load them the first time the form opens.
  useEffect(() => {
    if (!showCreate || membersState?.error === "" ) return;
    const controller = new AbortController();
    void fetch("/api/operations/jobs?pageSize=25", { cache: "no-store", signal: controller.signal })
      .then(async response => ({ response, body: await response.json().catch(() => ({})) as { members?: Member[]; error?: string } }))
      .then(({ response, body }) => { if (!controller.signal.aborted) setMembersState(response.ok ? { members: body.members ?? [], error: "" } : { members: [], error: body.error ?? "Owners could not be loaded." }); })
      .catch(() => { if (!controller.signal.aborted) setMembersState({ members: [], error: "Owners could not be loaded. Check your connection and retry." }); });
    return () => controller.abort();
    // membersState is read only to skip a reload once owners are known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCreate, membersAttempt]);

  return <main className={queueStyles.content}>
    <header className={queueStyles.heading}>
      <div><p className={queueStyles.kicker}>{profileRoleLabel(identity.role)}</p><h1>Work queue</h1><p className={queueStyles.subtitle}>The next actions for your operations team.</p></div>
      <button type="button" className={queueStyles.primaryButton} onClick={() => setShowCreate(value => !value)} aria-expanded={showCreate}>
        {showCreate ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />} {showCreate ? "Close form" : "New shipment"}
      </button>
    </header>

    <div hidden={!showCreate}>
      {membersState?.error && <div className={queueStyles.errorState} role="alert"><p>{membersState.error}</p><button type="button" onClick={() => { setMembersState(null); setMembersAttempt(value => value + 1); }}>Retry loading owners</button></div>}
      <CreateJobForm members={membersState?.members ?? []} onCreated={id => { setShowCreate(false); router.push(`/operations/jobs/${id}?returnTo=${encodeURIComponent("/operations")}`); }} />
    </div>

    <ActionBoard />

    <nav className={queueStyles.supportLinks} aria-label="Operational tools">
      <h3>Operational tools</h3>
      <Link href="/operations/shipments">All shipments</Link><Link href="/operations/intake">Instruction intake</Link><Link href="/operations/enquiries">Bookings &amp; enquiries</Link><Link href="/operations/sources">Sources &amp; evidence</Link><Link href="/operations/fleet">Fleet availability</Link><Link href="/operations/notifications">Critical alerts &amp; duty cover</Link>{identity.capabilities.canManageCareers && <Link href="/operations/careers">Careers administration</Link>}<Link href="/operations/tools">Execution &amp; client updates</Link><Link href="/operations/outsourcing">Outsourcing proposals</Link>
    </nav>
  </main>;
}

function CreateJobForm({ members, onCreated }: { members: Member[]; onCreated: (id: string) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const submission = useSubmission({scope:"create-job",endpoint:"/api/operations/jobs",method:"POST"});
  const original=useRef<Record<string,unknown>|null>(null),lock=useRef(false);
  const [uncertain,setUncertain]=useState(false);
  async function perform(payload:Record<string,unknown>){
    if(lock.current)return;lock.current=true;setPending(true);setError("");
    try{
      const attempt=submission.prepare(payload);original.current??=payload;
      const response=await fetch("/api/operations/jobs",{method:"POST",headers:{"content-type":"application/json","Idempotency-Key":attempt.key},body:attempt.body});
      const result=await response.json().catch(()=>({})) as {job?:{id?:string};error?:string;code?:string;replayed?:boolean};
      if(!response.ok){if(response.status<500&&result.code!=="IDEMPOTENCY_CONFLICT"){submission.reset();original.current=null;setUncertain(false);}throw new Error(result.error??"The job could not be confirmed. Retry the original submission.");}
      if(!result.job?.id||typeof result.replayed!=="boolean")throw new Error("The result is not confirmed. Retry the original submission.");
      submission.reset();original.current=null;setUncertain(false);onCreated(result.job.id);
    }catch(error){setUncertain(submission.hasAttempt());setError(error instanceof TypeError?"The connection failed. Your entries are still here; retry the original submission.":error instanceof Error?error.message:"The connection could not confirm the result. Retry the original submission.");}
    finally{lock.current=false;setPending(false);}
  }
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=new FormData(event.currentTarget);await perform({
        clientName: form.get("clientName"), customerReference: form.get("customerReference"), serviceType: form.get("serviceType"), direction: form.get("tradeProcess")==="none"?form.get("geography"):form.get("tradeProcess"), geography:form.get("geography"),tradeProcess:form.get("tradeProcess"),cargoItems:cargoFieldsValue(form),
        cargoSummary: form.get("cargoSummary"), containerReference: form.get("containerReference"), handlingRequirements: form.getAll("handlingRequirements"),
        primaryOwnerId: form.get("primaryOwnerId"), backupOwnerId: form.get("backupOwnerId"),
        stops: [{ type: "pickup", name: form.get("pickupName"), address: form.get("pickupAddress") }, { type: "delivery", name: form.get("deliveryName"), address: form.get("deliveryAddress") }],
      });}

  return <section className={styles.sectionBlock} aria-labelledby="create-job-title"><SubmissionRecovery submission={submission} onRecovered={()=>window.location.reload()}/><div className={styles.sectionTitle}><div><p className={styles.kicker}>Confirmed instruction</p><h2 id="create-job-title">Create job</h2></div></div>
    <form className={styles.jobForm} onSubmit={submit}><fieldset aria-label="Job details" disabled={pending||uncertain} style={{display:"contents"}}>
      <label>Client name<input name="clientName" required maxLength={160} /></label><label>Customer reference<input name="customerReference" maxLength={160} /></label>
      <label>Service<select name="serviceType"><option value="containerised">Containerised</option><option value="bulk">Bulk</option><option value="reefer">Reefer</option><option value="general_road">General road</option></select></label>
      <label>Geography<select name="geography"><option value="domestic">Domestic</option><option value="cross_border">Cross-border</option></select></label><label>Trade process<select name="tradeProcess"><option value="none">No import/export process</option><option value="import">Import</option><option value="export">Export</option></select></label><CargoFields/>
      <label className={styles.wideField}>Cargo summary<textarea name="cargoSummary" required maxLength={500} /></label><label>Container reference (optional)<input name="containerReference" maxLength={32} /></label>
      <label>Primary owner<select name="primaryOwnerId" required defaultValue=""><option value="" disabled>Select owner</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label>
      <label>Backup owner<select name="backupOwnerId" required defaultValue=""><option value="" disabled>Select backup</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label>
      <label>Pickup name<input name="pickupName" required maxLength={160} /></label><label>Pickup address<input name="pickupAddress" required maxLength={500} /></label>
      <label>Delivery name<input name="deliveryName" required maxLength={160} /></label><label>Delivery address<input name="deliveryAddress" required maxLength={500} /></label>
      <fieldset className={styles.wideField}><legend>Handling requirements</legend>{["reefer", "bonded", "non_bonded", "dangerous_goods"].map((value) => <label key={value}><input type="checkbox" name="handlingRequirements" value={value} /> {value.replaceAll("_", " ")}</label>)}</fieldset>
      <button className={styles.newButton} type="submit" disabled={pending}>{pending ? "Creating…" : "Create job"}</button></fieldset>{error && <div role="alert"><p>{error}</p>{uncertain&&<button type="button" disabled={pending} onClick={()=>{if(original.current)void perform(original.current);}}>Retry original submission</button>}</div>}
    </form>
  </section>;
}

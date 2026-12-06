"use client";
import type { CargoItem } from "../../lib/operations/cargo";
import { VerifiedDocumentPicker } from "./VerifiedDocumentPicker";
import { SubmissionRecovery } from "./SubmissionRecovery";
import { IncidentPanel } from "./IncidentPanel";
import { PlanningPanel } from "./planning/PlanningPanel";
import { ClientProgressPublication } from "./ClientProgressPublication";
import { ClassificationForm } from "./ClassificationForm";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { requiredReadinessCodes } from "../../lib/operations/readiness";
import { safeQueueReturnPath } from "../../lib/operations/workspace-navigation";
import { amountToMinor, formatMinorAmount } from "../../lib/operations/money";
import { useSubmission } from "../../lib/operations/use-submission";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowClockwise } from "@phosphor-icons/react";
import styles from "./job-detail.module.css";
import formStyles from "./operations.module.css";
import { OperationsDocumentsPanel } from "./OperationsDocumentsPanel";
import { ExecutionPanel } from "./ExecutionPanel";
import { ClientHandoverPanel } from "./ClientHandoverPanel";

type Member = { id: string; display_name: string; role: string };
type Stop = { id: string; sequence_number: number; stop_type: string; name: string; address_text: string; progress_status: string; progress_report_id: string | null; exception_reason: string | null };
type Movement = { id: string; sequence_number: number; status: string; version: number; service_type?: string; direction?: string; geography?:string|null; trade_process?:string|null; handling_requirements?: string[]; container_reference?: string | null; operations_stops: Stop[] };
type Job = { id: string; job_number: string; client_name: string; customer_reference: string | null; service_type: string; direction: string; status: string; cargo_summary: string; geography:string|null; trade_process:string|null; cargo_items:CargoItem[]; container_reference: string | null; handling_requirements: string[]; primary_owner_membership_id: string; backup_owner_membership_id: string; version: number; operations_movements: Movement[] };
type ReadinessFact = { id: string; movement_id: string; code: string; source_document_id: string | null; source_fact_id: string | null; review_note: string; evidence_current: boolean; verified_at: string };
type Document = { id: string; original_filename: string; status: string; scan_status: string };
type DetailPayload = { job?: Job; members?: Member[]; readinessFacts?: ReadinessFact[]; documents?: Document[]; error?: string };
type Review = { kind: "job" | "movement"; id: string; action: string; label: string };

const JOB_ACTIONS: Record<string, { action: string; label: string }> = {
  draft: { action: "accept", label: "job acceptance" },
  accepted: { action: "plan", label: "planning" },
  completed: { action: "close", label: "job closure" },
};
const STATUS_LABELS: Record<string, string> = {
  draft: "Draft", accepted: "Accepted", planned: "Planned", ready: "Ready", dispatched: "Dispatched",
  partially_completed: "Partially completed", completed: "Completed", closed: "Closed", cancelled: "Cancelled",
};
const FACT_LABELS: Record<string, string> = {
  cargo_checked: "Cargo checked", carrier_release: "Carrier release", customs_cleared: "Customs cleared",
  terminal_available: "Terminal availability", empty_container_collected: "Empty container collected", vgm_cutoff: "VGM cutoff",
  terminal_acceptance: "Terminal acceptance", reefer_setpoint: "Reefer setpoint", dangerous_goods_docs: "Dangerous-goods documents", bonded_docs: "Bonded documents",
};

export function JobDetail({ jobId,canPrepare=true }: { jobId: string;canPrepare?:boolean }) {
  const submission = useSubmission({scope:`job-command:${jobId}`,endpoint:"/api/operations/commands",method:"POST"});
  const router = useRouter();
  const params = useSearchParams();
  const backPath = safeQueueReturnPath(params.get("returnTo"));
  const [documents, setDocuments] = useState<Document[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [loadedJobId, setLoadedJobId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [facts, setFacts] = useState<ReadinessFact[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [evidenceReference, setEvidenceReference] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selectedMovementId = params.get("movement");
  const executionJobs = useMemo(() => {
    if (!job) return [];
    const movement = job.operations_movements.find(item => item.id === selectedMovementId) ?? [...job.operations_movements].sort((a, b) => a.sequence_number - b.sequence_number)[0];
    return [{ ...job, operations_movements: movement ? [movement] : [] }];
  }, [job, selectedMovementId]);

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true); setLoadError(""); setNotFound(false);
    try {
      const response = await fetch(`/api/operations/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({})) as DetailPayload;
      if (response.status === 404) { setNotFound(true); setJob(null); setLoadedJobId(jobId); return; }
      if (!response.ok || !data.job) throw new Error(data.error ?? "Job details are unavailable. Retry shortly.");
      setJob(data.job); setMembers(data.members ?? []); setFacts(data.readinessFacts ?? []); setDocuments(data.documents ?? []); setLoadedJobId(jobId);
    } catch (error) {
      if (!background) { setJob(null); setLoadedJobId(jobId); } setLoadError(error instanceof Error ? error.message : "Job details are unavailable. Retry shortly.");
    } finally { setLoading(false); }
  }, [jobId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/operations/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
        const data = await response.json().catch(() => ({})) as DetailPayload;
        if (!active) return;
        if (response.status === 404) { setNotFound(true); setJob(null); setLoadedJobId(jobId); }
        else if (!response.ok || !data.job) { setLoadError(data.error ?? "Job details are unavailable. Retry shortly."); setJob(null); setLoadedJobId(jobId); }
        else { setJob(data.job); setMembers(data.members ?? []); setFacts(data.readinessFacts ?? []); setDocuments(data.documents ?? []); setLoadedJobId(jobId); }
      } catch (error) {
        if (active) { setJob(null); setLoadedJobId(jobId); setLoadError(error instanceof Error ? error.message : "Job details are unavailable. Retry shortly."); }
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [jobId]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (review && dialog && !dialog.open) dialog.showModal();
    if (!review && dialog?.open) dialog.close();
  }, [review]);

  async function runReviewedCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!job || !review || pending) return;
    const selected = review;
    const evidence = evidenceReference.trim();
    if (selected.kind === "job" && selected.action === "close" && !evidence) return;
    setPending(true); setMessage("");
    try {
      const endpoint = "/api/operations/commands";
      const body = selected.kind === "job"
        ? { jobId: job.id, expectedVersion: job.version, action: selected.action, ...(selected.action === "close" ? { evidenceReference: evidence } : {}) }
        : { movementId: selected.id, expectedMovementVersion: job.operations_movements.find((movement) => movement.id === selected.id)?.version,
            expectedJobVersion: job.version, action: selected.action };
      const intent=submission.prepare({kind:selected.kind,input:body});
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key":intent.key }, body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (response.status === 409) {
        submission.reset(); setReview(null); setEvidenceReference("");
        await load();
        setMessage("The record changed or a prerequisite needs attention. Review the refreshed job before trying again.");
        return;
      }
      if (!response.ok) throw new Error(result.error ?? "The action could not be saved. Your evidence is still here; retry when ready.");
      submission.reset(); setReview(null); setEvidenceReference("");
      await load();
      setMessage(`${selected.label} recorded.`);
    } catch (error) {
      setMessage(error instanceof TypeError ? "The connection failed. Your review and evidence are still here; retry when ready."
        : error instanceof Error ? error.message : "The connection failed. Your review and evidence are still here; retry when ready.");
    } finally { setPending(false); }
  }

  const detailLoading = loading || loadedJobId !== jobId;
  if (detailLoading) return <main className={styles.content}><p role="status" aria-live="polite">Loading job…</p></main>;
  if (notFound) return <main className={styles.content}><Link href={backPath} className={styles.back}><ArrowLeft aria-hidden="true" /> Back to jobs</Link><section className={styles.notice}><h1>Job not found</h1><p>This job is unavailable in your organisation, or it no longer exists.</p></section></main>;
  if (!job) return <main className={styles.content}><Link href={backPath} className={styles.back}><ArrowLeft aria-hidden="true" /> Back to jobs</Link><section className={styles.notice} role="alert"><h1>Job details unavailable</h1><p>{loadError}</p><button type="button" onClick={() => void load()}><ArrowClockwise aria-hidden="true" /> Retry</button></section></main>;

  const primaryOwner = members.find((member) => member.id === job.primary_owner_membership_id)?.display_name ?? "Inactive or unavailable";
  const backupOwner = members.find((member) => member.id === job.backup_owner_membership_id)?.display_name ?? "Inactive or unavailable";
  const action = JOB_ACTIONS[job.status];
  const selectedMovement = job.operations_movements.find(movement => movement.id === params.get("movement")) ?? [...job.operations_movements].sort((a,b) => a.sequence_number-b.sequence_number)[0];
  const required = selectedMovement ? requiredReadinessCodes(selectedMovement, job) : [];
  const eligibleDocuments = documents.filter(document => document.status === "verified" && document.scan_status === "clean");
  const hasEvidence = (code: string) => facts.some(fact => fact.movement_id === selectedMovement?.id && fact.code === code && fact.evidence_current);
  const missing = required.filter(code => !hasEvidence(code));
  const selectedAction = action ? (action.action === "accept" ? "Accept this job" : action.action === "plan" ? "Confirm the job plan" : "Review job closure") : selectedMovement?.status === "ready" ? "Review dispatch" : selectedMovement?.status === "planned" ? "Review movement readiness" : selectedMovement?.status === "dispatched" ? "Review movement progress" : "Review movement evidence";

  const targetMovement = review?.kind === "movement" ? job.operations_movements.find((movement) => movement.id === review.id) : undefined;

  return <main className={styles.content}>
    <SubmissionRecovery key={jobId} submission={submission} onRecovered={()=>void load()}/>
    <Link href={backPath} className={styles.back}><ArrowLeft aria-hidden="true" /> Back to jobs</Link>
    <header className={styles.heading}>
      <div><p className={styles.kicker}>Job {job.job_number}</p><div className={styles.titleLine}><h1>{job.client_name}</h1><span className={styles.status}>{STATUS_LABELS[job.status] ?? job.status.replaceAll("_", " ")}</span></div>
        <p>{job.service_type.replaceAll("_", " ")} · {job.direction.replaceAll("_", " ")}{job.customer_reference ? ` · Ref ${job.customer_reference}` : ""}</p></div>
      <div className={styles.headingActions}><button type="button" className={styles.secondaryButton} onClick={() => void load()} disabled={loading}><ArrowClockwise aria-hidden="true" /> Refresh</button>
        {action && <button type="button" className={styles.primaryButton} onClick={() => { setEvidenceReference(""); setReview({ kind: "job", id: job.id, ...action }); }}>{action.action === "accept" ? "Accept job" : action.action === "plan" ? "Confirm plan" : "Close job"}</button>}</div>
    </header>

    {message && <p className={styles.message} role="status">{message}</p>}
    {loadError && <div className={styles.error} role="alert"><p>{loadError}</p><button type="button" onClick={() => void load()}>Retry refresh</button></div>}

    <section className={styles.reviewPanel} aria-labelledby="job-overview-title">
      <div className={styles.sectionTitle}><div><p className={styles.kicker}>Job overview</p><h2 id="job-overview-title">Cargo and ownership</h2></div><small>Record version {job.version}</small></div>
      {canPrepare&&["draft","accepted","planned"].includes(job.status)&&job.operations_movements.every(m=>m.status==="planned")&&<ClassificationForm key={job.version} job={job} onSaved={()=>load(true)}/>}
      <p className={styles.cargo}>{job.cargo_summary}</p><p>Geography: {job.geography?.replaceAll("_"," ")??"Not classified"} · Trade process: {job.trade_process??"Not classified"}</p>{!!job.cargo_items?.length&&<ul>{job.cargo_items.map((item,index)=><li key={index}>{item.name} · {item.quantity} {item.unit}{item.unNumber?` · ${item.unNumber}`:""}</li>)}</ul>}
      {job.container_reference && <p>Container reference: <strong>{job.container_reference}</strong></p>}
      <dl className={styles.ownerFacts}><div><dt>Primary owner</dt><dd>{primaryOwner}</dd></div><div><dt>Backup owner</dt><dd>{backupOwner}</dd></div></dl>
      {!!job.handling_requirements.length && <div className={styles.tags} aria-label="Handling requirements">{job.handling_requirements.map((item) => <span key={item}>{item.replaceAll("_", " ")}</span>)}</div>}
    </section>

    {!!job.operations_movements.length && <nav className={styles.movementSelector} aria-label="Select movement">{[...job.operations_movements].sort((a,b) => a.sequence_number-b.sequence_number).map(movement => <button type="button" key={movement.id} aria-pressed={movement.id === selectedMovement?.id} onClick={() => { const query = new URLSearchParams(params.toString()); query.set("movement", movement.id); router.replace(`/operations/jobs/${job.id}?${query}`, { scroll: false }); }}><strong>Movement {movement.sequence_number}</strong><span>{STATUS_LABELS[movement.status] ?? movement.status} · {movement.operations_stops.map(stop => stop.name).join(" → ")}</span></button>)}</nav>}
    {selectedMovement && <section className={styles.nextStep} aria-labelledby="next-step-title"><div><h2 id="next-step-title">{selectedAction}</h2><p>{action ? "Review the job and its ownership before progressing the selected movement." : selectedMovement.status === "planned" ? missing.length ? `${missing.length} required ${missing.length === 1 ? "check needs" : "checks need"} evidence before readiness.` : "Required evidence is recorded. Review it before confirming readiness." : `Movement ${selectedMovement.sequence_number} · ${STATUS_LABELS[selectedMovement.status] ?? selectedMovement.status}`}</p></div><button type="button" className={styles.primaryButton} onClick={() => { if (action) { setEvidenceReference(""); setReview({ kind: "job", id: job.id, ...action }); } else document.getElementById("movements-title")?.scrollIntoView({ block: "start" }); }}>{action ? "Review job action" : "Review selected movement"}</button></section>}
    <section className={styles.section} aria-labelledby="movements-title">
      <div className={styles.sectionTitle}><div><p className={styles.kicker}>Route execution</p><h2 id="movements-title">Movements and stops</h2></div></div>
      {job.operations_movements.length === 0 ? <p className={styles.empty}>No movements recorded for this job.</p> : <div className={styles.movementList}>
        {[...job.operations_movements].filter(movement => movement.id === selectedMovement?.id).map((movement) => {
          const orderedStops = [...movement.operations_stops].sort((a, b) => a.sequence_number - b.sequence_number);
          const movementAction = movement.status === "planned" ? { action: "mark_ready", label: "readiness", button: "Confirm readiness" }
            : movement.status === "ready" ? { action: "dispatch", label: "dispatch", button: "Review and dispatch" }
              : movement.status === "dispatched" ? { action: "complete", label: "completion", button: "Review completion" } : null;
          return <article key={movement.id} className={styles.movement}>
            <header className={styles.movementHeading}><div><h3>Movement {movement.sequence_number}</h3><p>{movement.service_type ?? job.service_type} · {movement.geography??job.geography??"Geography unclassified"} · {movement.trade_process??job.trade_process??movement.direction??job.direction}{movement.container_reference ? ` · ${movement.container_reference}` : ""}</p></div><span className={styles.status}>{STATUS_LABELS[movement.status] ?? movement.status.replaceAll("_", " ")}</span></header>
            {orderedStops.length ? <ol className={styles.stops}>{orderedStops.map((stop) => <li key={stop.id}>
              <div><strong>{stop.name}</strong><span>{stop.stop_type.replaceAll("_", " ")} · {stop.address_text}</span></div>
              <p>Progress: {stop.progress_status.replaceAll("_", " ")}{stop.exception_reason ? ` · ${stop.exception_reason}` : ""}</p>
              {stop.progress_report_id && <small>Staff-reviewed proof linked</small>}
            </li>)}</ol> : <p className={styles.empty}>No stops recorded.</p>}
            <ul className={styles.checklist} aria-label="Required readiness evidence">{required.map(code => <li key={code} data-missing={!hasEvidence(code)}><strong>{FACT_LABELS[code] ?? code}</strong><span>{hasEvidence(code) ? "Reviewed evidence recorded" : "Evidence needed"}</span></li>)}</ul>
            {movementAction && <button type="button" disabled={movementAction.action === "mark_ready" && missing.length > 0} className={movement.status === "ready" ? styles.primaryButton : styles.secondaryButton} onClick={() => setReview({ kind: "movement", id: movement.id, action: movementAction.action, label: movementAction.label })}>{movementAction.button}</button>}
            {movement.status === "planned" && <ReadinessForm jobId={job.id} movementId={movement.id} documents={eligibleDocuments} onSaved={load} />}
            <ReadinessFacts facts={facts.filter((fact) => fact.movement_id === movement.id)} />
          </article>;
        })}
      </div>}
      {["draft", "accepted", "planned"].includes(job.status) && <AddMovementForm job={job} onSaved={load} />}
    </section>

    <IncidentPanel jobId={job.id} canCreate={canPrepare&&!(["closed","cancelled"].includes(job.status))}/>
    <PlanningPanel jobId={job.id} canEdit={canPrepare} onSaved={()=>load(true)}/>
    <ExecutionPanel jobs={executionJobs} members={members} onChanged={()=>load(true)} showAdmin={false} />

    {canPrepare && !["draft","cancelled"].includes(job.status) && <ClientProgressPublication key={job.id} jobId={job.id}/>}
    {job.status !== "draft" && <ClientHandoverPanel jobId={job.id} onChanged={() => load(true)} />}
    <div className={styles.supportGrid}>
      <section className={styles.section}><ChargeForm jobId={job.id} documents={eligibleDocuments} /></section>
      <OperationsDocumentsPanel key={job.id} jobId={job.id} jobNumber={job.job_number} onChanged={() => load(true)} />
    </div>

    {review && <dialog ref={dialogRef} aria-labelledby="review-title" className={styles.dialog}
      onCancel={(event) => { event.preventDefault(); if (!pending) setReview(null); }}
      onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setReview(null); }}>
        <h2 id="review-title" tabIndex={-1} autoFocus>Review before {review.label}</h2>
        <p>Confirm the selected record and current evidence before saving this action.</p>
        <dl className={styles.reviewFacts}><div><dt>Job</dt><dd>{job.job_number} · {job.client_name}</dd></div><div><dt>Current status</dt><dd>{STATUS_LABELS[job.status] ?? job.status}</dd></div>
          {review.kind === "movement" && <><div><dt>Movement</dt><dd>{targetMovement?.sequence_number ?? "—"}</dd></div><div><dt>Movement status</dt><dd>{targetMovement ? STATUS_LABELS[targetMovement.status] ?? targetMovement.status : "Unavailable"}</dd></div></>}
        </dl>
        {review.kind === "movement" && targetMovement && <section className={styles.reviewEvidence}><h3>{review.action === "dispatch" ? "Readiness facts" : review.action === "complete" ? "Stops and completion evidence" : "Current movement"}</h3>
          {review.action === "complete" ? targetMovement.operations_stops.map((stop) => <p key={stop.id}>{stop.name}: {stop.progress_status.replaceAll("_", " ")}{stop.progress_report_id ? " · staff-reviewed proof linked" : " · no reviewed report linked"}{stop.exception_reason ? ` · ${stop.exception_reason}` : ""}</p>) :
            facts.filter((fact) => fact.movement_id === targetMovement.id).map((fact) => <p key={fact.id}>{FACT_LABELS[fact.code] ?? fact.code.replaceAll("_", " ")} · {fact.review_note} · {fact.evidence_current ? "current evidence" : "evidence needs review"} · reviewed {new Date(fact.verified_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })}{fact.source_document_id ? ` · ${documents.find(document => document.id === fact.source_document_id)?.original_filename ?? "source document unavailable"}` : ""}</p>)}
          {review.action === "dispatch" && !facts.some((fact) => fact.movement_id === targetMovement.id) && <p>No reviewed readiness facts are recorded yet. The command will be checked again against server prerequisites.</p>}
          {review.action === "complete" && !targetMovement.operations_stops.length && <p>No stops are available to review.</p>}
        </section>}
        {review.kind === "job" && review.action === "close" && <section className={styles.reviewEvidence}><h3>Completion evidence</h3>
          {job.operations_movements.flatMap((movement) => movement.operations_stops).map((stop) => <p key={stop.id}>{stop.name}: {stop.progress_status.replaceAll("_", " ")}{stop.progress_report_id ? " · staff-reviewed proof linked" : " · no reviewed report linked"}</p>)}
          {!job.operations_movements.some((movement) => movement.operations_stops.length > 0) && <p>No stop evidence is linked to this job yet.</p>}
          <label className={styles.evidenceLabel} htmlFor="closure-evidence">Completion evidence reference</label>
          <input id="closure-evidence" value={evidenceReference} onChange={(event) => setEvidenceReference(event.target.value)} maxLength={240} required placeholder="Reference the reviewed proof" />
        </section>}
        {message && <p className={styles.error} role="alert">{message}</p>}
        <form onSubmit={runReviewedCommand} className={styles.dialogActions}>
          <button type="button" className={styles.secondaryButton} disabled={pending} onClick={() => setReview(null)}>Cancel</button>
          <button type="submit" className={styles.primaryButton} disabled={pending || (review.kind === "job" && review.action === "close" && !evidenceReference.trim())}>
            {pending ? "Saving…" : `Confirm ${review.label}`}
          </button>
        </form>
    </dialog>}
  </main>;
}

function ReadinessFacts({ facts }: { facts: ReadinessFact[] }) {
  return <details className={styles.facts}><summary>Readiness facts ({facts.length})</summary>
    {facts.length ? <ul>{facts.map((fact) => <li key={fact.id}><strong>{FACT_LABELS[fact.code] ?? fact.code.replaceAll("_", " ")}</strong> · {fact.review_note}
      {fact.source_document_id && <> · document <code>{fact.source_document_id}</code></>}{fact.source_fact_id && <> · source fact <code>{fact.source_fact_id}</code></>}
      <small>Reviewed {new Date(fact.verified_at).toLocaleString()}</small></li>)}</ul> : <p>No reviewed readiness facts recorded.</p>}
  </details>;
}

function AddMovementForm({ job, onSaved }: { job: Job; onSaved: () => Promise<void> }) {
  const submission=useSubmission({scope:`movement-add:${job.id}`,endpoint:"/api/operations/movements",method:"POST"});
  const [count, setCount] = useState(2); const [pending, setPending] = useState(false); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const formElement = event.currentTarget; const form = new FormData(formElement);
    const stops = Array.from({ length: count }, (_, index) => ({ type: form.get(`type${index}`), name: form.get(`name${index}`), address: form.get(`address${index}`) }));
    setPending(true); setError("");
    try {
      const intent=submission.prepare({
        jobId: job.id, expectedVersion: job.version, stops, handlingRequirements: form.getAll("handlingRequirements"), containerReference: form.get("containerReference"),
        serviceType: form.get("serviceType"), direction: form.get("tradeProcess")?form.get("tradeProcess")==="none"?form.get("geography")||job.direction:form.get("tradeProcess"):null, geography:form.get("geography")||undefined,tradeProcess:form.get("tradeProcess")||undefined,
      });
      const response=await fetch("/api/operations/movements",{method:"POST",headers:{"content-type":"application/json","Idempotency-Key":intent.key},body:intent.body});
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Movement could not be added. Your entries are still here; retry when ready.");
      submission.reset(); formElement.reset(); await onSaved();
    } catch (cause) { setError(cause instanceof TypeError ? "The connection failed. Your entries are still here; retry when ready."
      : cause instanceof Error ? cause.message : "The connection failed. Your entries are still here; retry when ready."); }
    finally { setPending(false); }
  }
  return <details className={styles.formDisclosure}><summary>Add movement</summary><SubmissionRecovery submission={submission} onRecovered={()=>void onSaved()}/><form onSubmit={submit} className={formStyles.jobForm}>
    {Array.from({ length: count }, (_, index) => <fieldset key={index}><legend>Stop {index + 1}</legend>
      <label>Type<select name={`type${index}`} defaultValue={index === 0 ? "pickup" : "delivery"}><option value="pickup">Pickup</option><option value="delivery">Delivery</option><option value="terminal">Terminal</option><option value="depot">Depot</option><option value="customer">Customer</option><option value="border">Border</option><option value="other">Other</option></select></label>
      <label>Name<input name={`name${index}`} required maxLength={160} /></label><label>Address<input name={`address${index}`} required maxLength={500} /></label></fieldset>)}
    <div className={styles.stopControls}><button type="button" disabled={pending || count >= 12} onClick={() => setCount((value) => Math.min(value + 1, 12))}>Add stop</button><button type="button" disabled={pending || count <= 2} onClick={() => setCount((value) => Math.max(value - 1, 2))}>Remove last stop</button></div>
    <label>Container reference (optional)<input name="containerReference" maxLength={32} /></label>
    <label>Movement service<select name="serviceType" defaultValue=""><option value="">Same as job ({job.service_type})</option><option value="containerised">Containerised</option><option value="bulk">Bulk</option><option value="reefer">Reefer</option><option value="general_road">General road</option></select></label>
    <label>Movement geography<select name="geography" defaultValue=""><option value="">Same as job</option><option value="domestic">Domestic</option><option value="cross_border">Cross-border</option></select></label><label>Movement trade process<select name="tradeProcess" defaultValue=""><option value="">Same as job</option><option value="none">No import/export process</option><option value="import">Import</option><option value="export">Export</option></select></label>
    <fieldset><legend>Movement handling</legend>{["reefer", "bonded", "dangerous_goods"].map((item) => <label key={item}><input type="checkbox" name="handlingRequirements" value={item} /> {item.replaceAll("_", " ")}</label>)}</fieldset>
    <button type="submit" className={styles.primaryButton} disabled={pending}>{pending ? "Saving…" : "Save movement"}</button>{error && <p role="alert">{error}</p>}
  </form></details>;
}

function ReadinessForm({ jobId,movementId, documents, onSaved }: { jobId:string;movementId: string; documents: Document[]; onSaved: () => Promise<void> }) {
  const submission=useSubmission({scope:`readiness:${movementId}`,endpoint:"/api/operations/movements",method:"PATCH"});
  const [pending, setPending] = useState(false); const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const form = new FormData(event.currentTarget); setPending(true); setMessage("");
    try {
      const intent=submission.prepare({action:"readiness",movementId,code:form.get("code"),documentId:form.get("documentId"),note:form.get("note")});
      const response=await fetch("/api/operations/movements",{method:"PATCH",headers:{"content-type":"application/json","Idempotency-Key":intent.key},body:intent.body});
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Readiness could not be saved. Your entries are still here; retry when ready.");
      submission.reset(); setMessage("Readiness fact recorded."); await onSaved();
    } catch (error) { setMessage(error instanceof TypeError ? "The connection failed. Your entries are still here; retry when ready."
      : error instanceof Error ? error.message : "The connection failed. Your entries are still here; retry when ready."); }
    finally { setPending(false); }
  }
  return <details className={styles.formDisclosure}><summary>Record reviewed readiness fact</summary><SubmissionRecovery submission={submission} onRecovered={()=>void onSaved()}/><form onSubmit={submit} className={formStyles.jobForm}>
    <label>Fact<select name="code">{Object.keys(FACT_LABELS).map((code) => <option key={code} value={code}>{FACT_LABELS[code]}</option>)}</select></label>
    <VerifiedDocumentPicker key={jobId} jobId={jobId} name="documentId" initial={documents}/><p>A cargo check may be recorded without a document; other requirements need reviewed evidence.</p><label>Review note<input name="note" required minLength={3} maxLength={500} /></label>
    <button type="submit" className={styles.secondaryButton} disabled={pending}>{pending ? "Saving…" : "Record fact"}</button>{message && <p role="status">{message}</p>}
  </form></details>;
}

function ChargeForm({ jobId, documents }: { jobId: string; documents: Document[] }) {
  const submission = useSubmission({scope:`charge:${jobId}`,endpoint:"/api/operations/charges",method:"POST"});
  const [message, setMessage] = useState("");
  const [charges, setCharges] = useState<{ id: string; amount_minor: number; currency: string; description: string; supersedes_id: string | null }[]>([]);
  const [loading, setLoading] = useState(true); const [pending, setPending] = useState(false);
  const [loadError, setLoadError] = useState("");
  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    try {
      const response = await fetch(`/api/operations/charges?jobId=${encodeURIComponent(jobId)}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({})) as { charges?: typeof charges; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Charges are unavailable. Retry shortly.");
      setCharges(result.charges ?? []); setLoadError("");
      return true;
    } catch (error) { setLoadError(error instanceof Error ? error.message : "Charges are unavailable. Retry shortly."); return false; }
    finally { setLoading(false); }
  }, [jobId]);
  useEffect(() => {
    let active = true;
    void fetch(`/api/operations/charges?jobId=${encodeURIComponent(jobId)}`, { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json().catch(() => ({})) as { charges?: typeof charges; error?: string } }))
      .then(({ response, body }) => {
        if (!active) return;
        if (!response.ok) setLoadError(body.error ?? "Charges are unavailable. Retry shortly.");
        else { setCharges(body.charges ?? []); setLoadError(""); }
      })
      .catch(() => { if (active) setLoadError("Charges are unavailable. Retry shortly."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [jobId]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement); setPending(true); setMessage("");
    try {
      const currency = String(form.get("currency") ?? "ZAR").toUpperCase();
      const attempt = submission.prepare({ jobId,
        amountMinor: amountToMinor(String(form.get("amount") ?? ""), currency), currency, sourceDocumentId: form.get("sourceDocumentId"), description: form.get("description") });
      const response = await fetch("/api/operations/charges", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": attempt.key }, body: attempt.body });
      const result = await response.json().catch(() => ({})) as { id?: string; error?: string };
      if (!response.ok) {
        if (response.status === 400) submission.reset();
        throw new Error(result.error ?? "Charge could not be recorded. Your entries are still here; retry when ready.");
      }
      if (!result.id) throw new Error("The result is not confirmed yet. Retry the same details to check this charge.");
      submission.reset(); formElement.reset();
      const refreshed = await load(); setMessage(refreshed ? "Internal charge recorded." : "Charge recorded. The charge list could not refresh; retry loading it.");
    } catch (error) { setMessage(error instanceof TypeError ? "The connection failed. Your entries are still here; retry when ready."
      : error instanceof Error ? error.message : "The connection failed. Your entries are still here; retry when ready."); }
    finally { setPending(false); }
  }
  return <><SubmissionRecovery submission={submission} onRecovered={()=>void load()}/><h2>Internal charges</h2><p>Charges require a verified source document and are checked by the server before saving.</p>
    <details className={styles.formDisclosure}><summary>Record internal charge</summary><form onSubmit={submit} className={formStyles.jobForm}>
      <label>Amount<input name="amount" inputMode="decimal" pattern="[0-9]+([.][0-9]+)?" required /></label>
      <label>Currency (ISO 4217)<input name="currency" defaultValue="ZAR" pattern="[A-Za-z]{3}" maxLength={3} required /></label>
      <VerifiedDocumentPicker key={jobId} jobId={jobId} name="sourceDocumentId" initial={documents} required/><label>Description<input name="description" required minLength={3} maxLength={240} /></label>
      <button type="submit" className={styles.secondaryButton} disabled={pending}>{pending ? "Saving…" : "Record charge"}</button></form></details>
    {message && <p role="status">{message}</p>}
    {message && submission.hasAttempt() && <button type="button" className={styles.textButton} onClick={() => { submission.reset(); setMessage("New submission started. Check the charge list for the earlier attempt before saving again."); }}>Start a new submission</button>}
    {loadError && <p role="alert">{loadError} <button type="button" onClick={() => void load()}>Retry loading charges</button></p>}
    {loading ? <p>Loading charges…</p> : charges.length ? <ul className={styles.chargeList}>{charges.map((charge) => <li key={charge.id}>{charge.description} · {formatMinorAmount(charge.amount_minor, charge.currency)}{charge.supersedes_id && " · amendment"}</li>)}</ul> : !loadError && <p>No internal charges recorded.</p>}
  </>;
}

"use client";
import { useEffect, useState, type FormEvent } from "react";
import styles from "./operations.module.css";
type Stop = {id:string;sequence_number:number;stop_type?:string;name:string;progress_status?:string;progress_report_id?:string|null;exception_reason?:string|null};
type Movement = {sequence_number?:number;id:string;status:string;version:number;service_type?:string;direction?:string;operations_stops:Stop[]};
type Job = { id:string; job_number:string; status:string; version:number; operations_movements:Movement[] };
type Member = { id:string; display_name:string; role:string };
type Access = {id:string;movement_id:string;assignee_name:string;assignee_type:string;expires_at:string;revoked_at:string|null;redeemed_at:string|null};
type Report = {id:string;access_id:string;kind:string;observed_at:string;received_at:string;payload:{note?:string;temperature?:number;unit?:string;stopId?:string};hasProof:boolean;scan_status:string;review_status:string;review_note?:string};
type Execution = {access:Access[];reports:Report[];absences:{id:string;driver_membership_id:string;starts_at:string;ends_at:string}[]};
export function ExecutionPanel({jobs,members,onChanged,showAdmin=true}:{jobs:Job[];members:Member[];onChanged:()=>Promise<void>;showAdmin?:boolean}) {
  const [data,setData]=useState<Execution>({access:[],reports:[],absences:[]});
  const [message,setMessage]=useState(""); const [link,setLink]=useState("");
  const [pending,setPending]=useState(false);const [type,setType]=useState("driver");
  const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState("");const [attempt,setAttempt]=useState(0);
  const [now]=useState(()=>Date.now());
  const movementIds = new Set(jobs.flatMap(job => job.operations_movements.map(movement => movement.id)));
  const access = data.access.filter(item => movementIds.has(item.movement_id));
  const accessIds = new Set(access.map(item => item.id));
  const reports = data.reports.filter(report => accessIds.has(report.access_id));
  useEffect(()=>{let active=true;const timer=window.setTimeout(()=>{setLoading(true);setLoadError("");setLink("");fetch("/api/operations/execution",{cache:"no-store"}).then(async(r)=>{const d=await r.json().catch(()=>({})) as Execution & {error?:string};if(!r.ok)throw new Error(d.error ?? "Driver activity is unavailable.");if(active)setData(d);}).catch((error:unknown)=>{if(active)setLoadError(error instanceof Error?error.message:"Driver activity is unavailable.");}).finally(()=>{if(active)setLoading(false);});},0);return()=>{active=false;window.clearTimeout(timer);};},[jobs,attempt]);
  async function send(body:Record<string,unknown>) {
    setPending(true);setMessage("");
    try {
      const r=await fetch("/api/operations/execution",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const result=await r.json() as {error?:string;link?:string};
      if(!r.ok)throw new Error(result.error ?? "Could not save the change.");
      if(result.link)setLink(result.link);else setLink("");
      setMessage(result.link ? "Task link created. Send it only to the assigned person using your existing channel. Replacing an assignment revokes its old link and session." : "Change recorded.");
      await onChanged();
    } catch(error){setMessage(error instanceof Error ? error.message : "Connection failed. Reload before retrying.");}
    finally{setPending(false);}
  }
  async function assign(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();const form=new FormData(event.currentTarget);const movementId=String(form.get("movementId"));const job=jobs.find(j=>j.operations_movements.some(m=>m.id===movementId));
    if(!job)return;
    const driver=members.find(m=>m.id===form.get("driverMembershipId"));
    await send({action:"assign",movementId,expectedVersion:job.version,assigneeType:type,assigneeName:type==="driver"?driver?.display_name:form.get("assigneeName"),driverMembershipId:form.get("driverMembershipId"),vehicleReference:form.get("vehicleReference"),instructions:form.get("instructions"),operationsContact:form.get("operationsContact"),expiresAt:new Date(Date.now()+Number(form.get("hours"))*3600000).toISOString()});
  }
  async function review(event:FormEvent<HTMLFormElement>,reportId:string) {event.preventDefault();const form=new FormData(event.currentTarget);await send({action:"review",reportId,decision:form.get("decision"),note:form.get("note")});}
  async function stopCommand(event:FormEvent<HTMLFormElement>,job:Job,movement:Movement,stop:Stop) {
    event.preventDefault();const form=new FormData(event.currentTarget);const reportId=String(form.get("reportId")||"");
    const exceptionReason=String(form.get("exceptionReason")||"").trim();
    setPending(true);setMessage("");
    try {
      const response=await fetch("/api/operations/movements",{method:"PATCH",headers:{"content-type":"application/json"},
        body:JSON.stringify({action:"stop_complete",movementId:movement.id,stopId:stop.id,
          expectedMovementVersion:movement.version,expectedJobVersion:job.version,
          reportId:reportId||null,exceptionReason:exceptionReason||null})});
      const result=await response.json() as {error?:string};
      if(!response.ok)throw new Error(result.error||"Stop progress could not be recorded.");
      setMessage("Reviewed stop progress recorded.");await onChanged();
    } catch(error){setMessage(error instanceof Error?error.message:"Connection failed. Reload before retrying.");}
    finally{setPending(false);}
  }
  async function absence(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);await send({action:"absence",driverId:form.get("driverId"),startsAt:new Date(String(form.get("startsAt"))).toISOString(),endsAt:new Date(String(form.get("endsAt"))).toISOString()});}
  const eligible=jobs.filter(j=>["accepted","planned","ready","dispatched","partially_completed"].includes(j.status));
  if(loading && data.access.length===0 && data.reports.length===0) return <section className={styles.sectionBlock}><h2>Driver execution</h2><p role="status">Loading assignments and reports…</p></section>;
  if(loadError && data.access.length===0 && data.reports.length===0) return <section className={styles.sectionBlock} role="alert"><h2>Driver execution unavailable</h2><p>{loadError}</p><button type="button" onClick={()=>setAttempt(value=>value+1)}>Retry driver activity</button></section>;
  return <section className={styles.sectionBlock + " " + styles.executionPanel}>
    <div className={styles.sectionTitle}><div><p className={styles.kicker}>Driver execution</p><h2>Assign and review movements</h2></div></div>
    <p>Assignments share only the route, vehicle, contact and instructions entered here. Driver reports require staff review.</p>
    {loadError && <p role="alert">{loadError} Existing records may be out of date. <button type="button" onClick={()=>setAttempt(value=>value+1)}>Retry</button></p>}
    {message && <p role="status">{message}</p>}
    {link && <label className={styles.executionLink}>One-time task link<input readOnly value={link} onFocus={e=>e.currentTarget.select()}/></label>}
    <form className={styles.jobForm} onSubmit={assign}>
      <label>Movement<select name="movementId" required defaultValue=""><option value="" disabled>Select accepted job</option>{eligible.flatMap(j=>j.operations_movements.map((m,i)=><option key={m.id} value={m.id}>{j.job_number} · movement {m.sequence_number ?? i+1}</option>))}</select></label>
      <label>Assigned to<select value={type} onChange={e=>setType(e.target.value)}><option value="driver">Internal driver</option><option value="subcontractor">Subcontractor</option></select></label>
      {type==="driver"?<label>Driver<select name="driverMembershipId" required defaultValue=""><option value="" disabled>Select driver</option>{members.filter(m=>m.role==="driver").map(m=><option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label>:<label>Subcontractor / assigned driver name<input name="assigneeName" required maxLength={160}/></label>}
      <label>Vehicle reference<input name="vehicleReference" required maxLength={80}/></label>
      <label>Operations contact shown to driver<input name="operationsContact" required maxLength={200}/></label>
      <label>Access validity<select name="hours" defaultValue="48"><option value="8">8 hours</option><option value="24">24 hours</option><option value="48">48 hours</option><option value="168">7 days</option></select></label>
      <label className={styles.wideField}>Driver instructions and required checks<textarea name="instructions" maxLength={2000} placeholder="Include confirmed handling instructions, stop requirements and required checks. Do not include rates or private office notes."/></label>
      <button type="submit" className={styles.newButton} disabled={pending || !eligible.length}>Create / replace assignment</button>
    </form>
    {showAdmin && <details><summary>Driver leave / availability</summary><p>Leave blocks overlapping new assignments and pauses access during the recorded period. Reassign affected jobs before leave starts.</p>
      <form className={styles.jobForm} onSubmit={absence}><label>Driver<select name="driverId" required defaultValue=""><option value="" disabled>Select driver</option>{members.filter(m=>m.role==="driver").map(m=><option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label><label>From (local time)<input type="datetime-local" name="startsAt" required/></label><label>Until (local time)<input type="datetime-local" name="endsAt" required/></label><button type="submit" disabled={pending}>Record leave</button></form>
      <ul>{data.absences.map(a=><li key={a.id}>{members.find(m=>m.id===a.driver_membership_id)?.display_name} · {new Date(a.starts_at).toLocaleString()} – {new Date(a.ends_at).toLocaleString()} <button type="button" disabled={pending} onClick={()=>void send({action:"cancelAbsence",absenceId:a.id})}>Cancel leave</button></li>)}</ul>
    </details>}
    <h3>Current and previous access</h3>
    {access.length ? <ul>{access.map(a=><li key={a.id}>{a.assignee_name} · {a.assignee_type} · {a.revoked_at?"Revoked":Date.parse(a.expires_at)<now?"Expired":a.redeemed_at?"Opened":"Not opened"} · expires {new Date(a.expires_at).toLocaleString()}{!a.revoked_at && <button type="button" disabled={pending} onClick={()=>void send({action:"revoke",accessId:a.id})}>Revoke access</button>}</li>)}</ul> : <p>No driver or subcontractor access is linked to these movements.</p>}
    <h3>Driver reports</h3>
    {!reports.length && <p>No driver reports received for these movements.</p>}
    <div className={styles.jobGrid}>{reports.map(r=><article key={r.id} className={styles.jobCard}>
      <h4>{r.kind.replaceAll("_"," ")} · {access.find(a=>a.id===r.access_id)?.assignee_name ?? "Driver"}</h4>
      <p>Observed {new Date(r.observed_at).toLocaleString()} · received {new Date(r.received_at).toLocaleString()}</p>
      <p>{r.payload.note}{r.kind==="reefer_check" && ` · ${r.payload.temperature} °${r.payload.unit}`}</p>
      <p>{r.review_status}{r.hasProof && ` · file scan: ${r.scan_status}`}</p>
      {r.hasProof && r.scan_status==="clean" && <a href={`/api/operations/evidence/${r.id}`}>Download scanned proof</a>}
      {r.hasProof && r.scan_status==="quarantined" && <p>Awaiting security scan. Viewing and verification are blocked until scanning completes.</p>}
      {r.review_status==="pending" && <form onSubmit={e=>void review(e,r.id)}><label>Review decision<select name="decision"><option value="rejected">Reject / request correction</option>{(!r.hasProof || r.scan_status==="clean") && <option value="verified">Verify report</option>}</select></label><label>Review reason<input name="note" required minLength={3} maxLength={1000}/></label><button type="submit" disabled={pending}>Save review</button></form>}
      {r.review_note && <p>Review: {r.review_note}</p>}
    </article>)}</div>
    <h3>Reviewed stop progress</h3>
    <p>Complete stops in route order after verifying the matching driver report. A manager may record a reasoned evidence exception.</p>
    {jobs.flatMap(job=>job.operations_movements.filter(m=>m.status==="dispatched").map(movement=>{
      const stops=[...movement.operations_stops].sort((a,b)=>a.sequence_number-b.sequence_number);
      return <section key={movement.id}><h4>{job.job_number} · {movement.service_type||"movement"} {movement.direction||""}</h4><ol>{stops.map((stop,index)=>{
        const priorIncomplete=stops.slice(0,index).some(s=>s.progress_status!=="completed");
        const candidates=reports.filter(report=>report.review_status==="verified"&&(!report.hasProof||report.scan_status==="clean")&&
          access.some(grant=>grant.id===report.access_id&&grant.movement_id===movement.id)&&
          (stop.stop_type==="pickup"?report.kind==="collected"&&report.payload.stopId===stop.id:
            stop.stop_type==="delivery"?report.kind==="completion"&&
              (report.payload.stopId===stop.id||(!report.payload.stopId&&stops.filter(s=>s.stop_type==="delivery").length===1)):
              ["arrived","collected"].includes(report.kind)&&report.payload.stopId===stop.id));
        return <li key={stop.id}>{stop.name} · {stop.stop_type} · {stop.progress_status}
          {stop.exception_reason&&` · exception: ${stop.exception_reason}`}
          {stop.progress_status!=="completed"&&<form onSubmit={event=>void stopCommand(event,job,movement,stop)}>
            <label>Verified report<select name="reportId" defaultValue=""><option value="">Choose report or manager exception</option>{candidates.map(report=><option key={report.id} value={report.id}>{report.kind} · {new Date(report.observed_at).toLocaleString()} · {report.id.slice(0,8)}</option>)}</select></label>
            <label>Manager exception reason (instead of report)<input name="exceptionReason" minLength={10} maxLength={500}/></label>
            <button type="submit" disabled={pending||priorIncomplete}>Complete stop</button></form>}
        </li>;
      })}</ol></section>;
    }))}
  </section>;
}

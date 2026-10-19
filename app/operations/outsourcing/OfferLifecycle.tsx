"use client";
import { SubmissionRecovery } from "../SubmissionRecovery";
import Link from "next/link";
import { FormEvent,useEffect,useRef,useState } from "react";
import { useSubmission } from "../../../lib/operations/use-submission";
import styles from "../../workspace/role-pages.module.css";
type Offer={id:string;revision:number;status:string;recipient_email:string;recipient_name:string;expires_at:string;sent_at:string|null;responded_at:string|null;responded_name:string|null;response_note:string|null;revoked_at:string|null};
type Access={id:string;outsourcing_offer_id:string;expires_at:string;revoked_at:string|null;redeemed_at:string|null;vehicle_reference:string};
type Delivery={id:string;offerId:string;kind:string;status:string;attemptCount:number};
type Context={offers:Offer[];access:Access[];deliveries:Delivery[];expectedVersion:number;movementStatus:string;jobId:string};
const date=(value:string)=>new Date(value).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})+" SAST";
const expiryDefault=(hours:number)=>new Date(Date.now()+(hours+2)*3600000).toISOString().slice(0,16);
const offerLabel=(offer:Offer,now:number)=>offer.revoked_at?"Revoked":offer.status!=="accepted"&&Date.parse(offer.expires_at)<=now?"Expired":({queued:"Queued for email",sent:"Awaiting partner response",accepted:"Partner accepted",declined:"Partner declined"}[offer.status]??offer.status);
export function OfferLifecycle({proposalId,revision,proposalStatus,role}:{proposalId:string;revision:number;proposalStatus:string;role:string}) {
 const [data,setData]=useState<Context|null>(null),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0),[offerExpiry,setOfferExpiry]=useState(""),[executionExpiry,setExecutionExpiry]=useState(""),[revokeConfirmed,setRevokeConfirmed]=useState(false);
 const lock=useRef(false),submission=useSubmission({scope:`offer:${proposalId}`,endpoint:"/api/operations/outsourcing/offers",method:"POST"}),pendingPayload=useRef<Record<string,unknown>|null>(null);
 const [needsConfirmation,setNeedsConfirmation]=useState(false);
 const [snapshotTime,setSnapshotTime]=useState(0);
 useEffect(()=>{const timer=window.setInterval(()=>setSnapshotTime(Date.now()),30000);return()=>window.clearInterval(timer);},[]);
 const locked=busy||needsConfirmation;
 const canPrepare=role==="administrator"||role==="coordinator";
 useEffect(()=>{
  let active=true;
  fetch(`/api/operations/outsourcing/offers?proposalId=${proposalId}`,{cache:"no-store"}).then(async response=>{
   const body=await response.json() as Context&{error?:string};
   if(!response.ok)throw new Error(body.error??"Offer records are unavailable.");
   if(active){setSnapshotTime(Date.now());setData(body);setError("");setOfferExpiry(value=>value||expiryDefault(48));setExecutionExpiry(value=>value||expiryDefault(24));}
  }).catch(error=>{if(active)setError(error instanceof Error?error.message:"Offer records are unavailable.");});
  return()=>{active=false;};
 },[proposalId,attempt]);
 const activeOffer=data?.offers.find(offer=>!offer.revoked_at&&offer.revision===revision&&(offer.status==="accepted"||(["queued","sent"].includes(offer.status)&&Date.parse(offer.expires_at)>snapshotTime)));
 const activeAccess=activeOffer&&data?.access.find(access=>access.outsourcing_offer_id===activeOffer.id&&!access.revoked_at&&Date.parse(access.expires_at)>snapshotTime);
 async function command(payload:Record<string,unknown>) {
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try {
   const intent=submission.prepare(payload);
   pendingPayload.current??=payload;
   const response=await fetch("/api/operations/outsourcing/offers",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":intent.key},body:intent.body});
   const result=await response.json() as {id?:string;replayed?:boolean;code?:string;error?:string};
   if(!response.ok){if(response.status<500&&result.code!=="IDEMPOTENCY_CONFLICT"){submission.reset();pendingPayload.current=null;setNeedsConfirmation(false);}throw new Error(result.error??"The command could not be confirmed. Retry its original details.");}
   if(typeof result.id!=="string"||typeof result.replayed!=="boolean")throw new Error("The result could not be confirmed. Retry the same command.");
   submission.reset();pendingPayload.current=null;setNeedsConfirmation(false);setRevokeConfirmed(false);setMessage(payload.action==="revoke_offer"?"Offer and execution access revoked.":"Saved and queued for email. Provider acceptance and partner response are tracked separately.");setAttempt(value=>value+1);
  }catch(error){if(submission.hasAttempt())setNeedsConfirmation(true);setError(error instanceof Error?error.message:"The connection could not confirm this command. Retry its original details.");}
  finally{lock.current=false;setBusy(false);}
 }
 function execution(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();if(!activeOffer||!data)return;
  const form=new FormData(event.currentTarget);
  void command({action:"issue_execution",id:activeOffer.id,expectedVersion:data.expectedVersion,expiresAt:executionExpiry+":00+02:00",vehicleReference:form.get("vehicle"),operationsContact:form.get("contact"),instructions:form.get("instructions")});
 }
 return <section aria-labelledby="offer-lifecycle-heading" style={{marginTop:28,paddingTop:24,borderTop:"1px solid #dfe7f1"}}><SubmissionRecovery submission={submission} onRecovered={()=>setAttempt(n=>n+1)}/>
  <h3 id="offer-lifecycle-heading">Partner appointment</h3><p>Director approval, partner acceptance and dispatch readiness are separate checks.</p>
  {error&&<p role="alert" className={styles.notice}>{error}</p>}{needsConfirmation&&<div className={styles.notice} role="status"><p>The previous request may have been saved. Retry its original details to confirm the outcome; refreshing records does not submit it again.</p><button className={styles.secondary} type="button" disabled={busy} onClick={()=>{if(pendingPayload.current)void command(pendingPayload.current);}}>Retry original submission</button></div>}{message&&<p role="status" className={styles.notice}>{message}</p>}
  <button type="button" className={styles.secondary} onClick={()=>setAttempt(value=>value+1)} disabled={busy}>Refresh appointment</button>
  {!data&&!error&&<p role="status">Loading appointment records…</p>}
  {data&&<>
   {!activeOffer&&data.offers[0]?.revision===revision&&data.offers[0].status==="declined"&&<p role="status" className={styles.notice}>The partner declined this offer. {data.offers[0].response_note??"Review the appointment before reissuing."}</p>}
   {canPrepare&&proposalStatus==="approved"&&!activeOffer&&<form onSubmit={event=>{event.preventDefault();void command({action:"queue_offer",id:proposalId,revision,expiresAt:offerExpiry+":00+02:00"});}} style={{marginTop:20}}>
    <label className={styles.field}>Offer response deadline (South Africa time)<input type="datetime-local" value={offerExpiry} onChange={event=>setOfferExpiry(event.target.value)} required disabled={locked}/></label><p>The reviewed partner contact receives a private link for this approved revision. No platform account is created.</p><button className={styles.primary} disabled={locked}>Queue formal offer</button>
   </form>}
   {activeOffer&&<><dl className={styles.facts}><div><dt>Appointment</dt><dd><span className={styles.status}>{offerLabel(activeOffer,snapshotTime)}</span></dd></div><div><dt>Recipient</dt><dd>{activeOffer.recipient_name}<br/>{activeOffer.recipient_email}</dd></div><div><dt>Response deadline</dt><dd>{date(activeOffer.expires_at)}</dd></div><div><dt>Partner response</dt><dd>{activeOffer.responded_name?`${activeOffer.responded_name} · ${date(activeOffer.responded_at!)}`:"Not received"}</dd></div></dl>{activeOffer.response_note&&<p>{activeOffer.response_note}</p>}
    {activeAccess?<p className={styles.notice}>Execution access issued for {activeAccess.vehicle_reference}. {activeAccess.redeemed_at?"Link opened.":"Link not yet opened."} Expires {date(activeAccess.expires_at)}. <Link href={`/operations/jobs/${data.jobId}`}>Review movement readiness and dispatch</Link></p>:activeOffer.status==="accepted"&&canPrepare?<>
     {data.movementStatus!=="ready"?<p className={styles.notice}>Partner acceptance is recorded. <Link href={`/operations/jobs/${data.jobId}`}>Verify readiness and mark the movement ready</Link> before issuing execution access.</p>:<form onSubmit={execution}><h3>Issue execution access</h3><p>A separate reporting link goes to the partner contact. It contains movement instructions and excludes commercial terms.</p><label className={styles.field}>Vehicle reference<input name="vehicle" required maxLength={80} disabled={locked}/></label><label className={styles.field}>Operations contact<input name="contact" required maxLength={200} disabled={locked}/></label><label className={styles.field}>Movement instructions<textarea name="instructions" maxLength={2000} disabled={locked}/></label><label className={styles.field}>Execution access expiry (South Africa time)<input type="datetime-local" value={executionExpiry} onChange={event=>setExecutionExpiry(event.target.value)} required disabled={locked}/></label><button className={styles.primary} disabled={locked}>Queue execution link</button></form>}
    </>:null}
    {canPrepare&&data.movementStatus!=="dispatched"&&<div style={{marginTop:20}}><label style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:14}}><input type="checkbox" checked={revokeConfirmed} onChange={event=>setRevokeConfirmed(event.target.checked)} disabled={locked}/><span>Revoke this offer and any execution access linked to it.</span></label><button type="button" className={styles.secondary} disabled={locked||!revokeConfirmed} onClick={()=>void command({action:"revoke_offer",id:activeOffer.id})}>Revoke appointment access</button></div>}
   </>}
   <h3>Email status</h3><ul className={styles.list}>{data.deliveries.map(delivery=><li key={delivery.id}><strong>{delivery.kind==="offer"?"Formal offer":"Execution link"}</strong> · {delivery.status==="sent"?"Accepted by email provider":delivery.status==="review"?"Needs staff review":delivery.status.replaceAll("_"," ")}{delivery.status==="review"&&<small>Check the provider outcome before revoking and reissuing. No automatic resend occurs outside the retry window.</small>}</li>)}</ul>{!data.deliveries.length&&<p>No recent email status is available.</p>}
   {data.offers.length>0&&<details style={{marginTop:20}}><summary>Offer history</summary><ul className={styles.list}>{data.offers.map(offer=><li key={offer.id}>Revision {offer.revision} · {offerLabel(offer,snapshotTime)}{offer.responded_name&&<small>Response by {offer.responded_name}</small>}</li>)}</ul></details>}
  </>}
 </section>;
}

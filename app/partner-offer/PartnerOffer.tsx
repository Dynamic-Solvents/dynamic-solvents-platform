"use client";
import { useEffect,useRef,useState } from "react";
import Image from "../site-image";
import { useSubmission } from "../../lib/operations/use-submission";
import { formatMinorAmount } from "../../lib/operations/money";
import shared from "../workspace/role-pages.module.css";
import styles from "./partner-offer.module.css";
type Offer={id:string;status:string;expiresAt:string;recipientName:string;terms:{shipmentReference:string;partnerName:string;scope:string;amountMinor:number;currency:string;requestedPickup:string;revision:number}};
const date=(value:string)=>new Date(value).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg",dateStyle:"medium",timeStyle:"short"})+" SAST";
export function PartnerOffer(){
 const [offer,setOffer]=useState<Offer|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[name,setName]=useState(""),[note,setNote]=useState(""),[agreed,setAgreed]=useState(false);
 const token=useRef<string|null|undefined>(undefined),lock=useRef(false),submission=useSubmission(),pendingPayload=useRef<Record<string,unknown>|null>(null);
 const [needsConfirmation,setNeedsConfirmation]=useState(false);
 const locked=busy||needsConfirmation;
 async function load(){
  setLoading(true);setError("");
  try{
   const current=token.current;
   const response=await fetch("/api/partner-offer/session",current?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:current})}:{cache:"no-store"});
   const body=await response.json() as Offer&{error?:string};
   if(!response.ok)throw new Error(body.error??"The offer could not be opened.");
   token.current=null;setOffer(body);
  }catch(error){setError(error instanceof Error?error.message:"The offer could not be loaded. Retry your original link.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{
  if(token.current===undefined){const hash=window.location.hash.slice(1);token.current=/^[a-f0-9]{64}$/.test(hash)?hash:null;window.history.replaceState(null,"",window.location.pathname);}
  const timer=window.setTimeout(()=>{void load();},0);
  return()=>window.clearTimeout(timer);
  // Read the fragment once; it never enters a URL request, storage or application log.
 },[]);
 async function respond(decision:"accepted"|"declined",original?:Record<string,unknown>){
  if(!offer||lock.current)return;lock.current=true;setBusy(true);setError("");
  try{
   const payload=original??{offerId:offer.id,decision,name:name.trim(),note:note.trim(),acceptTerms:agreed};
   const intent=submission.prepare(payload);pendingPayload.current??=payload;
   const response=await fetch("/api/partner-offer/response",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":intent.key},body:intent.body});
   const body=await response.json() as {id?:string;status?:string;replayed?:boolean;error?:string;code?:string};
   if(!response.ok){if(response.status<500&&body.code!=="IDEMPOTENCY_CONFLICT"){submission.reset();pendingPayload.current=null;setNeedsConfirmation(false);}throw new Error(body.error??"Your response could not be confirmed. Retry the same response.");}
   if(body.id!==payload.offerId||body.status!==payload.decision||typeof body.replayed!=="boolean")throw new Error("Your response could not be confirmed. Retry the same response.");
   submission.reset();pendingPayload.current=null;setNeedsConfirmation(false);if(offer.id===payload.offerId)setOffer({...offer,status:decision});
  }catch(error){if(submission.hasAttempt())setNeedsConfirmation(true);setError(error instanceof Error?error.message:"The connection could not confirm your response. Retry the same response.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <div data-workspace className={styles.screen}><header className={styles.header}><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents"/></header><main className={styles.main}>
  <header className={shared.heading}><div><h1>Transport appointment offer</h1><p>Review the shipment scope and partner transport cost before responding.</p></div><button type="button" className={shared.secondary} disabled={busy||loading} onClick={()=>void load()}>Refresh offer</button></header>
  {error&&<p className={shared.notice} role="alert">{error}</p>}
  {needsConfirmation&&<div role="status" className={shared.notice}><p>Your earlier response needs confirmation. Retry its original details before making another response.</p><button type="button" className={shared.secondary} disabled={busy} onClick={()=>{const original=pendingPayload.current;if(original)void respond(original.decision as "accepted"|"declined",original);}}>Retry original response</button></div>}
  {loading&&!offer&&<p role="status">Opening your secure offer…</p>}
  {offer&&<section className={shared.panel}><h2>{offer.terms.shipmentReference} · Revision {offer.terms.revision}</h2><dl className={shared.facts}><div><dt>Partner company</dt><dd>{offer.terms.partnerName}</dd></div><div><dt>Issued to</dt><dd>{offer.recipientName}</dd></div><div><dt>Partner transport cost</dt><dd>{formatMinorAmount(offer.terms.amountMinor,offer.terms.currency)}</dd></div><div><dt>Requested pickup</dt><dd>{date(offer.terms.requestedPickup)}</dd></div></dl><h3>Appointment scope</h3><p className={styles.scope}>{offer.terms.scope}</p><p>Respond by {date(offer.expiresAt)}.</p>
   {offer.status==="sent"?<><p className={shared.notice}>Acceptance confirms this offer’s scope and transport cost. Dynamic Solvents will confirm dispatch readiness and provide a separate execution link.</p><label className={shared.field}>Your full name<input value={name} onChange={event=>setName(event.target.value)} required minLength={2} maxLength={160} autoComplete="name" disabled={locked}/></label><label className={shared.field}>Response note (optional)<textarea value={note} onChange={event=>setNote(event.target.value)} maxLength={1000} disabled={locked}/></label><label className={styles.consent}><input type="checkbox" checked={agreed} onChange={event=>setAgreed(event.target.checked)} disabled={locked}/><span>I am authorised to accept this appointment on behalf of {offer.terms.partnerName}, and I accept its scope and transport cost.</span></label><div className={shared.actions}><button className={shared.primary} type="button" disabled={locked||!agreed||name.trim().length<2} onClick={()=>void respond("accepted")}>{busy?"Saving response…":"Accept offer"}</button><button className={shared.secondary} type="button" disabled={locked||name.trim().length<2} onClick={()=>void respond("declined")}>Decline offer</button></div></>:<p className={shared.notice} role="status">{offer.status==="accepted"?"Your acceptance has been recorded. Operations will confirm dispatch instructions separately.":offer.status==="declined"?"Your decline has been recorded. Operations will review the appointment.":"This offer has not yet been sent. Contact operations before responding."}</p>}
  </section>}
 </main></div>;
}

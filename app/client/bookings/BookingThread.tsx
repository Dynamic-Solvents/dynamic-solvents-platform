"use client";
import {FormEvent,useCallback,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {retainSubmission,releaseSubmission} from "../../../lib/operations/submission-navigation";
const validUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
import {BookingAttachments,type BookingAttachment} from "./BookingAttachments";
import styles from "../client-finish.module.css";
type Message={id:string;author:"operations"|"client";body:string;createdAt:string};
type Thread={id:string;version:number;status:string;informationRequested:boolean;messages:Message[];hasOlder:boolean;viewerId:string;attachments?:BookingAttachment[]};
type Intent={key:string;body:string};
const date=(v:string)=>new Date(v).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg",dateStyle:"medium",timeStyle:"short"})+" SAST";
export function BookingThread({bookingId,workspace}:{bookingId:string;workspace:"client"|"operations"}){
 const router=useRouter(),attemptRef=useRef<Intent|null>(null);const [thread,setThread]=useState<Thread|null>(null),[text,setText]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState(""),[uploading,setUploading]=useState(false),[loading,setLoading]=useState(true),[pending,setPending]=useState(false),[uncertain,setUncertain]=useState<Intent|null>(null);const busy=useRef(false);
 const endpoint=`/api/${workspace}/bookings/messages`;
 const storageKey=(viewer:string)=>`dynamic-solvents-booking-message:${viewer}:${workspace}:${bookingId}`;
 const load=useCallback(async(before?:Message)=>{
  setLoading(true);try{const url=new URL(endpoint,window.location.origin);url.searchParams.set("bookingId",bookingId);if(before){url.searchParams.set("before",before.createdAt);url.searchParams.set("beforeId",before.id);}
   const response=await fetch(url,{cache:"no-store"});const result=await response.json() as Thread & {error?:string};if(!response.ok||!validUuid(result.id)||!validUuid(result.viewerId)||!Array.isArray(result.messages))throw new Error(result.error??"Conversation unavailable.");
   setThread(current=>before&&current?{...result,messages:[...result.messages,...current.messages]}:result);setError("");
   if(!before){try{const saved=JSON.parse(sessionStorage.getItem(storageKey(result.viewerId))??"null") as Intent|null;if(saved&&validUuid(saved.key)&&typeof saved.body==="string"){const payload=JSON.parse(saved.body);if(payload.id===bookingId&&typeof payload.body==="string"&&payload.body.length<=2000){attemptRef.current=saved;retainSubmission(attemptRef);setUncertain(saved);setText(payload.body);setNotice("An earlier message needs confirmation. Retry that same message before sending another.");}}}catch{/* In-memory retry remains available. */}}
  }catch(e){setError(e instanceof Error?e.message:"Conversation unavailable.");}finally{setLoading(false);}
 // storageKey is derived only from immutable component props.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[bookingId,endpoint]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer);},[load]);
 useEffect(()=>{const warn=(event:BeforeUnloadEvent)=>{if(attemptRef.current){event.preventDefault();event.returnValue="";}};window.addEventListener("beforeunload",warn);return()=>{window.removeEventListener("beforeunload",warn);releaseSubmission(attemptRef);};},[]);
 async function send(event:FormEvent){event.preventDefault();if(busy.current||uploading||!thread)return;busy.current=true;setPending(true);setNotice("");setError("");
  const attempt=uncertain??{key:crypto.randomUUID(),body:JSON.stringify({id:bookingId,expectedVersion:thread.version,body:text.trim()})};attemptRef.current=attempt;retainSubmission(attemptRef);setUncertain(attempt);
  try{sessionStorage.setItem(storageKey(thread.viewerId),JSON.stringify(attempt));}catch{/* Retain original key in memory. */}
  try{const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":attempt.key},body:attempt.body});const result=await response.json().catch(()=>null) as {id?:string;replayed?:boolean;error?:string;code?:string}|null;
   if(!response.ok){if(response.status>=500||response.status===408||response.status===429||result?.code==="IDEMPOTENCY_CONFLICT")throw new Error("The outcome is uncertain. Retry the original message; it will not be duplicated.");
    setUncertain(null);attemptRef.current=null;releaseSubmission(attemptRef);try{sessionStorage.removeItem(storageKey(thread.viewerId));}catch{};await load();throw new Error(result?.error??"Message was not accepted. Review the current booking.");}
   if(!validUuid(result?.id)||typeof result.replayed!=="boolean")throw new Error("The outcome is uncertain. Retry the original message safely.");
   setUncertain(null);attemptRef.current=null;releaseSubmission(attemptRef);setText("");try{sessionStorage.removeItem(storageKey(thread.viewerId));}catch{};setNotice("Message saved.");await load();router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"The message outcome could not be confirmed. Retry the original message.");}finally{busy.current=false;setPending(false);}
 }
 const canSend=thread&&["submitted","under_review"].includes(thread.status)&&(workspace==="operations"||thread.informationRequested);
 return <section className={styles.requestForm} aria-label="Booking clarification" aria-busy={loading||pending}>
  <h3>{thread?.informationRequested?"Information requested":"Booking conversation"}</h3>
  {error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!thread?<><p>{loading?"Loading conversation…":"Conversation unavailable."}</p><button className={styles.secondary} type="button" disabled={loading} onClick={()=>void load()}>Retry conversation</button></>:<>
   {thread.hasOlder&&<button className={styles.secondary} disabled={loading||pending} type="button" onClick={()=>void load(thread.messages[0])}>Earlier messages</button>}
   {thread.messages.length?<ol style={{paddingInlineStart:20,display:"grid",gap:14}}>{thread.messages.map(m=><li key={m.id}><strong>{m.author==="operations"?"Operations":"Your company"}</strong><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",margin:"4px 0"}}>{m.body}</p><time dateTime={m.createdAt}>{date(m.createdAt)}</time></li>)}</ol>:<p>No clarification messages yet.</p>}
   {canSend||uncertain?<form onSubmit={send}><label>{workspace==="operations"?"Request information from the client":"Your response"}<textarea required minLength={3} maxLength={2000} rows={4} value={text} readOnly={pending||uploading||!!uncertain} onChange={e=>setText(e.target.value)}/></label><p className={styles.hint}>Visible to your company and Dynamic Solvents operations. Include only information needed for this booking.</p><button className={styles.primary} disabled={pending||loading||uploading} type="submit">{pending?"Saving…":uncertain?"Retry original message":workspace==="operations"?"Request information":"Send response"}</button></form>:<p>{["accepted","declined"].includes(thread.status)?"This booking outcome is final. Contact operations about further changes.":"Operations will request any further information here."}</p>}
   <BookingAttachments viewerId={thread.viewerId} bookingId={bookingId} version={thread.version} workspace={workspace} canUpload={!!canSend&&!!thread.informationRequested&&!uncertain} attachments={thread.attachments??[]} onChanged={()=>load()} disabled={pending||!!uncertain} onBusyChange={setUploading}/>
  </>}
 </section>;
}

export function BookingThreadDisclosure({bookingId,workspace,informationRequested=false}:{bookingId:string;workspace:"client"|"operations";informationRequested?:boolean}){
 const [opened,setOpened]=useState(false);return <details style={{width:"100%"}} onToggle={event=>{if(event.currentTarget.open)setOpened(true);}}><summary>{informationRequested?"Respond to information request":"Booking conversation & instructions"}</summary>{opened&&<BookingThread bookingId={bookingId} workspace={workspace}/>}</details>;
}

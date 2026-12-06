"use client";
import { useCallback,useEffect,useState } from "react";
import styles from "./enquiries.module.css";
import type { HistoryCursor } from "../../../lib/operations/staff-history";
type Event={id:string|number;actor_membership_id:string;actor_display_name?:string;action:string;note:string|null;created_at:string};
export function EnquiryHistory({enquiryId,memberName}:{enquiryId:string;memberName:(id:string|null)=>string}){
 const [events,setEvents]=useState<Event[]>([]),[cursor,setCursor]=useState<HistoryCursor|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState("");
 const load=useCallback(async(before?:HistoryCursor)=>{setLoading(true);setError("");try{const params=new URLSearchParams({kind:"enquiry_history",parentId:enquiryId});if(before)params.set("cursor",JSON.stringify(before));const response=await fetch(`/api/operations/history?${params}`,{cache:"no-store"});const result=await response.json() as {items:Event[];nextCursor:HistoryCursor|null;error?:string};if(!response.ok)throw new Error(result.error??"Could not load history.");setEvents(old=>before?[...old,...result.items]:result.items);setCursor(result.nextCursor);}catch(e){setError(e instanceof Error?e.message:"Could not load history.");}finally{setLoading(false);}},[enquiryId]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer);},[load]);
 return <section className={styles.history} aria-label="Enquiry history"><h3>History</h3>{error&&<p role="alert">{error} <button onClick={()=>void load(cursor??undefined)}>Retry history</button></p>}{events.length?<ol>{events.map(event=><li key={event.id}><time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString("en-ZA")}</time><span>{event.actor_display_name??memberName(event.actor_membership_id)} · {event.action.replaceAll("_"," ")}{event.note&&<> — {event.note}</>}</span></li>)}</ol>:!loading&&!error&&<p>No changes recorded yet.</p>}{loading&&<p role="status">Loading history…</p>}{cursor&&<button disabled={loading} onClick={()=>void load(cursor)}>Load older history</button>}</section>;
}

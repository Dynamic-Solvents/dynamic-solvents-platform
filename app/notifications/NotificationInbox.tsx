"use client";
import Link from "next/link";
import { useCallback,useEffect,useRef,useState } from "react";
import { ArrowClockwise,Bell,Check,ClipboardText,FileText,Truck } from "@phosphor-icons/react";
import type { NotificationKind } from "../../lib/profile/notification-scope";
import { inboxResponse,type InboxItem,type InboxResponse,notificationDestination } from "../../lib/profile/notifications";
import styles from "./notifications.module.css";
const date=(value:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat("en-ZA",{timeZone:"Africa/Johannesburg",...options}).format(new Date(value));
export function NotificationInbox({workspace}:{workspace:NotificationKind}) {
 const [items,setItems]=useState<InboxItem[]>([]),[unread,setUnread]=useState(0),[hasMore,setHasMore]=useState(false),[filter,setFilter]=useState(false),[loaded,setLoaded]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[marking,setMarking]=useState<string|null>(null),[notice,setNotice]=useState("");
 const cursor=useRef<InboxItem|null>(null),controller=useRef<AbortController|null>(null),locked=useRef(false),mounted=useRef(true);
 const endpoint=`/api/workspace/notifications?workspace=${workspace}`;
 const load=useCallback(async(reset:boolean,unreadOnly:boolean)=>{
  controller.current?.abort();const request=new AbortController();controller.current=request;
  setLoading(true);setError("");setNotice("");
  const query=new URLSearchParams({workspace,unread:String(unreadOnly)});
  if(!reset&&cursor.current){query.set("before",cursor.current.occurredAt);query.set("beforeKey",cursor.current.key);}
  try {
   const response=await fetch(`/api/workspace/notifications?${query}`,{cache:"no-store",signal:request.signal});
   const body:unknown=await response.json();if(!response.ok)throw new Error("Notifications could not be refreshed. Try again.");
   const data:InboxResponse=inboxResponse(body,workspace);
   if(request.signal.aborted||!mounted.current)return;
   setItems(previous=>reset?data.items:[...previous,...data.items.filter(item=>!previous.some(existing=>existing.key===item.key))]);
   cursor.current=data.items.at(-1)??(reset?null:cursor.current);setUnread(data.unreadCount);setHasMore(data.hasMore);setLoaded(true);
  }catch(error){if(!request.signal.aborted&&mounted.current)setError(error instanceof Error?error.message:"Notifications are unavailable. Try again.");}
  finally{if(!request.signal.aborted&&mounted.current)setLoading(false);}
 },[workspace]);
 useEffect(()=>{mounted.current=true;cursor.current=null;const timer=window.setTimeout(()=>{void load(true,false);},0);return()=>{window.clearTimeout(timer);mounted.current=false;controller.current?.abort();};},[load]);
 async function markRead(item:InboxItem) {
  if(locked.current||loading||item.readAt)return;locked.current=true;setMarking(item.key);setError("");setNotice("");
  try {
   const response=await fetch(endpoint,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:item.key})});
   const body=await response.json() as {key?:unknown;readAt?:unknown};
   if(!response.ok||body.key!==item.key||typeof body.readAt!=="string"||!Number.isFinite(Date.parse(body.readAt)))throw new Error("Read status could not be confirmed. Retry this item; repeating it is safe.");
   if(!mounted.current)return;
   setItems(previous=>filter?previous.filter(existing=>existing.key!==item.key):previous.map(existing=>existing.key===item.key?{...existing,readAt:body.readAt as string}:existing));
   window.dispatchEvent(new Event("workspace-inbox-changed"));setUnread(previous=>Math.max(0,previous-1));setNotice("Marked as read. No operational action was taken.");
  }catch(error){if(mounted.current)setError(error instanceof Error?error.message:"Read status could not be confirmed. Retry the same item.");}
  finally{locked.current=false;if(mounted.current)setMarking(null);}
 }
 function select(unreadOnly:boolean){if(loading||marking||filter===unreadOnly)return;setFilter(unreadOnly);setLoaded(false);setItems([]);cursor.current=null;void load(true,unreadOnly);}
 return <section aria-label="Notification inbox" className={styles.inbox}>
  <div className={styles.toolbar}><div className={styles.filters} role="group" aria-label="Filter notifications"><button type="button" aria-pressed={!filter} disabled={loading||!!marking} onClick={()=>select(false)}>All</button><button type="button" aria-pressed={filter} disabled={loading||!!marking} onClick={()=>select(true)}>Unread</button></div><button type="button" className={styles.refresh} disabled={loading||!!marking} onClick={()=>void load(true,filter)}><ArrowClockwise aria-hidden="true"/>Refresh</button></div>
  <p className={styles.window}>{loaded?`${unread} unread · `:""}Last 90 days · Times shown in South Africa time</p>
  {error&&<div className={styles.error} role="alert">{error}<button type="button" disabled={loading||!!marking} onClick={()=>void load(true,filter)}>Retry refresh</button></div>}
  <p role="status" className={styles.live}>{notice}</p>
  {loading&&<p role="status">{loaded?"Refreshing notifications…":"Loading notifications…"}</p>}
  <div aria-busy={loading}>
   {items.map((item,index)=>{
    const day=date(item.occurredAt,{year:"numeric",month:"long",day:"numeric"}),showDay=index===0||day!==date(items[index-1].occurredAt,{year:"numeric",month:"long",day:"numeric"});
    const category=item.key.startsWith("driver-")?"Assignment":item.key.includes("booking:")?"Booking":item.key.startsWith("client-document:")?"Document":"Update";
    const Icon=category==="Assignment"?Truck:category==="Booking"?ClipboardText:category==="Document"?FileText:Bell;
    return <div key={item.key}>{showDay&&<h2 className={styles.day}>{day}</h2>}<article className={styles.card} data-unread={!item.readAt}><span className={styles.icon}><Icon aria-hidden="true"/></span><div className={styles.content}><span className={styles.category}>{category}</span><h3>{item.title}</h3><time dateTime={item.occurredAt}>{date(item.occurredAt,{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})} SAST</time></div><div className={styles.cardActions}><span className={styles.state}>{item.readAt?<><Check aria-hidden="true"/>Read</>:"Unread"}</span><div><Link href={notificationDestination(item.href,workspace)}>View details<span className={styles.srOnly}>: {item.title}</span></Link>{!item.readAt&&<button type="button" onClick={()=>void markRead(item)} disabled={loading||!!marking} aria-label={`Mark as read: ${item.title}`}><Check aria-hidden="true"/>{marking===item.key?"Saving…":"Mark as read"}</button>}</div></div></article></div>;
   })}
   {loaded&&!loading&&!items.length&&<div className={styles.empty}><Bell aria-hidden="true"/><h2>{filter?"You’re all caught up":"No notifications yet"}</h2><p>{filter?"There are no unread updates in the last 90 days.":"Updates will appear here when there is something to review."}</p></div>}
  </div>
  {loaded&&hasMore&&<button className={styles.more} type="button" disabled={loading||!!marking} onClick={()=>void load(false,filter)}>Load more</button>}
 </section>;
}

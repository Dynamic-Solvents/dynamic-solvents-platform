'use client';
import Link from 'next/link';
import { useEffect,useRef,useState } from 'react';
import styles from './workspace.module.css';
type Result={label:string;detail:string;href:string};
export function WorkspaceSearch({workspace}:{workspace:'staff'|'client'|'driver'}){
 const [q,setQ]=useState(''),[result,setResult]=useState<Result[]>([]),[state,setState]=useState('');const search=useRef<HTMLInputElement>(null);
 useEffect(()=>{const controller=new AbortController();const timer=window.setTimeout(()=>{
  if(q.trim().length<2){setResult([]);setState('');return;}setState('Searching…');
  void fetch(`/api/workspace/search?workspace=${workspace}&q=${encodeURIComponent(q)}`,{cache:'no-store',signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error();const body=await response.json() as {results:Result[]};if(!controller.signal.aborted){setResult(body.results);setState(body.results.length?'':'No matching shipments.');}}).catch(()=>{if(!controller.signal.aborted){setResult([]);setState('Search unavailable. Try again.');}});
 },250);return()=>{controller.abort();window.clearTimeout(timer);};},[q,workspace]);
 return <div className={styles.searchBox} onKeyDown={event=>{if(event.key==='Escape'){setQ('');search.current?.focus();}}}><label className={styles.searchLabel}>Search your workspace<input ref={search} type="search" value={q} onChange={event=>setQ(event.target.value)} maxLength={80} placeholder={workspace==='driver'?'Search assignments…':'Search shipments…'} aria-describedby="workspace-search-status"/></label>{q.trim().length>=2&&<div className={styles.searchResults}><p id="workspace-search-status" role="status">{state||'Matching shipments'}</p><ul>{result.map((item,index)=><li key={item.href+index}><Link href={item.href} onClick={()=>setQ('')}><strong>{item.label}</strong>{item.detail&&<small>{item.detail}</small>}</Link></li>)}</ul></div>}</div>;
}
export function WorkspaceAttention({workspace}:{workspace:'staff'|'client'|'driver'}){
 const [counts,setCounts]=useState<{unread:number;critical:number}|null>(null);
 useEffect(()=>{let active=true;const controller=new AbortController();const refresh=()=>{void fetch(`/api/workspace/notifications?workspace=${workspace}&mode=summary`,{cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok)throw new Error();const b=await r.json() as {unread:number;critical:number};if(active&&Number.isSafeInteger(b.unread)&&Number.isSafeInteger(b.critical))setCounts(b);}).catch(()=>{if(active)setCounts(null);});};refresh();const timer=window.setInterval(refresh,60000);window.addEventListener('workspace-inbox-changed',refresh);return()=>{active=false;controller.abort();window.clearInterval(timer);window.removeEventListener('workspace-inbox-changed',refresh);};},[workspace]);
 return <>{counts&&counts.unread>0&&<span className={styles.unread} aria-label={`${counts.unread} unread notifications`}>{counts.unread>99?'99+':counts.unread}</span>}{workspace==='staff'&&!!counts?.critical&&<Link href="/operations/notifications" className={styles.urgent}>{counts.critical} critical {counts.critical===1?'alert':'alerts'}</Link>}</>;
}

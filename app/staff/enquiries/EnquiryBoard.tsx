"use client";
import { useActionState,useEffect,useState } from "react";
import Link from "next/link";
import { Button,DetailPanel,Lanes,NavStrip,RankedList,StateBlock } from "../../ds";
import { describeMail,emailFailed,enquiryLevel,missingOwner,type EnquiryItem } from "./model";
import type { ReplyResult } from "./actions";

type Action=(previous:ReplyResult|null,form:FormData)=>Promise<ReplyResult>;
const dt=new Intl.DateTimeFormat("en-ZA",{timeZone:"Africa/Johannesburg",dateStyle:"medium",timeStyle:"short"});
const when=(time:string)=>Number.isFinite(Date.parse(time))?`${dt.format(new Date(time))} SAST`:"Unknown";
const stageNames=["No owner","Awaiting first reply","Replied"];
const steps=["All open","Mine & backup","Quotes","Contact","Replied"] as const;
function ConfirmReply({id,action}:{id:string;action:Action}){
  const [state,submit,pending]=useActionState(action,null);
  return <form action={submit} className="sw-action">
    <input type="hidden" name="enquiry" value={id}/>
    <label><input type="checkbox" required name="confirmed" value="yes"/> I sent the first reply to the customer.</label>
    <Button type="submit" disabled={pending||state?.ok}>{pending?"Recording…":"Record first reply"}</Button>
    {state&&<p role={state.ok?"status":"alert"}>{state.message}</p>}
  </form>;
}
export function EnquiryBoard({rows,initialNow,staffId,action,more=false,page=1,preview=false}:{
  rows:readonly EnquiryItem[];initialNow:number;staffId:string;action?:Action;more?:boolean;page?:number;preview?:boolean;
}){
  const [now,setNow]=useState(initialNow),[selected,setSelected]=useState<string>(),[filter,setFilter]=useState<typeof steps[number]>("All open");
  useEffect(()=>{if(preview)return;const timer=window.setInterval(()=>setNow(Date.now()),60_000);return()=>window.clearInterval(timer);},[preview]);
  const open=rows.filter(r=>r.stage!=="replied");
  const filtered=(filter==="Replied"?rows.filter(r=>r.stage==="replied"):open.filter(r=>
    filter==="All open"||(filter==="Mine & backup"&&(r.owner_id===staffId||r.backup_id===staffId))||
    (filter==="Quotes"&&r.kind==="quote")||(filter==="Contact"&&r.kind==="contact")
  )).sort((a,b)=>Number(emailFailed(b))-Number(emailFailed(a))||b.escalation_level-a.escalation_level||
     Number(missingOwner(b))-Number(missingOwner(a))||Date.parse(a.first_reply_due_at)-Date.parse(b.first_reply_due_at));
  const active=filtered.find(x=>x.id===selected)??filtered[0];
  return <div className="sw-board">
    <NavStrip eyebrow={when(new Date(now).toISOString())} title="Enquiries" counts={[
      {label:"Open on this page",value:open.length},
      {label:"No owner or backup",value:open.filter(missingOwner).length,tone:"high"},
      {label:"Delivery failed",value:open.filter(emailFailed).length,tone:"critical"},
    ]}/>
    {(more||page>1)&&<nav aria-label="Enquiry pages" className="sw-page-nav">
      {page>1&&<a className="sw-text-link" href={`?page=${page-1}`}>Previous page</a>}
      <span>Page {page}</span>{more&&<a className="sw-text-link" href={`?page=${page+1}`}>Next page</a>}
    </nav>}
    {!!filtered.length&&<Lanes title="Reply queue by stage" description="The first reply, not automated confirmation, stops escalation."
      ticks={[{label:"Under 15m",column:1},{label:"15–30m",column:5},{label:"30m or more",column:9}]}
      selectedId={active?.id} onSelect={setSelected}
      lanes={stageNames.map(name=>({id:name,name,entries:filtered.filter(item=>enquiryLevel(item,now).stage===name).map(item=>{
        const age=Math.max(0,Math.floor((now-Date.parse(item.created_at))/60_000));
        return {id:item.id,label:item.subject,status:enquiryLevel(item,now).tone,time:`${age}m since receipt`,
          column:age<15?1:age<30?5:9,span:4};
      })}))}/>}
    <div className="sw-split">
      <RankedList title="Reply · ranked by risk" selectedId={active?.id} onSelect={setSelected}
        controls={<div role="group" aria-label="Enquiry filter" className="sw-filters">{steps.map(x=><Button key={x} variant="secondary"
          aria-pressed={filter===x} onClick={()=>setFilter(x)}>{x}</Button>)}</div>}
        items={filtered.map(row=>({id:row.id,title:row.subject,status:emailFailed(row)?"critical":enquiryLevel(row,now).tone,
          description:`${row.kind==="quote"?"Quote":"Contact"} · Owner: ${row.owner??"missing"} · Backup: ${row.backup??"missing"}`,
          detail:emailFailed(row)?"Email failed":enquiryLevel(row,now).label}))}
        empty={<StateBlock state="empty" title="No enquiries in this view"
          description="Contact and quote requests first land here, even if their email cannot be sent."/>}/>
      {active&&<DetailPanel title={active.subject} reference={active.kind==="quote"?"Quote request":"Contact enquiry"}
        status={{status:enquiryLevel(active,now).tone,detail:enquiryLevel(active,now).label}}>
        {missingOwner(active)&&<p className="sw-notice">Unassigned. A valid owner and backup are required before escalation can start.</p>}
        <dl className="sw-facts">
          <div><dt>Owner</dt><dd>{active.owner??"Not assigned"}</dd></div>
          <div><dt>Backup</dt><dd>{active.backup??"Not assigned"}</dd></div>
          <div><dt>First reply due</dt><dd>{when(active.first_reply_due_at)}</dd></div>
          <div><dt>Backup step</dt><dd>{when(active.backup_due_at)}</dd></div>
          <div><dt>Duty director step</dt><dd>{when(active.director_due_at)}</dd></div>
          <div><dt>Escalation email</dt><dd>{describeMail(active.delivery)}</dd></div>
          <div><dt>Team notice</dt><dd>{describeMail(active.mail?.team)}</dd></div>
          <div><dt>Customer confirmation</dt><dd>{describeMail(active.mail?.customer)}</dd></div>
        </dl>
        {emailFailed(active)&&<p className="sw-notice">Email delivery needs attention. The enquiry stays in this board until a person records a first reply.</p>}
        <Link className="sw-text-link" href={`/operations/enquiries?id=${active.id}`}>Open enquiry record and contact details</Link>
        {action&&active.stage==="open"&&!missingOwner(active)&&<ConfirmReply key={active.id} id={active.id} action={action}/>}
      </DetailPanel>}
    </div>
  </div>;
}

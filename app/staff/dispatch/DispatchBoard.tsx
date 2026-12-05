"use client";

import { useActionState,useState } from "react";
import { Button,Checklist,DetailPanel,Lanes,NavStrip,RankedList,StateBlock } from "../../ds";
import { dispatchBlockers,dispatchIntent,type DispatchCard } from "../../../lib/operations/dispatch";
import type { DispatchAction } from "./actions";

type Submit=(old:DispatchAction|null,body:FormData)=>Promise<DispatchAction>;
const title=(m:DispatchCard)=>`${m.job_number} M${m.sequence_number}`;
const status=(m:DispatchCard)=>m.status==="dispatched"?"dispatched":dispatchBlockers(m).length?"high":"ready";

function Approval({card,intent,action}:{card:DispatchCard;intent:"mark_ready"|"dispatch";action:Submit}){
  const [state,formAction,pending]=useActionState(action,null);
  return <form action={formAction} className="sw-action">
    <input name="movement" value={card.id} type="hidden"/><input name="intent" value={intent} type="hidden"/>
    <input name="movementVersion" value={card.movement_version} type="hidden"/>
    <input name="jobVersion" value={card.job_version} type="hidden"/>
    <Button type="submit" disabled={pending||state?.ok}>{pending?"Saving…":intent==="dispatch"?"Dispatch movement":"Sign off readiness"}</Button>
    {state&&<p role={state.ok?"status":"alert"}>{state.message}</p>}
  </form>;
}
export function DispatchBoard({cards,role,level,action,page=1,more=false}:{
  cards:readonly DispatchCard[];role:string;level:string;action?:Submit;page?:number;more?:boolean;
}){
  const [selected,setSelected]=useState<string>();
  const sorted=[...cards].sort((a,b)=>Number(a.status==="dispatched")-Number(b.status==="dispatched")||
    dispatchBlockers(b).length-dispatchBlockers(a).length||title(a).localeCompare(title(b)));
  const active=sorted.find(m=>m.id===selected)??sorted[0];
  const intent=active?dispatchIntent(active,role,level):null;
  const vehicles=[...new Set(sorted.map(m=>m.vehicle_reference??"Unassigned"))];
  return <div className="sw-board">
    <NavStrip eyebrow="Staff workspace" title="Dispatch & fleet" counts={[
      {label:"Movements",value:cards.length},
      {label:"Blocked",value:cards.filter(m=>m.status!=="dispatched"&&dispatchBlockers(m).length).length,tone:"high"},
      {label:"No vehicle",value:cards.filter(m=>!m.readiness?.assigned).length,tone:"critical"},
    ]}/>
    {(page>1||more)&&<nav className="sw-page-nav" aria-label="Dispatch queue pages">
      {page>1&&<a className="sw-text-link" href={`?page=${page-1}`}>Previous page</a>}
      <span>Page {page} · Counts reflect these movements only</span>
      {more&&<a className="sw-text-link" href={`?page=${page+1}`}>Next page</a>}
    </nav>}
    {!!cards.length&&<Lanes title="Fleet by vehicle" description="Deadlines and driver positions are not guessed from assignments." ticks={[]}
      lanes={vehicles.map(name=>({id:name,name,entries:sorted.filter(c=>(c.vehicle_reference??"Unassigned")===name)
        .map((m,i)=>({id:m.id,label:title(m),status:status(m),time:m.status==="dispatched"?"On the road":"Awaiting dispatch",column:1+i%4*3,span:3}))}))}
      selectedId={active?.id} onSelect={setSelected}/>}
    <div className="sw-split">
      <RankedList title="Dispatch decisions" items={sorted.map(m=>({id:m.id,title:title(m),status:status(m),
        description:`Owner: ${m.owner??"missing"} · Backup: ${m.backup??"missing"}`}))} selectedId={active?.id} onSelect={setSelected}
        empty={<StateBlock state="empty" title="No movements" description="Planned, ready and dispatched movements appear here."/>}/>
      {active&&<DetailPanel title={title(active)} reference={active.vehicle_reference??"Unassigned vehicle"} status={{status:status(active)}}>
        <dl className="sw-facts"><div><dt>Owner</dt><dd>{active.owner??"Not assigned"}</dd></div>
          <div><dt>Backup</dt><dd>{active.backup??"Not assigned"}</dd></div></dl>
        {active.status!=="dispatched"&&dispatchBlockers(active).length>0
          ? <Checklist title="Before this truck can roll" items={dispatchBlockers(active).map(label=>({label,state:"blocked"}))}/>
          : <p>{active.status==="dispatched"?"Dispatched.":"All dispatch requirements are met."}</p>}
        {intent&&action&&<Approval key={`${active.id}:${active.movement_version}`} card={active} intent={intent} action={action}/>}
        {!intent&&active.status!=="dispatched"&&<p>Dispatch stays locked until requirements are met and an authorised person signs off.</p>}
      </DetailPanel>}
    </div>
  </div>;
}

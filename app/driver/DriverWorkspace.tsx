"use client";

import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import { Button,Block,StateBlock } from "../ds";
import { DRIVER_TASK_PATH,validSecret,type DriverKind } from "../../lib/operations/driver-input";
import { openDriverQueue,syncDriverReports,usableTask,validatedProof,type DriverQueue,type DriverTask,type SavedReport } from "./offline/queue";

const label:Record<DriverKind,string>={acknowledge:"Acknowledge job",arrived:"Arrived at a stop",collected:"Collected",
  problem:"Report a problem",reefer_check:"Record temperature",completion:"Save proof of delivery"};
const onlineText="Saved on this phone. We’ll send it when you reconnect.";
const failedText="Not sent yet. Your proof stays on this phone. Retry or contact operations.";

function reportTask(raw:unknown):raw is DriverTask{
  if(!raw||typeof raw!=="object")return false;
  const v=raw as Partial<DriverTask>;
  return typeof v.grantId==="string"&&typeof v.expiresAt==="string"&&typeof v.reference==="string"&&
    Array.isArray(v.stops)&&Array.isArray(v.reports);
}
async function loadTask(token?:string):Promise<{task?:DriverTask;blocked?:boolean}>{
  if(token){
    const redeemed=await fetch("/api/driver/session",{method:"POST",credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(20_000),
      headers:{"content-type":"application/json"},body:JSON.stringify({token})});
    if(!redeemed.ok) return {blocked:redeemed.status<500};
  }
  const response=await fetch("/api/driver/task",{credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(20_000)});
  if(!response.ok) return {blocked:response.status<500};
  const raw:unknown=await response.json();
  if(!reportTask(raw)||!usableTask(raw)) return {blocked:true};
  return {task:raw};
}

export function DriverWorkspace({initialTask,previewOffline=false}:{initialTask?:DriverTask;previewOffline?:boolean}){
  const [task,setTask]=useState<DriverTask|undefined>(initialTask);
  const [online,setOnline]=useState(!previewOffline);
  const [loading,setLoading]=useState(!initialTask);
  const [problem,setProblem]=useState("");
  const [pending,setPending]=useState(0);
  const [kind,setKind]=useState<DriverKind>("completion");
  const [busy,setBusy]=useState(false);
  const db=useRef<DriverQueue|null>(null),current=useRef<DriverTask|undefined>(undefined),syncing=useRef(false),writing=useRef(false);
  const preview=Boolean(initialTask);
  const issued=useRef<{token?:string;invalid:boolean;request?:ReturnType<typeof loadTask>}|null>(null);

  const sync=useCallback(async()=>{
    const q=db.current,t=current.current;
    if(!q||!usableTask(t)||syncing.current||!navigator.onLine)return;
    syncing.current=true;
    try{
      const result=await syncDriverReports(q,t);
      setPending((await q.get(t.grantId)).length);
      if(result.blocked){
        if(result.auth){await q.removeTask();current.current=undefined;setTask(undefined);setProblem("Access expired or changed. Pending proof is still on this phone.");}
        else setProblem(failedText);
      }else{
        setProblem("");
        const response=await loadTask();
        if(response.blocked||response.task&&response.task.grantId!==t.grantId){
          await q.removeTask();current.current=undefined;setTask(undefined);
          setProblem("Access expired or changed. Pending proof is still on this phone.");
        }else if(response.task){
          await q.cacheTask(response.task);current.current=response.task;setTask(response.task);
        }
      }
    }catch{setProblem(failedText);}
    finally{syncing.current=false;}
  },[]);

  useEffect(()=>{
    if(preview)return;
    let active=true;
    // Read only the issued fragment once. Neither the token nor a session secret is stored.
    if(!issued.current){
      const value=location.hash.startsWith("#access=")?location.hash.slice(8):location.hash.slice(1);
      issued.current={token:validSecret(value)?value:undefined,invalid:Boolean(location.hash)&&!validSecret(value)};
      if(location.hash)history.replaceState(null,"",DRIVER_TASK_PATH);
    }
    const link=issued.current,raw=link.token,invalidHash=link.invalid;
    const reset=()=>{setOnline(navigator.onLine);void sync();};
    addEventListener("online",reset);addEventListener("offline",reset);
    const tick=window.setInterval(()=>{
      const t=current.current;
      if(t&&!usableTask(t)){
        current.current=undefined;setTask(undefined);void db.current?.removeTask().catch(()=>{});
        setProblem("Access expired. Ask operations for an updated link. Pending proof has not been deleted.");
      }else if(navigator.onLine)void sync();
    },30_000);
    void (async()=>{
      try{
        const q=await openDriverQueue();
        if(!active){q.close();return;}
        setOnline(navigator.onLine);
        db.current=q;
        if(raw||invalidHash)await q.removeTask();
        const cached=raw||invalidHash?undefined:await q.readTask();
        let result:{task?:DriverTask;blocked?:boolean}={};
        if(navigator.onLine&&!invalidHash)try{
          // React re-mounts may wait for the same one-time redemption, not redeem twice.
          result=await (link.request??=loadTask(raw));
          link.token=undefined;
        }catch{setOnline(false);}
        if(!active)return;
        if(result.blocked||invalidHash){await q.removeTask();setProblem("This link is expired or unavailable. Ask operations for a new link.");return;}
        const t=result.task??cached;
        if(!usableTask(t)){await q.removeTask();setProblem("Open the issued movement link while online first.");return;}
        if(result.task)await q.cacheTask(t);
        current.current=t;setTask(t);setPending((await q.get(t.grantId)).length);
        void sync();
      }catch{if(active)setProblem("Local storage is unavailable. Use a regular browser tab before saving proof.");}
      finally{if(active)setLoading(false);}
    })();
    if("serviceWorker" in navigator&&navigator.onLine){
      void navigator.serviceWorker.register("/driver/offline/worker",{scope:DRIVER_TASK_PATH}).then(async()=>{
        const registration=await navigator.serviceWorker.ready;
        registration.active?.postMessage({type:"DRIVER_SHELL_ASSETS",urls:performance.getEntriesByType("resource").map(x=>x.name)});
      }).catch(()=>{});
    }
    return ()=>{active=false;clearInterval(tick);removeEventListener("online",reset);removeEventListener("offline",reset);db.current?.close();db.current=null;};
  },[preview,sync]);

  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const t=current.current,q=db.current;
    if(writing.current||!q||!usableTask(t))return;
    const form=event.currentTarget;const data=new FormData(form);
    writing.current=true;setBusy(true);
    try{
      const note=String(data.get("note")??"").trim();
      const stop=String(data.get("stop")??"");
      const receiver=String(data.get("receiver")??"").trim();
      if((activeKind==="arrived"||activeKind==="collected")&&!t.stops.some(s=>s.id===stop))throw new Error("Select a stop from the assignment.");
      if(activeKind==="problem"&&!note)throw new Error("Describe the problem.");
      let temp:{temperature?:number;unit?:"C"|"F"}={};
      if(activeKind==="reefer_check"){
        const temperature=Number(data.get("temperature")),unit=data.get("unit");
        if(!String(data.get("temperature")??"").trim()||!Number.isFinite(temperature)||temperature< -100||temperature>200||(unit!=="C"&&unit!=="F"))throw new Error("Enter a temperature and unit.");
        temp={temperature,unit};
      }
      let proof:SavedReport["proof"];
      if(activeKind==="completion"){
        const file=data.get("proof");
        if(!(file instanceof File)||!receiver)throw new Error("Add a proof file and the receiver’s name.");
        proof=await validatedProof(file);
      }
      const item:SavedReport={id:crypto.randomUUID(),grantId:t.grantId,kind:activeKind,occurredAt:new Date().toISOString(),
        note:receiver?`Received by: ${receiver}\n${note}`:note, ...(stop?{stopId:stop}:{}),...temp,proof};
      if(item.note.length>1000)throw new Error("The note exceeds 1,000 characters.");
      await q.add(item);setPending((await q.get(t.grantId)).length);
      form.reset();setProblem(navigator.onLine?"":onlineText);
      void sync();
    }catch(e){setProblem(e instanceof Error?e.message:"Could not save. Your form has not been cleared.");}
    finally{writing.current=false;setBusy(false);}
  }

  const effectivePending=pending+(previewOffline?1:0);
  const options=Object.entries(label).filter(([id])=>task?.movementStatus==="dispatched"||id==="acknowledge"||id==="problem");
  const activeKind = options.some(([id])=>id===kind)?kind:"acknowledge";
  return <main className="ds-surface dw-root">
    <header className="dw-top"><strong>Dynamic Solvents · Driver</strong><span data-offline={!online}>{online?"Online":"No signal"}</span></header>
    {(effectivePending>0||!online)&&<p role="status" className="dw-offline">{effectivePending?onlineText:"No signal. Proof can be saved when an assignment is available offline."}</p>}
    {problem&&<p role="alert" className="dw-offline">{problem}</p>}
    {loading?<StateBlock state="loading" title="Opening movement" description="Checking your issued access."/>
      :!task?<StateBlock state="empty" title="No active movement" description="Use the link provided by operations. Pending proof isn’t deleted when access expires."/>
      :<>
      <Block variant="navy"><p className="ds-eyebrow">{task.reference} · {task.vehicle}</p><h1>Collect, then deliver.</h1>
        <p>Assigned to {task.assignee}. Progress is received first, then reviewed by operations.</p>
      </Block>
      <Block title="Your stops"><ol className="dw-stops">{task.stops.map(s=><li key={s.id}>
        <small>{s.type}</small><strong>{s.name}</strong><span>{s.address}</span></li>)}</ol>
        {task.instructions&&<p>{task.instructions}</p>}
        {task.operationsContact&&<p>Operations: {task.operationsContact}</p>}
      </Block>
      <Block title="Record progress">
        <form className="dw-form" onSubmit={save}>
          <label>Update<select value={activeKind} onChange={e=>setKind(e.target.value as DriverKind)}>
            {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          {(activeKind==="arrived"||activeKind==="collected")&&<label>Stop<select name="stop" required>
            <option value="">Select a stop</option>{task.stops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
          </select></label>}
          {activeKind==="reefer_check"&&<div className="dw-fields">
            <label>Temperature<input type="number" step="0.1" name="temperature" required/></label>
            <label>Unit<select name="unit"><option value="C">Celsius</option><option value="F">Fahrenheit</option></select></label>
          </div>}
          {activeKind==="completion"&&<><label>Delivery note or photo<input name="proof" type="file" accept="image/jpeg,image/png,application/pdf" required/>
            <small>JPEG, PNG or PDF, up to 2 MB.</small></label>
            <label>Receiver’s name<input name="receiver" autoComplete="off" maxLength={140} required/></label></>}
          <label>{activeKind==="problem"?"What happened?":"Note (optional)"}<textarea name="note" required={activeKind==="problem"} maxLength={815}/></label>
          <Button type="submit" disabled={busy||preview}>{busy?"Saving…":activeKind==="completion"?"Save proof · Delivered":"Save progress"}</Button>
        </form>
      </Block>
      <Block title="Waiting to send"><p>{effectivePending} report{effectivePending===1?"":"s"} saved on this phone.</p>
        {online&&effectivePending>0&&!preview&&<Button variant="secondary" onClick={()=>void sync()}>Retry sending</Button>}
        {task.reports.length>0&&<ul>{task.reports.map(r=><li key={r.id}>{label[r.kind]}: {r.review==="verified"?"Verified":r.review==="rejected"?"Needs attention":"Received for review"}</li>)}</ul>}
      </Block></>}
  </main>;
}

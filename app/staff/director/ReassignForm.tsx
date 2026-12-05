"use client";
import { useActionState } from "react";
import { Button } from "../../ds";
import type { Candidate,DirectorItem } from "../../../lib/operations/director";
import type { ReassignResult } from "./actions";

export type ReassignAction=(previous:ReassignResult|null,form:FormData)=>Promise<ReassignResult>;
export function ReassignForm({item,staff,action}:{item:DirectorItem;staff:readonly Candidate[];action:ReassignAction}){
  const [state,submit,pending]=useActionState(action,null);
  return <form aria-label="Reassign owner and backup" action={submit} className="dv-reassign">
    <input type="hidden" name="item" value={item.id}/><input type="hidden" name="kind" value={item.kind}/>
    <input type="hidden" name="oldOwner" value={item.owner_id??""}/><input type="hidden" name="oldBackup" value={item.backup_id??""}/>
    <p>{item.kind==="alert"?"The alert uses the linked job’s owners. Reassignment updates that job.":"Escalation timers stay as recorded."}</p>
    <div>
      <label>Owner<select required name="owner" defaultValue={item.owner?item.owner_id??"":""}><option value="" disabled>Choose owner</option>
        {staff.map(a=><option key={a.id} value={a.id}>{a.display_name}</option>)}</select></label>
      <label>Backup<select required name="backup" defaultValue={item.backup?item.backup_id??"":""}><option value="" disabled>Choose backup</option>
        {staff.map(a=><option key={a.id} value={a.id}>{a.display_name}</option>)}</select></label>
    </div>
    <Button type="submit" disabled={pending||staff.length<2}>{pending?"Saving…":"Reassign"}</Button>
    {state&&<p role={state.ok?"status":"alert"}>{state.message}</p>}
  </form>;
}

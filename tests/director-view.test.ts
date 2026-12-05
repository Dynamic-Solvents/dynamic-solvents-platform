import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { DirectorBoard } from "../app/staff/director/DirectorBoard";
import { directorAccess,directorBoard,directorLane,reassignCommand,type DirectorItem } from "../lib/operations/director";

const base:DirectorItem={id:randomUUID(),kind:"enquiry",title:"Synthetic urgent quote",created_at:"2026-12-05T08:00:00Z",
  owner:"A. Jacobs",backup:"L. Mokoena",owner_id:randomUUID(),backup_id:randomUUID(),level:1,
  owner_due_at:"2026-12-05T08:00:00Z",backup_due_at:"2026-12-05T08:15:00Z",
  director_due_at:"2026-12-05T08:30:00Z",next_due_at:"2026-12-05T08:30:00Z"};
test("Director only writes; Admin reads with MFA; no other write controls",()=>{
  for(const role of ["admin","director","ops_controller","staff","driver","client_admin","client_viewer"]){
    assert.equal(directorAccess(role,"aal1"),"denied");
    assert.equal(directorAccess(role,"aal2"),role==="director"?"reassign":role==="admin"?"read":"denied");
  }
  const readonly=renderToStaticMarkup(createElement(DirectorBoard,{items:[base]}));
  assert.match(readonly,/Admin · Read only/);
  assert.doesNotMatch(readonly,/<form|<button/);
  const controller=renderToStaticMarkup(createElement(DirectorBoard,{items:[base],
    staff:[{id:base.owner_id!,display_name:"A. Jacobs"},{id:base.backup_id!,display_name:"L. Mokoena"}],
    action:async()=>({ok:true,message:"Recorded"})}));
  assert.equal((controller.match(/<form/g)??[]).length,1);
  assert.equal((controller.match(/<button/g)??[]).length,1);
  assert.match(controller,/>Reassign<\/button>/);
  assert.match(controller,/>Next stored timer</);
  assert.match(controller,/10:30 SAST/);
});

test("No owner includes either missing assignee and clears only when the fixture is assigned",()=>{
  const missing={...base,id:randomUUID(),owner:null,owner_id:null,level:2};
  const inactive={...base,id:randomUUID(),backup:null};
  const director={...base,id:randomUUID(),level:2};
  const next=directorBoard([missing,base,inactive,director]);
  assert.deepEqual(next.lanes["No owner"].map(i=>i.id).sort(),[missing.id,inactive.id].sort());
  assert.equal(directorLane(base),"Backup");
  assert.equal(directorLane(director),"Duty director");
  assert.deepEqual(directorBoard([base,director]).lanes["No owner"],[]);
  assert.match(renderToStaticMarkup(createElement(DirectorBoard,{items:[missing]})),/Paused until assigned/);
});

test("command input derives scope from the server and does not accept duplicate assignees",()=>{
  const org=randomUUID();const form=new FormData();
  for(const [key,value] of Object.entries({item:base.id,kind:"enquiry",oldOwner:"",oldBackup:"",owner:base.owner_id!,backup:base.backup_id!}))
    form.set(key,value);
  assert.deepEqual(reassignCommand(org,form),{p_organization:org,p_item:base.id,p_kind:"enquiry",p_expected_owner:null,p_expected_backup:null,
    p_new_owner:base.owner_id,p_new_backup:base.backup_id});
  form.set("backup",base.owner_id!);assert.equal(reassignCommand(org,form),null);
  form.set("backup","not-a-uuid");assert.equal(reassignCommand(org,form),null);
});

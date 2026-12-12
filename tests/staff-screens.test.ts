import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { StaffBoard, todayHeadline } from "../app/staff/StaffBoard";
import { STAFF_SCREENS, deadlineState, rankWork, matchesQueue, matchesSearch, ownershipGap, staffQueuePage, type StaffWorkspaceItem } from "../lib/operations/staff-workspace";

const now=Date.parse("2026-12-05T09:00:00+02:00");
const item: StaffWorkspaceItem={id:"deadline:1",recordId:"1",kind:"deadline",lane:"Port deadlines",title:"Terminal storage",
  reference:"WO-2041",owner:"A. Jacobs",ownerId:"staff",backup:"L. Mokoena",backupId:"backup",
  dueAt:"2026-12-05T08:30:00+02:00",timelineAt:"2026-12-05T08:30:00+02:00",escalation:0,tone:"critical",state:"Overdue",jobId:"j"};

test("all four screens render ranked work and visible ownership gaps, never a dispatch action",()=>{
  for(const {id} of STAFF_SCREENS){
    const html=renderToStaticMarkup(createElement(StaffBoard,{screen:id,items:[{...item,backup:null,backupId:null}],
      initialNow:now,role:"staff",staffId:"staff",readOnly:true}));
    assert.match(html,/sw-board/);
    assert.match(html,/Backup missing/);
    assert.match(html,/Owner: A. Jacobs/);
    assert.match(html,/Backup: missing/);
    assert.doesNotMatch(html,/<(?:button|a)[^>]*>[^<]*(?:dispatch|issue driver)/i);
  }
  const paged=renderToStaticMarkup(createElement(StaffBoard,{screen:"today",items:[item],initialNow:now,role:"staff",
    staffId:"staff",page:2,more:true,readOnly:true}));
  assert.match(paged,/href="\?page=1"/);
  assert.match(paged,/href="\?page=3"/);
  assert.equal(staffQueuePage("8"),8);
  assert.equal(staffQueuePage("098"),1);
  assert.equal(staffQueuePage(["1","2"]),1);
  assert.equal(staffQueuePage("90000"),10_000);
  const empty=renderToStaticMarkup(createElement(StaffBoard,{screen:"intake",items:[],initialNow:now,role:"staff",staffId:"staff",readOnly:true}));
  assert.match(empty,/Nothing in this queue/);
});

test("overdue work ranks by actual escalation; unknown time and inactive ownership are not inferred",()=>{
  const overdue={...item,id:"overdue",escalation:2};
  const unknown={...item,id:"unknown",dueAt:null,backupId:null};
  const future={...item,id:"future",dueAt:"2026-12-05T10:00:00+02:00",tone:"ready" as const};
  assert.deepEqual(rankWork([item,future,unknown,overdue],now).map(x=>x.id),["overdue",item.id,"unknown","future"]);
  assert.deepEqual(deadlineState(null,now),{tone:"time_unknown",label:"Time unknown"});
  assert.deepEqual(deadlineState("invalid",now),{tone:"time_unknown",label:"Time unknown"});
  assert.equal(deadlineState(item.dueAt,now).label,"Overdue");
  assert.equal(deadlineState(future.dueAt,now).label,"Upcoming");
  assert.equal(ownershipGap({...item,owner:"  "}),"Owner missing");
  assert.equal(ownershipGap({...item,backupId:item.ownerId}),"Backup missing");
  assert.equal(matchesQueue(item,"mine","backup"),true);
  assert.equal(matchesQueue(item,"mine","elsewhere"),false);
  assert.equal(matchesQueue(unknown,"unassigned","elsewhere"),true);
  assert.equal(matchesQueue(item,"all","elsewhere"),true);
});

const folder=new URL("../supabase/migrations/",import.meta.url);
const viewNames=["wp4_staff_jobs","wp4_staff_intake","wp4_staff_clocks","wp4_staff_alerts"];
test("staff read models preserve role, assurance and tenant scope with no client columns",async()=>{
  const db = new PGlite({ extensions:{pgcrypto} });
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema extensions; create schema auth; create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
      create schema storage; create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key,name text,bucket_id text);
      grant usage on schema auth to authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
      alter default privileges in schema public grant usage on sequences to service_role;
    `);
    for(const f of (await readdir(folder)).sort()) if(f.endsWith(".sql")&&!f.startsWith("20261004")){
      await db.exec(await readFile(new URL(f,folder),"utf8"));
    }
    await db.exec(`
      CREATE TEMP TABLE sw_org(n text,id uuid DEFAULT gen_random_uuid(), job uuid DEFAULT gen_random_uuid(), doc uuid DEFAULT gen_random_uuid());
      INSERT INTO sw_org(n) VALUES ('wp4-a'),('wp4-b');
      CREATE TEMP TABLE sw_actor(name text, uid uuid DEFAULT gen_random_uuid(), id uuid DEFAULT gen_random_uuid());
      INSERT INTO sw_actor(name) VALUES ('admin'),('director'),('ops_controller'),('staff'),('driver'),('client_admin'),('client_viewer'),('outside'),('outside_backup');
      INSERT INTO auth.users(id,email) SELECT uid,name||'@example.invalid' FROM sw_actor;
      INSERT INTO public.organizations(id,name,slug) SELECT id,n,n FROM sw_org;
      INSERT INTO public.organization_memberships(id,organization_id,user_id,role,display_name)
        SELECT a.id,o.id,a.uid,CASE WHEN a.name IN ('outside','outside_backup') THEN 'staff' ELSE a.name END::public.portal_role,a.name
        FROM sw_actor a JOIN sw_org o ON o.n=CASE WHEN a.name IN ('outside','outside_backup') THEN 'wp4-b' ELSE 'wp4-a' END
        WHERE a.name NOT LIKE 'client_%';
      INSERT INTO public.client_organizations(operator_organization_id,display_name)
        SELECT id,'Synthetic client' FROM sw_org WHERE n='wp4-a';
      INSERT INTO public.client_memberships(operator_organization_id,client_organization_id,user_id,role)
        SELECT c.operator_organization_id,c.id,a.uid,a.name::public.client_membership_role
        FROM public.client_organizations c CROSS JOIN sw_actor a WHERE a.name LIKE 'client_%';
      INSERT INTO public.operations_jobs(id,organization_id,job_number,client_name,service_type,direction,status,cargo_summary,
        primary_owner_membership_id,backup_owner_membership_id)
      SELECT o.job,o.id,o.n,'DO NOT PROJECT CLIENT NAME','bulk','domestic','accepted','DO NOT PROJECT CARGO',a.id,b.id
      FROM sw_org o JOIN sw_actor a ON a.name=CASE o.n WHEN 'wp4-a' THEN 'staff' ELSE 'outside' END
      JOIN sw_actor b ON b.name=CASE o.n WHEN 'wp4-a' THEN 'ops_controller' ELSE 'outside_backup' END;
      INSERT INTO public.source_documents(id,organization_id,source,idempotency_key,storage_path,original_filename,mime_type,size_bytes,sha256_hex)
      SELECT doc,id,'upload',n,n,'never-project-filename.pdf','application/pdf',20,repeat('a',64) FROM sw_org;
      INSERT INTO public.deadline_clocks(organization_id,job_id,kind,expires_at,timezone)
        SELECT id,job,'terminal_storage',now()+interval '1 day','Africa/Johannesburg' FROM sw_org;
      INSERT INTO public.alerts(organization_id,job_id,severity,alert_type,title,acknowledgement_due_at)
        SELECT id,job,'critical','test','DO NOT PROJECT ALERT CONTENT',now()-interval '10 min' FROM sw_org;
      INSERT INTO public.operations_job_documents(organization_id,job_id,document_id,linked_by)
        SELECT o.id,o.job,o.doc,a.id FROM sw_org o JOIN sw_actor a ON a.name=CASE o.n WHEN 'wp4-a' THEN 'staff' ELSE 'outside' END;
    `);
    const actors=(await db.query<{name:string;uid:string}>("select name,uid from sw_actor order by name")).rows;
    for(const a of actors) for(const aal of ["aal1","aal2"]){
      await db.exec("begin; set local role authenticated");
      try {
        await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[a.uid,JSON.stringify({aal})]);
        const own=a.name==="outside"||a.name==="outside_backup" ? "wp4-b"
          : a.name==="staff"||a.name==="ops_controller"||((a.name==="director"||a.name==="admin")&&aal==="aal2") ? "wp4-a" : null;
        for(const view of viewNames){
          const rows=(await db.query<{job_number:string;owner:string|null;due_at?:string|null}>(`select * from public.${view}`)).rows;
          assert.deepEqual(rows.map(r=>r.job_number),own?[own]:[],`${a.name}/${aal}/${view}`);
          for(const row of rows){
            assert.ok(row.owner);
            assert.doesNotMatch(JSON.stringify(row),/DO NOT PROJECT|never-project|client_name|storage_path|client_organization_id/);
            if(view==="wp4_staff_clocks") assert.equal(row.due_at,null,"unverified date must stay unknown");
          }
        }
      } finally { await db.exec("rollback"); }
    }
    // Run the same command RPCs used by the server action, not direct writes.
    await db.exec(`
      GRANT SELECT ON sw_actor,sw_org TO service_role;
      UPDATE public.source_documents SET scan_status='clean',status='needs_review',scanned_at=now()
      WHERE id=(SELECT doc FROM sw_org WHERE n='wp4-a');
      SET ROLE service_role;
      SELECT public.acknowledge_phase4_alert(a.id,al.id)
      FROM sw_actor a CROSS JOIN sw_org o JOIN public.alerts al ON al.job_id=o.job
      WHERE a.name='staff' AND o.n='wp4-a';
      SELECT public.verify_operations_document(a.id,o.doc)
      FROM sw_actor a CROSS JOIN sw_org o WHERE a.name='staff' AND o.n='wp4-a';
      SELECT public.command_operations_job(a.id,o.job,1,'plan')
      FROM sw_actor a CROSS JOIN sw_org o WHERE a.name='staff' AND o.n='wp4-a';
      RESET ROLE;
    `);
    assert.deepEqual((await db.query<{event_type:string}>(`
      SELECT event_type FROM public.audit_events
      WHERE organization_id=(SELECT id FROM sw_org WHERE n='wp4-a')
      AND event_type IN ('alert.acknowledged','operations_document.verified','operations_job.plan')
      ORDER BY event_type
    `)).rows,[
      {event_type:"alert.acknowledged"}, {event_type:"operations_document.verified"}, {event_type:"operations_job.plan"},
    ]);
    for(const view of viewNames){
      const acl=(await db.query<{anon:boolean;staff_write:boolean;staff_read:boolean}>(
        "select has_table_privilege('anon',$1,'select') anon,has_table_privilege('authenticated',$1,'insert,update,delete') staff_write,has_table_privilege('authenticated',$1,'select') staff_read",
        [`public.${view}`])).rows[0];
      assert.deepEqual(acl,{anon:false,staff_write:false,staff_read:true});
    }
  } finally { await db.close(); }
});

test("shipments board shows every active stage, a search box and the stage tracker",()=>{
  const job: StaffWorkspaceItem={...item,id:"job:9",recordId:"9",kind:"job",lane:"Awaiting prerequisites",title:"WO-2041",
    reference:"3 movements",dueAt:null,timelineAt:"2026-12-05T08:00:00+02:00",tone:"high",state:"Awaiting prerequisites",
    jobStage:"awaiting_prerequisites",version:1};
  const html=renderToStaticMarkup(createElement(StaffBoard,{screen:"jobs",items:[job],initialNow:now,role:"staff",staffId:"staff",readOnly:true}));
  assert.match(html,/1 active shipment</);
  for(const stage of ["Received · 0","Needs verification · 0","Awaiting prerequisites · 1","Delivered · returned · 0"])
    assert.ok(html.includes(stage),stage);
  assert.doesNotMatch(html,/<h3>(?:Closed|Cancelled)/);
  assert.match(html,/class="ds-lane-empty">none</);
  assert.match(html,/<label for="sw-shipment-search">Search shipments on this page<\/label>/);
  assert.match(html,/aria-current="step"[^>]*>.*?Prereqs/);
  assert.equal((html.match(/data-state="done"/g)??[]).length,3);
  assert.ok(matchesSearch(job,"wo-2041") && matchesSearch(job,"mokoena") && matchesSearch(job,"prereq"));
  assert.ok(!matchesSearch(job,"WO-2050"));
  const empty=renderToStaticMarkup(createElement(StaffBoard,{screen:"jobs",items:[],initialNow:now,role:"staff",staffId:"staff",readOnly:true}));
  assert.match(empty,/0 active shipments/);
  assert.match(empty,/Nothing in this queue/);
  assert.equal(STAFF_SCREENS.find(s=>s.id==="jobs")?.label,"Shipments");
});

test("port deadlines show a table with free-until, owner and backup, and never guess a missing hour",()=>{
  const passed: StaffWorkspaceItem={...item,id:"deadline:2",title:"Terminal storage",reference:"WO-2041"};
  const unknown: StaffWorkspaceItem={...item,id:"deadline:3",title:"Carrier detention",reference:"WO-2039",
    dueAt:null,timelineAt:null,tone:"time_unknown",state:"Time unknown",owner:"T. Dlamini"};
  const html=renderToStaticMarkup(createElement(StaffBoard,{screen:"deadlines",items:[passed,unknown],initialNow:now,role:"staff",staffId:"staff",readOnly:true}));
  assert.match(html,/<table>/);
  assert.match(html,/<th scope="col">Free until<\/th>/);
  assert.match(html,/Passed · 05 Dec, 08:30 SAST/);
  assert.match(html,/<th scope="row">WO-2039<\/th><td>Carrier detention<\/td><td class="sw-free-until"><strong>Time unknown<\/strong>/);
  assert.match(html,/T\. Dlamini · L\. Mokoena/);
  assert.doesNotMatch(html,/ds-lanes/);
  assert.equal((html.match(/aria-pressed="true"[^>]*>Open/g)??[]).length,1);
});

test("today greets by SAST time of day and counts what needs the person",()=>{
  assert.equal(todayHeadline(Date.parse("2026-12-05T07:42:00+02:00"),9),"Good morning. 9 things need you today.");
  assert.equal(todayHeadline(Date.parse("2026-12-05T13:00:00+02:00"),1),"Good afternoon. 1 thing needs you today.");
  assert.equal(todayHeadline(Date.parse("2026-12-05T19:30:00+02:00"),0),"Good evening. Nothing needs you right now.");
  const html=renderToStaticMarkup(createElement(StaffBoard,{screen:"today",items:[item],initialNow:now,role:"staff",staffId:"staff",readOnly:true}));
  assert.match(html,/<h2>Good morning\. 1 thing needs you today\.<\/h2>/);
});

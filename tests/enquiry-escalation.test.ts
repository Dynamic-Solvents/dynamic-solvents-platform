import assert from "node:assert/strict";
import { readdir,readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { EnquiryBoard } from "../app/staff/enquiries/EnquiryBoard";
import { describeMail,enquiryLevel,emailFailed,type EnquiryItem } from "../app/staff/enquiries/model";

const folder=new URL("../supabase/migrations/",import.meta.url);
const base=Date.now()-60*60_000;
const at=(minutes:number)=>new Date(base+minutes*60_000).toISOString();

test("enquiry UI shows explicit assignment gaps, timing and failed delivery separately from first reply",()=>{
  const row:EnquiryItem={id:randomUUID(),kind:"contact",subject:"Synthetic contact enquiry",stage:"unassigned",
    created_at:at(0),first_reply_due_at:at(0),backup_due_at:at(15),director_due_at:at(30),first_replied_at:null,
    owner:null,backup:null,owner_id:null,backup_id:null,escalation_level:-1,delivery:null,mail:{team:"sent",customer:"failed"}};
  const markup=renderToStaticMarkup(createElement(EnquiryBoard,{rows:[row],initialNow:base+40*60_000,staffId:"staff",preview:true}));
  assert.match(markup,/Unassigned/);assert.match(markup,/Delivery failed/);assert.match(markup,/Not assigned/);
  assert.equal(emailFailed(row),true);
  assert.equal(describeMail("sent"),"Accepted by email provider");
  assert.match(enquiryLevel({...row,stage:"open",owner:"A",backup:"B",owner_id:"a",backup_id:"b"},base+30*60_000).label,/Duty director step due/);
  assert.match(enquiryLevel({...row,stage:"replied"},base+30*60_000).label,/First reply recorded/);
});

test("escalates at 0, 15 and 30 minutes exactly once, retains legacy unassigned, and only queues after insert",async()=>{
  const db=new PGlite({extensions:{pgcrypto}});
  try{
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
    for(const name of(await readdir(folder)).sort())if(name.endsWith(".sql")&&(!name.startsWith("20261004")||name.startsWith("20261004010000"))){
      if(name.includes("_enquiry_ownership")){
        await db.query(`insert into public.enquiries(idempotency_key,payload_fingerprint,kind,name,email,subject,message,created_at)
          values($1,repeat('a',64),'contact','Synthetic Applicant','legacy@example.invalid','Legacy enquiry','Synthetic note',$2)`,[randomUUID(),at(0)]);
      }
      await db.exec(await readFile(new URL(name,folder),"utf8"));
    }
    const org=randomUUID(),other=randomUUID();
    await db.query("insert into public.organizations(id,name,slug) values($1,'Synthetic','wp6-main'),($2,'Other synthetic','wp6-other')",[org,other]);
    const people={admin:{id:randomUUID(),user:randomUUID()},staff:{id:randomUUID(),user:randomUUID()},
      ops_controller:{id:randomUUID(),user:randomUUID()},director:{id:randomUUID(),user:randomUUID()},outsider:{id:randomUUID(),user:randomUUID()}};
    for(const [role,a] of Object.entries(people)){
      await db.query("insert into auth.users(id,email) values($1,$2)",[a.user,`${role}@example.invalid`]);
      await db.query("insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,$4,$5)",
        [a.id,role==="outsider"?other:org,a.user,role==="outsider"?"director":role,`Synthetic ${role}`]);
    }
    const asUser=async<T,>(a:{user:string},aal:string,fn:()=>Promise<T>)=>{
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[a.user,JSON.stringify({aal})]);
      try{return await fn();}finally{await db.exec("reset role");}
    };
    const configure=()=>db.query<{n:number}>("select private.configure_wp6_public_routing($1,$2,$3,true,true) n",
      [people.admin.id,people.staff.id,people.ops_controller.id]);
    await assert.rejects(asUser(people.admin,"aal2",configure),/permission denied/);
    assert.equal((await configure()).rows[0].n,1);
    const old=(await asUser(people.director,"aal2",()=>db.query<{stage:string;owner:string|null;backup:string|null}>(
      "select stage,owner,backup from public.wp6_enquiry_board where subject='Legacy enquiry'"))).rows;
    assert.deepEqual(old,[{stage:"unassigned",owner:null,backup:null}]);
    assert.deepEqual((await asUser(people.outsider,"aal2",()=>db.query("select id from public.wp6_enquiry_board"))).rows,[]);
    assert.deepEqual((await asUser(people.director,"aal1",()=>db.query("select id from public.wp6_enquiry_board"))).rows,[]);
    await db.exec("create schema cron; create table cron.job(jobname text,active boolean); insert into cron.job values('ds-public-enquiry-notifications',true);");
    const ready=async()=>(await db.query<{allowed:boolean}>("select public.wp6_enquiry_scheduler_ready() allowed")).rows[0].allowed;
    assert.equal(await ready(),false);
    await db.exec("update cron.job set active=false");
    assert.equal(await ready(),true);

    const committed=async()=> (await db.query<{emails:number;confirmations:number}>(`select
      (select count(*)::int from public.enquiry_notification_outbox) emails,
      (select count(*)::int from public.enquiry_customer_outbox) confirmations`)).rows[0];
    const before=await committed();
    const key=randomUUID();
    await assert.rejects(db.query("select public.submit_public_enquiry($1,$2,$3,$4)",
      [{kind:"contact",idempotencyKey:key,name:"Synthetic",email:"bad@example.invalid",subject:"",message:"Test note"},
       "e".repeat(64),"a".repeat(64),{to:"info@dynamicsolvents.co.za",template:"new-public-enquiry"}]),/check constraint/i);
    assert.deepEqual(await committed(),before);
    assert.equal((await db.query("select id from public.enquiries where idempotency_key=$1",[key])).rows.length,0);
    const id=randomUUID();
    await db.query(`insert into public.enquiries(id, idempotency_key,payload_fingerprint,kind,name,email,subject,message,created_at)
      values($1,$2,repeat('b',64),'contact','Synthetic','person@example.invalid','Assigned enquiry','Synthetic note',$3)`,[id,randomUUID(),at(0)]);
    assert.deepEqual(await committed(),{emails:before.emails,confirmations:before.confirmations+1});
    await db.query("insert into public.phase4_duty_roster(organization_id,director_membership_id,starts_at,ends_at,created_by) values($1,$2,$3,$4,$5)",
      [org,people.director.id,at(-30),at(120),people.admin.id]);
    const run=async(min:number)=>(await db.query<{n:number}>("select private.wp6_escalate($1,50) n",[at(min)])).rows[0].n;
    for(const [min,expected] of [[-0.01,0],[0,1],[0,0],[14.99,0],[15,1],[15,0],[29.99,0],[30,1],[30,0]]){
      assert.equal(await run(min),expected,`minute ${min}`);
    }
    const audit=(await db.query<{recipient:string;level:number}>(`select after_state->>'recipient_membership_id' recipient,
      (after_state->>'level')::int level from public.audit_events where event_type='enquiry.escalated' and entity_id=$1 order by id`,[id])).rows;
    assert.deepEqual(audit,[{recipient:people.staff.id,level:0},{recipient:people.ops_controller.id,level:1},{recipient:people.director.id,level:2}]);
    assert.deepEqual((await db.query<{level:number;status:string}>("select level,status from private.wp6_enquiry_escalation_outbox where enquiry_id=$1 order by level",[id])).rows,
      [{level:0,status:"superseded"},{level:1,status:"superseded"},{level:2,status:"pending"}]);
    const claim=(await db.query<{id:string;lease_token:string;user_id:string}>("select * from public.claim_wp6_enquiry_escalation(4)")).rows;
    assert.equal(claim.length,1);assert.equal(claim[0].user_id,people.director.user);
    assert.deepEqual((await db.query("select * from public.claim_wp6_enquiry_escalation(4)")).rows,[]);
    await db.query("select public.finish_wp6_enquiry_escalation($1,$2,false)",[claim[0].id,claim[0].lease_token]);
    assert.deepEqual((await asUser(people.staff,"aal1",()=>db.query("select delivery from public.wp6_enquiry_board where id=$1",[id]))).rows,[{delivery:"failed"}]);
    await asUser(people.staff,"aal1",()=>db.query("select public.record_wp6_first_reply($1)",[id]));
    assert.equal(await run(40),0);
    assert.deepEqual((await db.query("select stage from public.enquiries where id=$1",[id])).rows,[{stage:"replied"}]);
    assert.equal((await db.query("select id from public.audit_events where event_type='enquiry.first_reply_recorded' and entity_id=$1",[id])).rows.length,1);
  }finally{await db.close();}
});

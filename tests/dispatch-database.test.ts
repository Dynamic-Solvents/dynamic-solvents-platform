import assert from "node:assert/strict";
import { readdir,readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const folder=new URL("../supabase/migrations/",import.meta.url);
const facts=["cargo_checked","carrier_release","customs_cleared","terminal_available",
  "empty_container_collected","vgm_cutoff","terminal_acceptance","reefer_setpoint","dangerous_goods_docs","bonded_docs"];
type Result={accepted:boolean;code?:string;missing?:string[];movement?:{status:string}};

test("dispatch checks every required fact, denies other roles, and commits refusal and success audits",async()=>{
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
    for(const name of (await readdir(folder)).sort()) if(name.endsWith(".sql")&&!name.startsWith("20261004"))
      await db.exec(await readFile(new URL(name,folder),"utf8"));
    const org=randomUUID(),other=randomUUID(),doc=randomUUID(),ji=randomUUID(),je=randomUUID(),mi=randomUUID(),me=randomUUID();
    await db.query("insert into public.organizations(id,name,slug) values ($1,'Synthetic','wp5-a'),($2,'Other synthetic','wp5-b')",[org,other]);
    const roles=["admin","director","ops_controller","staff","driver","outside","client_admin","client_viewer"] as const;
    const actors=Object.fromEntries(roles.map(role=>[role,{mem:randomUUID(),user:randomUUID()}])) as Record<typeof roles[number],{mem:string,user:string}>;
    const {admin,ops_controller:ops,staff,driver}=actors;
    const clientOrg=(await db.query<{id:string}>("insert into public.client_organizations(operator_organization_id,display_name) values($1,'Synthetic Client') returning id",[org])).rows[0].id;
    for(const role of roles){
      const a=actors[role];
      await db.query("insert into auth.users(id,email) values ($1,$2)",[a.user,`${role}@example.invalid`]);
      if(role==="client_admin"||role==="client_viewer"){
        await db.query("insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role) values ($1,$2,$3,$4)",[org,clientOrg,a.user,role]);
      }else{
        await db.query("insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values ($1,$2,$3,$4,$5)",
          [a.mem,role==="outside"?other:org,a.user,role==="outside"?"ops_controller":role,role]);
      }
    }
    await db.query(`insert into public.source_documents(id,organization_id,source,status,scan_status,idempotency_key,storage_path,
      original_filename,mime_type,size_bytes,sha256_hex,verified_at,verified_by_membership_id,scanned_at)
      values($1,$2,'upload','verified','clean','wp5-evidence','wp5/test','synthetic.pdf','application/pdf',20,repeat('a',64),now(),$3,now())`,[doc,org,admin.mem]);
    for(const [j,m,direction,key] of [[ji,mi,"import","b"],[je,me,"export","c"]]){
      await db.query(`insert into public.operations_jobs(id,organization_id,job_number,client_name,service_type,direction,status,cargo_summary,
        primary_owner_membership_id,backup_owner_membership_id,handling_requirements)
        values ($1,$2,$3,'Synthetic','reefer',$4,'ready','Synthetic', $5,$6,array['dangerous_goods','bonded'])`,
        [j,org,`WO-${direction}`,direction,staff.mem,ops.mem]);
      await db.query("insert into public.operations_movements(id,organization_id,job_id,sequence_number,status) values ($1,$2,$3,1,'ready')",[m,org,j]);
      await db.query("insert into public.operations_job_documents(organization_id,job_id,document_id,linked_by) values ($1,$2,$3,$4)",[org,j,doc,admin.mem]);
      await db.query(`insert into public.movement_access(organization_id,movement_id,assignee_type,assignee_name,
        driver_membership_id,vehicle_reference,operations_contact,token_hash,expires_at)
        values ($1,$2,'driver','Synthetic driver',$3,'DS-04','Dispatch desk',repeat($4,64),now()+interval '1 day')`,[org,m,driver.mem,key]);
      for(const f of facts)await db.query(`insert into public.operations_readiness_facts(organization_id,movement_id,code,source_document_id,review_note,verified_by)
        values($1,$2,$3,$4,'synthetic evidence reviewed',$5)`,[org,m,f,f==="cargo_checked"?null:doc,admin.mem]);
    }
    const attempt=async(actor:string,m:string,mfa=false,mv=1)=>{
      await db.exec("set role service_role");
      try{return (await db.query<{r:Result}>("select public.dispatch_movement($1,$2,$3,1,$4) r",[actor,m,mv,mfa])).rows[0].r;}
      finally{await db.exec("reset role");}
    };
    for(const role of ["director","staff","driver"] as const)assert.equal((await attempt(actors[role].mem,mi,true)).code,"forbidden");
    for(const role of ["client_admin","client_viewer"] as const)assert.equal((await attempt(actors[role].user,mi,true)).accepted,false);
    assert.equal((await attempt(admin.mem,mi)).code,"forbidden");
    assert.equal((await attempt(actors.outside.mem,mi,true)).code,"unavailable");
    assert.equal((await attempt(ops.mem,mi,false,99)).code,"stale");
    const revoke=(m:string,code:string,on:boolean)=>db.query(
      `update public.operations_readiness_facts set revoked_at=${on?"now()":"null"} where movement_id=$1 and code=$2`,[m,code]);
    for(const code of facts){
      const m=["empty_container_collected","vgm_cutoff","terminal_acceptance"].includes(code)?me:mi;
      await revoke(m,code,true);
      const r=await attempt(ops.mem,m);
      assert.equal(r.accepted,false,code);assert.equal(r.code,"readiness_missing");assert.deepEqual(r.missing,[code]);
      await revoke(m,code,false);
    }
    await db.query("update public.operations_movements set status='planned' where id=$1",[mi]);
    await db.exec("set role service_role");
    try {
      for(const role of ["director","staff","driver","client_admin","client_viewer"] as const){
        await assert.rejects(db.query("select public.command_operations_movement($1,$2,1,1,'mark_ready')",
          [actors[role].mem,mi]),/sign-off required|Staff access required/i);
      }
    } finally { await db.exec("reset role"); }
    assert.equal((await attempt(ops.mem,mi)).code,"sign_off_required");
    await db.query("update public.operations_movements set status='ready' where id=$1",[mi]);
    await db.query("update public.movement_access set revoked_at=now() where movement_id=$1",[mi]);
    assert.equal((await attempt(ops.mem,mi)).code,"assignment_required");
    await db.query("update public.movement_access set revoked_at=null where movement_id=$1",[mi]);
    assert.deepEqual((await db.query<{status:string}>("select status from public.operations_movements order by id")).rows,[{status:"ready"},{status:"ready"}]);
    assert.equal((await attempt(ops.mem,mi)).movement?.status,"dispatched");
    assert.equal((await attempt(admin.mem,me,true)).movement?.status,"dispatched");
    assert.deepEqual((await db.query<{event_type:string;n:number}>(`
      select event_type,count(*)::int n from public.audit_events
      where event_type in ('operations_movement.dispatch_refused','operations_movement.dispatch')
      group by event_type order by event_type
    `)).rows,[{event_type:"operations_movement.dispatch",n:2},{event_type:"operations_movement.dispatch_refused",n:18}]);
    assert.deepEqual((await db.query("select has_function_privilege('authenticated','public.dispatch_movement(uuid,uuid,integer,integer,boolean)','execute') as can_issue,has_function_privilege('service_role','private.wp5_apply_movement_command(uuid,uuid,integer,integer,text)','execute') as bypass")).rows,[{can_issue:false,bypass:false}]);
  }finally{await db.close();}
});

import assert from "node:assert/strict";
import { readdir,readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const folder=new URL("../supabase/migrations/",import.meta.url);
test("Director-only reassignment preserves scheduler clocks and commits exactly one truthful audit per change",async()=>{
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
    for(const f of (await readdir(folder)).sort())if(f.endsWith(".sql")&&!f.startsWith("20261004"))
      await db.exec(await readFile(new URL(f,folder),"utf8"));
    const org=randomUUID(),outside=randomUUID(),item=randomUUID(),foreign=randomUUID(),job=randomUUID(),alert=randomUUID();
    await db.query("insert into public.organizations(id,name,slug) values($1,'Synthetic','wp7-in'),($2,'Outside synthetic','wp7-out')",[org,outside]);
    const roles=["director","staff","admin","ops_controller","driver","client_admin","client_viewer","foreign"] as const;
    const people=Object.fromEntries(roles.map(role=>[role,{mem:randomUUID(),uid:randomUUID()}])) as Record<typeof roles[number],{mem:string;uid:string}>;
    const {director,staff,admin,ops_controller:ops}=people,routed=randomUUID();
    await db.query("insert into public.client_organizations(id,operator_organization_id,display_name) values($1,$2,'Synthetic client')",[routed,org]);
    for(const role of roles){
      await db.query("insert into auth.users(id,email) values($1,$2)",[people[role].uid,`${role}@example.invalid`]);
      if(role==="client_admin"||role==="client_viewer"){
        await db.query("insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role) values($1,$2,$3,$4)",
          [org,routed,people[role].uid,role]);
      }else{
        await db.query("insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values ($1,$2,$3,$4,$5)",
          [people[role].mem,role==="foreign"?outside:org,people[role].uid,role==="foreign"?"director":role,role]);
      }
    }
    const at=new Date(Date.now()-32*60_000).toISOString();
    for(const [entry,scope,title] of [[item,org,"Unassigned"],[foreign,outside,"Other company"]]){
      await db.query(`insert into public.enquiries(id,idempotency_key,payload_fingerprint,kind,name,email,subject,message,organization_id,created_at)
        values($1,$2,repeat('a',64),'contact','Synthetic','synthetic@example.invalid',$3,'Synthetic enquiry',$4,$5)`,
        [entry,randomUUID(),title,scope,at]);
    }
    await db.query(`insert into public.operations_jobs(id,organization_id,job_number,client_name,service_type,direction,status,cargo_summary,
      primary_owner_membership_id,backup_owner_membership_id) values($1,$2,'WO-2012','Synthetic','bulk','domestic','accepted','Test cargo',$3,$4)`,
      [job,org,staff.mem,ops.mem]);
    await db.query(`insert into public.alerts(id,organization_id,job_id,severity,alert_type,title,acknowledgement_due_at,next_escalation_at,escalation_level)
      values($1,$2,$3,'critical','attention','Synthetic operational alert',$4,$5,1)`,
      [alert,org,job,at,new Date(Date.parse(at)+30*60_000).toISOString()]);
    const as=async<T,>(role:typeof roles[number],aal:string,fn:()=>Promise<T>)=>{
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
        [people[role].uid,JSON.stringify({aal})]);
      try{return await fn();}finally{await db.exec("reset role");}
    };
    const reassign=(target=item,kind="enquiry",expectedO:string|null=null,expectedB:string|null=null,nextO:string|null=staff.mem,nextB:string|null=ops.mem)=>
      db.query<{changed:boolean}>("select public.reassign_owner($1,$2,$3,$4,$5,$6,$7) changed",[org,target,kind,expectedO,expectedB,nextO,nextB]);
    const read=()=>db.query<{id:string;owner_id:string|null;owner_missing:boolean}>("select id,owner_id,owner_missing from public.wp7_director_queue order by id");
    for(const [role,level,reads] of [["director","aal2",2],["director","aal1",0],["admin","aal2",2],["admin","aal1",0],
      ["staff","aal2",0],["ops_controller","aal2",0],["driver","aal2",0],["client_admin","aal2",0],["client_viewer","aal2",0],["foreign","aal2",1]] as const){
      assert.equal((await as(role,level,read)).rows.length,reads,`${role}/${level}`);
      if(role!=="director"||level!=="aal2")await assert.rejects(as(role,level,()=>reassign()),/Director with MFA/);
    }
    await assert.rejects(as("director","aal2",()=>reassign(foreign)),/Open work unavailable/);
    await assert.rejects(as("director","aal2",()=>reassign(item,"enquiry",null,null,staff.mem,people.foreign.mem)),/active staff of this operator/);
    await assert.rejects(as("director","aal2",()=>reassign(item,"enquiry",null,null,staff.mem,staff.mem)),/different owner and backup/);
    assert.equal((await as("director","aal2",read)).rows.find(r=>r.id===item)?.owner_missing,true);
    assert.equal((await as("director","aal2",()=>reassign())).rows[0].changed,true);
    await assert.rejects(as("director","aal2",()=>reassign()),/Ownership changed/);
    assert.equal((await as("director","aal2",()=>reassign(item,"enquiry",staff.mem,ops.mem,null,null))).rows[0].changed,false);
    assert.equal((await as("director","aal2",()=>reassign(alert,"alert",staff.mem,ops.mem,admin.mem,null))).rows[0].changed,true);
    assert.equal((await as("director","aal2",read)).rows.some(r=>r.owner_missing),false);
    const timers=(await as("director","aal2",()=>db.query(`select d.owner_due_at=e.first_reply_due_at owner,
      d.backup_due_at=e.backup_due_at backup,d.director_due_at=e.director_due_at director,d.next_due_at=e.first_reply_due_at next,
      d.level=e.escalation_level level from public.wp7_director_queue d join public.wp6_enquiry_board e using(id)
      where d.id=$1`,[item]))).rows;
    assert.deepEqual(timers,[{owner:true,backup:true,director:true,next:true,level:true}]);
    assert.deepEqual((await as("admin","aal2",()=>db.query(`select d.next_due_at=a.next_escalation_at matches
      from public.wp7_director_queue d join public.alerts a using(id) where d.id=$1`,[alert]))).rows,[{matches:true}]);
    const audit=(await db.query(`select entity_id,actor_membership_id,before_state,after_state from public.audit_events
      where event_type='director.owner_reassigned' order by id`)).rows;
    assert.deepEqual(audit,[
      {entity_id:item,actor_membership_id:director.mem,before_state:{owner_membership_id:null,backup_membership_id:null},
        after_state:{owner_membership_id:staff.mem,backup_membership_id:ops.mem}},
      {entity_id:job,actor_membership_id:director.mem,before_state:{owner_membership_id:staff.mem,backup_membership_id:ops.mem},
        after_state:{owner_membership_id:admin.mem,backup_membership_id:ops.mem}},
    ]);
    assert.equal((await db.query("select id from private.wp6_enquiry_escalation_outbox")).rows.length,0,"reassignment must not email");
  }finally{await db.close();}
});

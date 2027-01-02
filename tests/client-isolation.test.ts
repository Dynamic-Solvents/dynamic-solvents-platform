import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const folder = new URL("../supabase/migrations/", import.meta.url);
test("Client projections, command receipts, named ETA audit, and team invitations stay within the caller's company", async () => {
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema extensions; create schema auth;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
      create schema storage; create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key,name text,bucket_id text);
      grant usage on schema auth to authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
      alter default privileges in schema public grant usage on sequences to service_role;
    `);
    for (const f of (await readdir(folder)).sort()) if (f.endsWith(".sql") && !f.startsWith("20261004"))
      await db.exec(await readFile(new URL(f,folder),"utf8"));
    const [org, a, b, aJob, bJob, aAdmin, aViewer, bAdmin, newUser, staff, owner, backup, key] = Array.from({ length: 13 }, () => randomUUID());
    const query = (sql: string, params: unknown[] = []) => db.query(sql, params);
    await query("insert into public.organizations(id,name,slug) values($1,'Synthetic','wp8-example')",[org]);
    await query("insert into public.client_organizations(id,operator_organization_id,display_name) values($1,$3,'Harbourline Fresh'),($2,$3,'Synthetic Other')",[a,b,org]);
    await query("insert into auth.users(id,email,email_confirmed_at) values($1,'admin@example.invalid',now()),($2,'viewer@example.invalid',now()),($3,'other@example.invalid',now()),($4,'new@example.invalid',null),($5,'staff@example.invalid',now())",
      [aAdmin,aViewer,bAdmin,newUser,staff]);
    await query(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
      values ($1,$2,$3,'admin','Coordinator A. Jacobs')`,[owner,org,staff]);
    const backupUser = randomUUID();
    await query("insert into auth.users(id,email,email_confirmed_at) values($1,'backup@example.invalid',now())",[backupUser]);
    await query(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
      values ($1,$2,$3,'staff','Coordinator B. Jacobs')`,[backup,org,backupUser]);
    await query(`insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role)
      values($1,$2,$4,'client_admin'),($1,$2,$5,'client_viewer'),($1,$3,$6,'client_admin')`,[org,a,b,aAdmin,aViewer,bAdmin]);
    await query(`insert into public.operations_jobs(id,organization_id,job_number,client_name,service_type,direction,status,cargo_summary,
      client_organization_id,primary_owner_membership_id,backup_owner_membership_id)
      values($1,$3,'JOB-2041','Synthetic','bulk','domestic','accepted','Synthetic cargo',$4,$6,$7),
      ($2,$3,'JOB-2042','Synthetic','bulk','domestic','accepted','Synthetic cargo',$5,$6,$7)`,[aJob,bJob,org,a,b,owner,backup]);
    const as = async <T,>(uid: string, fn: () => Promise<T>, role = "authenticated", aal: string | null = "aal2") => {
      await db.exec(role === "service_role" ? "set role service_role" : "set role authenticated");
      await query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[uid, JSON.stringify(aal === null ? {} : { aal })]);
      try { return await fn(); } finally { await db.exec("reset role"); }
    };
    const list = async (sql: string, params: unknown[] = []) => (await query(sql, params)).rows;
    const request = { requestType: "quote", reference: "PO-019", requestedDate: "2026-12-08", service: "bulk", origin: "Cape Town",
      destination: "Paarl", cargo: "Synthetic cargo", deadlineKind: "date_only", deadlineDate: "2026-12-09" };
    const submit = (client: string, id: string, body: object) => list("select public.submit_client_request($1,$2,$3::jsonb) receipt",[client,id,JSON.stringify(body)]);
    assert.deepEqual(await as(aAdmin, () => list("select id from public.wp8_client_shipments")), [{ id: aJob }]);
    assert.deepEqual(await as(bAdmin, () => list("select id from public.wp8_client_shipments")), [{ id: bJob }]);
    assert.deepEqual(await as(aAdmin, () => list("select client_organization_id from public.wp8_client_identity")), [{ client_organization_id: a }]);
    for (const base of ["operations_jobs","operations_movements"]) assert.deepEqual(await as(aAdmin,()=>list(`select id from public.${base}`)),[]);
    for (const base of ["client_requests","client_memberships","client_organizations","client_job_updates","client_document_shares","client_invitations"])
      await assert.rejects(as(aAdmin,()=>query(`select * from public.${base}`)),/permission denied/);
    await assert.rejects(as(aViewer,() => submit(a,key,request)),/administrator required/);
    await assert.rejects(as(aAdmin,() => submit(b,key,request)),/administrator required/);
    await assert.rejects(as(aAdmin,() => submit(a,key,{ ...request, origin:"" })),/wp8_request_shape_ck/);
    await assert.rejects(as(aAdmin,() => submit(a,key,{ ...request, requestType:"change", jobId:bJob })),/Shipment unavailable/);
    assert.deepEqual(await list("select id from public.client_requests"),[]);
    const receipt = await as(aAdmin,() => submit(a,key,request));
    assert.deepEqual(await as(aAdmin,() => submit(a,key,request)),receipt);
    await assert.rejects(as(aAdmin,() => submit(a,key,{ ...request, reference:"Another" })),/already used/);
    assert.deepEqual(await as(bAdmin,() => list("select reference from public.wp8_client_requests")),[]);
    assert.deepEqual(await as(aViewer,() => list("select reference from public.wp8_client_requests")), [{reference:"PO-019"}]);
    assert.equal((await list("select id from public.audit_events where event_type='client.request_submitted'")).length,1);

    await query(`insert into public.client_job_updates(operator_organization_id,client_organization_id,job_id,label,created_by,proposed_eta_at)
      values ($1,$2,$3,'Proposed timing',$4,'2026-12-08 12:30Z')`,[org,a,aJob,owner]);
    assert.deepEqual(await as(aAdmin,()=>list("select confirmed_eta,eta_confirmed_by from public.wp8_client_shipments")),
      [{confirmed_eta:null,eta_confirmed_by:null}]);
    const command = (name: string, payload: object) => list("select public.command_client_publication($1,$2,$3::jsonb)",[owner,name,JSON.stringify(payload)]);
    // Direct authenticated RPCs must enforce the same AAL2 boundary as the portal.
    const directorUser = randomUUID(), directorMember = randomUUID();
    await query("insert into auth.users(id,email,email_confirmed_at) values($1,'director@example.invalid',now())",[directorUser]);
    await query(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
      values($1,$2,$3,'director','Director C. Jacobs')`,[directorMember,org,directorUser]);
    const direct = (membership: string, name: string, payload: object) => list(
      "select public.command_client_publication($1,$2,$3::jsonb)",[membership,name,JSON.stringify(payload)]);
    const auditBefore = await list("select id from public.audit_events order by id");
    for (const [user, member] of [[staff,owner],[directorUser,directorMember]]) {
      for (const aal of [null,"aal1"]) {
        for (const name of ["link_job","milestone","share","revoke_share"]) {
          await assert.rejects(as(user, () => direct(member,name,{jobId:aJob,clientId:b}),"authenticated",aal),/Authenticator required/);
        }
      }
    }
    assert.deepEqual(await list("select id from public.audit_events order by id"),auditBefore);
    await as(directorUser, () => direct(directorMember,"link_job",{jobId:bJob,clientId:b}));
    // A user cannot claim a different privileged membership even with AAL2.
    await assert.rejects(as(aAdmin, () => direct(owner,"link_job",{jobId:aJob,clientId:b})),/Staff access required/);
    await as(staff, () => command("milestone", { jobId:aJob, label:"Confirmed schedule", etaAt:"2026-12-08T12:30:00Z", confirmedEtaAt:"2026-12-08T12:30:00Z" }));
    const confirmed = await as(aAdmin,()=>list("select eta_confirmed_by,confirmed_eta is not null as confirmed from public.wp8_client_shipments"));
    assert.deepEqual(confirmed,[{ eta_confirmed_by:"Coordinator A. Jacobs",confirmed:true }]);
    assert.equal((await list("select id from public.audit_events where event_type='client.eta_confirmed'")).length,1);
    assert.deepEqual(await as(bAdmin,()=>list("select id from public.wp8_client_updates")),[]);
    await as(staff,()=>command("link_job",{jobId:aJob,clientId:b}));
    await as(staff,()=>command("link_job",{jobId:aJob,clientId:a}));
    assert.deepEqual(await as(aAdmin,()=>list("select id from public.wp8_client_updates")),[]);

    const reserve = (client: string, role="client_viewer") =>
      db.query<{ id:string }>("select public.reserve_client_team_invite($1,'new@example.invalid',$2) id",[client,role]);
    await assert.rejects(as(aViewer,()=>reserve(a)),/administrator required/);
    await assert.rejects(as(aAdmin,()=>reserve(b)),/administrator required/);
    await assert.rejects(as(aAdmin,()=>reserve(a,"staff")),/invalid input value/);
    const { rows: [{ id }] } = await as(aAdmin,()=>reserve(a));
    assert.equal((await as(aAdmin,()=>reserve(a))).rows[0].id,id);
    await assert.rejects(as(aAdmin,()=>query("select public.claim_client_team_invite($1)",[id])),/permission denied/);
    assert.deepEqual(await as(bAdmin,()=>list("select id from public.wp8_client_team_invites")),[]);
    assert.deepEqual(await as(aViewer,()=>list("select email from public.wp8_client_team")), [{email:"viewer@example.invalid"}]);
    assert.equal((await as(aAdmin,()=>list("select email from public.wp8_client_team"))).length,2);
    await assert.rejects(as(newUser,()=>query("select public.accept_client_team_invite($1)",[id])),/unavailable/);
    await query("update auth.users set email_confirmed_at=clock_timestamp() where id=$1",[newUser]);
    assert.deepEqual(await as(newUser,()=>list("select id from public.wp8_my_client_invites")), [{id}]);
    await as(newUser,()=>query("select public.accept_client_team_invite($1)",[id]));
    await assert.rejects(as(newUser,()=>query("select public.accept_client_team_invite($1)",[id])),/unavailable/);
    assert.deepEqual(await as(newUser,()=>list("select id from public.wp8_client_shipments")), [{id:aJob}]);
    assert.equal((await list("select id from public.audit_events where entity_id=$1 and event_type like 'client.team_invite_%'",[id])).length,2);
  } finally { await db.close(); }
});

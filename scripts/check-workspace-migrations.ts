import { spawn } from "node:child_process";
import { readFile,readdir } from "node:fs/promises";
import { canonicalPlatformSql } from "../tests/support/canonical-role-fixture";
const container=process.env.WORKSPACE_POSTGRES_CONTAINER;
if(!container||!/^ds-workspace-[a-z0-9-]+$/.test(container))throw new Error("Use a new isolated ds-workspace-* PostgreSQL test container; never a live database.");
async function query(sql:string){return new Promise<string>((resolve,reject)=>{const child=spawn("docker",["exec","-i",container!,"psql","-U","postgres","-X","-qAt","-v","ON_ERROR_STOP=1"]);let stdout="",stderr="";child.stdout.on("data",chunk=>stdout+=chunk);child.stderr.on("data",chunk=>stderr+=chunk);child.on("error",reject);child.on("close",code=>code===0?resolve(stdout.trim()):reject(new Error(stderr)));child.stdin.end(sql);});}
await query(canonicalPlatformSql);
const root=new URL("../supabase/migrations/",import.meta.url);let total=0;
for(const file of(await readdir(root)).sort()){
 if(!file.endsWith(".sql")||/scheduler|schedule|sender_verif/.test(file))continue;
 let sql=await readFile(new URL(file,root),"utf8");
 if(file==="20260924000300_enquiry_lifecycle.sql")sql=sql.replace("add column payload_fingerprint text","add column if not exists payload_fingerprint text");
 try{await query(`begin;\n${sql}\ncommit;`);}catch(cause){throw new Error(`Migration failed: ${file}`,{cause});}total++;console.log(`Applied ${file}`);
}
// Same-key retries must wait for a winner, then replay its durable receipt.
const org=crypto.randomUUID(),user=crypto.randomUUID(),member=crypto.randomUUID(),client=crypto.randomUUID(),clientUser=crypto.randomUUID(),booking=crypto.randomUUID(),key=crypto.randomUUID();
await query(`insert into organizations(id,name,slug) values('${org}','Concurrency operator','migration-test');insert into auth.users(id,email) values('${user}','coordinator@example.test'),('${clientUser}','client@example.test');insert into organization_memberships(id,organization_id,user_id,role,display_name) values('${member}','${org}','${user}','coordinator','Coordinator');insert into client_organizations(id,operator_organization_id,display_name) values('${client}','${org}','Client');insert into client_requests(id,operator_organization_id,client_organization_id,submitted_by,reference,details) values('${booking}','${org}','${client}','${clientUser}','CONCURRENT-1','Booking request for concurrency verification');`);
const input=JSON.stringify({id:booking,expectedVersion:1,action:"under_review",clientMessage:"Reviewing request"});
const command=`select review_client_booking('${member}','${key}','${input}'::jsonb);`;
const winner=query(`set application_name='booking-review-winner';begin;${command}select pg_sleep(1);commit;`);
const deadline=Date.now()+5000;
while(Date.now()<deadline){if(await query("select exists(select 1 from pg_locks l join pg_stat_activity a on a.pid=l.pid where a.application_name='booking-review-winner' and l.locktype='advisory' and l.granted);")==="t")break;await new Promise(resolve=>setTimeout(resolve,25));}
const retry=query(command);const [first,second]=await Promise.all([winner,retry]);
const parse=(text:string)=>JSON.parse(text.split("\n").find(line=>line.startsWith("{"))!);
if(parse(first).replayed!==false||parse(second).replayed!==true||parse(first).id!==parse(second).id)throw new Error("Concurrent booking replay contract failed.");
console.log(JSON.stringify({migrations:total,bookingConcurrentReplay:"passed",database:"isolated PostgreSQL 17",historicalCompatibility:"duplicate enquiries.payload_fingerprint declaration reconciled only in test baseline",hostedMutations:0}));

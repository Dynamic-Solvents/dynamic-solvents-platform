import { canonicalRoleDatabase } from "./canonical-role-fixture";
export const offerMigration="20261017200100_outsourcing_offer_lifecycle.sql";
export async function offerFixture(through=offerMigration) {
 const db=await canonicalRoleDatabase({through});
 const org=crypto.randomUUID(),otherOrg=crypto.randomUUID();
 await db.query("insert into organizations(id,name,slug) values($1,'Operator','offer-operator'),($2,'Other','offer-other')",[org,otherOrg]);
 const actors=Object.fromEntries(["administrator","director","coordinator","outsider"].map(role=>[role,{user:crypto.randomUUID(),member:crypto.randomUUID()}]));
 for(const [role,actor] of Object.entries(actors)) {
  await db.query("insert into auth.users(id,email) values($1,$2)",[actor.user,`${role}@example.test`]);
  await db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,$4,'Test member')",[actor.member,role==="outsider"?otherOrg:org,actor.user,role==="outsider"?"coordinator":role]);
 }
 const submit=async(actor:string,input:object,key=crypto.randomUUID())=>(await db.query<{result:{id:string;replayed:boolean}}>("select submit_outsourcing($1,$2,$3) result",[actor,key,input])).rows[0].result;
 const partner=await submit(actors.coordinator.member,{action:"partner",name:"Test haulier",contactName:"Test contact",email:"partner@example.test"});
 await submit(actors.administrator.member,{action:"verify_partner",id:partner.id,version:1});
 const job=(await db.query<{result:{id:string}}>("select create_operations_job($1,$2) result",[actors.coordinator.member,{clientName:"Client",serviceType:"bulk",direction:"domestic",cargoSummary:"Eight pallets",handlingRequirements:[],primaryOwnerId:actors.coordinator.member,backupOwnerId:actors.administrator.member,stops:[{type:"pickup",name:"Depot",address:"Depot address"},{type:"delivery",name:"Destination",address:"Destination address"}]}])).rows[0].result;
 await db.query("select command_operations_job($1,$2,1,'accept',null)",[actors.coordinator.member,job.id]);
 const movement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1",[job.id])).rows[0].id;
 const document=crypto.randomUUID();
 await db.query(`insert into source_documents(id,organization_id,source,idempotency_key,size_bytes,original_filename,mime_type,storage_bucket,storage_path,sha256_hex,status,scan_status,verified_at,verified_by_membership_id,scanned_at)
 values($1,$2,'manual','offer-quote',100,'quote.pdf','application/pdf','shipment-documents','test/quote.pdf',$3,'verified','clean',now(),$4,now())`,[document,org,"a".repeat(64),actors.administrator.member]);
 await db.query("insert into operations_job_documents(organization_id,job_id,document_id,linked_by) values($1,$2,$3,$4)",[org,job.id,document,actors.administrator.member]);
 const proposalInput={action:"create",partnerId:partner.id,movementId:movement,sourceDocumentId:document,amountMinor:480000,currency:"ZAR",requestedPickup:"2026-10-19T07:00:00.000Z",scope:"Transport eight pallets from depot to destination",changeSummary:"Initial quotation"};
 const proposal=await submit(actors.coordinator.member,proposalInput);
 const approve=()=>submit(actors.director.member,{action:"approve",id:proposal.id,revision:1,note:"Reviewed"});
 const offerCommand=async(actor:string,input:object,key=crypto.randomUUID(),hash:string|null="b".repeat(64))=>(await db.query<{result:{id:string;replayed:boolean}}>("select submit_outsourcing_offer($1,$2,$3,$4) result",[actor,key,input,hash])).rows[0].result;
 const queueInput={action:"queue_offer",id:proposal.id,revision:1,expiresAt:new Date(Date.now()+2*86400000).toISOString()};
 return {db,org,actors,partner,job,movement,document,proposal,proposalInput,approve,submit,offerCommand,queueInput};
}

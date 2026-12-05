export type EnquiryItem={
  id:string;kind:"contact"|"quote";subject:string;
  stage:"unassigned"|"open"|"replied";created_at:string;first_reply_due_at:string;
  backup_due_at:string;director_due_at:string;first_replied_at:string|null;
  escalation_level:number;owner:string|null;backup:string|null;owner_id:string|null;backup_id:string|null;
  delivery:string|null;mail:{team:string|null;customer:string|null}|null;
};
export function missingOwner(item:EnquiryItem){
  return !item.owner?.trim()||!item.backup?.trim()||!item.owner_id||!item.backup_id||item.owner_id===item.backup_id;
}
export function enquiryLevel(item:EnquiryItem,now:number){
  if(item.stage==="replied")return {label:"First reply recorded",stage:"Replied",tone:"completed" as const};
  if(missingOwner(item)||item.stage==="unassigned")return {label:"Unassigned",stage:"No owner",tone:"high" as const};
  const due=now>=Date.parse(item.director_due_at)?2:now>=Date.parse(item.backup_due_at)?1:now>=Date.parse(item.first_reply_due_at)?0:-1;
  const names=["Owner","Backup","Duty director"];
  if(due>item.escalation_level)return {label:`${names[due]} step due · not recorded`,stage:"Awaiting first reply",tone:due===2?"critical" as const:"high" as const};
  if(item.escalation_level>=0)return {label:`${names[item.escalation_level]} step recorded`,stage:"Awaiting first reply",
    tone:item.escalation_level===2?"critical" as const:"high" as const};
  return {label:"First reply upcoming",stage:"Awaiting first reply",tone:"expected" as const};
}
export function emailFailed(item:EnquiryItem){
  return [item.delivery,item.mail?.team,item.mail?.customer].some(state=>state==="failed"||state==="dead_letter");
}
export function describeMail(value:string|null|undefined){
  if(value==="sent")return "Accepted by email provider";
  if(value==="failed"||value==="dead_letter")return "Delivery failed";
  if(value==="pending"||value==="processing")return "Waiting to send";
  if(value==="superseded")return "Superseded";
  return "Not recorded";
}

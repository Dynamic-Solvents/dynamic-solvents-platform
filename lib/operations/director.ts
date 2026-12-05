function validUuid(value:unknown):value is string {
  return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export type DirectorItem={
  id:string;kind:"enquiry"|"alert";title:string;created_at:string;
  owner_id:string|null;backup_id:string|null;owner:string|null;backup:string|null;
  level:number;owner_due_at:string;backup_due_at:string|null;director_due_at:string|null;next_due_at:string|null;
};
export type Candidate={id:string;display_name:string};
export type DirectorLane="No owner"|"Owner"|"Backup"|"Duty director";

export function directorAccess(role:unknown,aal:unknown){
  if(aal!=="aal2")return "denied";
  switch(role){
    case "director":return "reassign";
    case "admin":return "read";
    default:return "denied";
  }
}
export function directorLane(item:DirectorItem):DirectorLane {
  if(!item.owner?.trim()||!item.backup?.trim()||!item.owner_id||!item.backup_id||item.owner_id===item.backup_id)return "No owner";
  if(item.level>=2)return "Duty director";
  if(item.level===1)return "Backup";
  return "Owner";
}
export function directorBoard(items:readonly DirectorItem[]){
  const lanes:Record<DirectorLane,DirectorItem[]>={"Owner":[],"Backup":[],"Duty director":[],"No owner":[]};
  const order:Record<DirectorLane,number>={"No owner":1,"Owner":3,"Backup":2,"Duty director":0};
  const ranked=[...items].sort((a,b)=>order[directorLane(a)]-order[directorLane(b)]||
    (a.next_due_at??a.created_at).localeCompare(b.next_due_at??b.created_at)||a.id.localeCompare(b.id));
  for(const item of ranked)lanes[directorLane(item)].push(item);
  const load=new Map<string,{id:string;name:string;owner:number;backup:number}>();
  for(const x of items)for(const [id,name,side] of [[x.owner_id,x.owner,"owner"],[x.backup_id,x.backup,"backup"]] as const){
    if(!id||!name)continue;
    const item=load.get(id)??{id,name,owner:0,backup:0};
    item[side]++;load.set(id,item);
  }
  return {lanes,ranked,load:[...load.values()].sort((a,b)=>b.owner+b.backup-a.owner-a.backup||a.name.localeCompare(b.name))};
}

type ReassignArgs={p_organization:string;p_item:string;p_kind:"enquiry"|"alert";p_expected_owner:string|null;
  p_expected_backup:string|null;p_new_owner:string|null;p_new_backup:string|null};
export function reassignCommand(org:string,data:FormData): ReassignArgs|null {
  const id=data.get("item"),kind=data.get("kind");
  if(!validUuid(org)||!validUuid(id)||(kind!=="enquiry"&&kind!=="alert"))return null;
  const oldOwner=data.get("oldOwner"),oldBackup=data.get("oldBackup");
  const owner=data.get("owner"),backup=data.get("backup");
  if([oldOwner,oldBackup,owner,backup].some(value=>value!==""&&!validUuid(value)))return null;
  if((owner===""&&backup==="")||(owner!==""&&owner===backup))return null;
  return {p_organization:org,p_item:id,p_kind:kind,p_expected_owner:validUuid(oldOwner)?oldOwner:null,
    p_expected_backup:validUuid(oldBackup)?oldBackup:null,p_new_owner:validUuid(owner)?owner:null,p_new_backup:validUuid(backup)?backup:null};
}

export type ActionBoardView = "needs_action"|"today"|"all";
export type ActionBoardItem = {key:string;kind:string;title:string;subtitle:string;status:string;action:string;owner_id:string|null;backup_id:string|null;owner_name:string|null;backup_name:string|null;href:string;at:string;due_at:string|null;needs_action:boolean;priority:number;missing:string[]};
export type ActionBoardCursor={priority:number;at:string;key:string};
export type ActionBoardResult={items:ActionBoardItem[];next:ActionBoardCursor|null;timeZone:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function actionBoardQuery(params:URLSearchParams){
 const view=params.get("view")??"needs_action";const search=(params.get("q")??"").trim();const owner=params.get("owner")||null;
 if(!["needs_action","today","all"].includes(view)||search.length>100||/[^\p{L}\p{N}\s@.+'_-]/u.test(search)||owner&&!uuid.test(owner))throw new Error("Invalid action board filters.");
 let cursor:ActionBoardCursor|null=null;
 if(params.get("before")){let value:unknown;try{value=JSON.parse(params.get("before")!);}catch{throw new Error("Invalid page cursor.");}
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Invalid page cursor.");const c=value as Record<string,unknown>;
 if(!Number.isInteger(c.priority)||Number(c.priority)<0||Number(c.priority)>3||typeof c.at!=="string"||!/^\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d)$/.test(c.at)||!Number.isFinite(Date.parse(c.at))||typeof c.key!=="string"||!/^(job|schedule|readiness|booking|enquiry|proof|source|document|proposal|alert|incident):[0-9a-f-]{36}$/i.test(c.key))throw new Error("Invalid page cursor.");cursor=c as ActionBoardCursor;}
 return {view:view as ActionBoardView,search,owner,cursor};
}
export function readinessLabel(code:string){const labels:Record<string,string>={cargo_checked:"Cargo instruction check",carrier_release:"Carrier release",customs_cleared:"Customs clearance",terminal_available:"Terminal availability",empty_container_collected:"Empty container collection",vgm_cutoff:"VGM and cutoff",terminal_acceptance:"Terminal acceptance",reefer_setpoint:"Reefer setpoint",dangerous_goods_docs:"Dangerous goods documents",bonded_docs:"Bonded transport documents"};return labels[code]??code.replaceAll("_"," ");}

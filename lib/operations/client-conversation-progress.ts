import { DomainError } from "./errors";
const validUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export type PublishedMovement={id:string;label:string;status:string;plannedQuantity:number|null;completedQuantity:number|null;unit:string|null};
export type PublishedProgress={routeFrom:string;routeTo:string;movements:PublishedMovement[];jobVersion:number};
const units=["packages","pallets","containers","kg","tonnes","litres","units"];
export function parseProgressPublication(value:unknown){
 const v=value as Record<string,unknown>;
 const fail=()=>{throw new DomainError("INVALID_INPUT","Review the route, current movements, quantities and client audience.");};
 if(!v||typeof v!=="object"||Array.isArray(v)||!validUuid(v.id)||!Number.isSafeInteger(v.expectedVersion)||Number(v.expectedVersion)<1||v.confirmed!==true||typeof v.routeFrom!=="string"||!v.routeFrom.trim()||v.routeFrom.trim().length>120||typeof v.routeTo!=="string"||!v.routeTo.trim()||v.routeTo.trim().length>120||!Array.isArray(v.movements)||v.movements.length<1||v.movements.length>50)return fail();
 const movements=v.movements.map((raw:unknown)=>{const m=raw as Record<string,unknown>;if(!m||typeof m!=="object"||Array.isArray(m)||!validUuid(m.id)||!Number.isSafeInteger(m.expectedVersion)||Number(m.expectedVersion)<1||typeof m.label!=="string"||!m.label.trim()||m.label.trim().length>120)return fail();
  const base={id:m.id,expectedVersion:Number(m.expectedVersion),label:m.label.trim()};
  if(m.plannedQuantity===undefined&&m.completedQuantity===undefined&&m.unit===undefined)return base;
  if(typeof m.plannedQuantity!=="number"||!Number.isFinite(m.plannedQuantity)||m.plannedQuantity<=0||m.plannedQuantity>1e9||typeof m.completedQuantity!=="number"||!Number.isFinite(m.completedQuantity)||m.completedQuantity<0||m.completedQuantity>m.plannedQuantity||!units.includes(String(m.unit))||Math.round(m.plannedQuantity*1000)/1000!==m.plannedQuantity||Math.round(m.completedQuantity*1000)/1000!==m.completedQuantity)return fail();
  return {...base,plannedQuantity:m.plannedQuantity,completedQuantity:m.completedQuantity,unit:String(m.unit)};
 });
 if(new Set(movements.map(m=>m.id)).size!==movements.length)return fail();
 return {id:v.id,expectedVersion:Number(v.expectedVersion),confirmed:true,routeFrom:v.routeFrom.trim(),routeTo:v.routeTo.trim(),movements};
}
/** Whitelist only explicitly published snapshot fields; never pass raw job/movement data to Client components. */
export function publishedProgress(value:unknown):PublishedProgress|null{
 const p=value as PublishedProgress;if(!p||typeof p!=="object"||typeof p.routeFrom!=="string"||typeof p.routeTo!=="string"||!Number.isSafeInteger(p.jobVersion)||!Array.isArray(p.movements)||p.movements.length>50)return null;
 const movements:PublishedMovement[]=[];
 for(const m of p.movements){if(!validUuid(m?.id)||typeof m.label!=="string"||typeof m.status!=="string")return null;const hasQuantity=m.plannedQuantity!==null&&m.plannedQuantity!==undefined;
  if(hasQuantity&&(typeof m.plannedQuantity!=="number"||!Number.isFinite(m.plannedQuantity)||m.plannedQuantity<=0||typeof m.completedQuantity!=="number"||!Number.isFinite(m.completedQuantity)||m.completedQuantity<0||m.completedQuantity>m.plannedQuantity||!units.includes(m.unit??"")))return null;
  movements.push({id:m.id,label:m.label,status:m.status,plannedQuantity:hasQuantity?m.plannedQuantity:null,completedQuantity:hasQuantity?m.completedQuantity:null,unit:hasQuantity?m.unit:null});}
 return {routeFrom:p.routeFrom,routeTo:p.routeTo,jobVersion:p.jobVersion,movements};
}

import { DomainError } from "./errors";
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export function sourceReviewInput(value:unknown){
 if(!value||typeof value!=="object"||Array.isArray(value))throw new DomainError("INVALID_INPUT","Source review required.");
 const v=value as Record<string,unknown>,id=(key:string,optional=false)=>{if(optional&&!v[key])return null;if(typeof v[key]!=="string"||!uuid.test(v[key]))throw new DomainError("INVALID_INPUT",`Invalid ${key}.`);return v[key] as string;},text=(key:string,max:number)=>{if(v[key]!==undefined&&v[key]!==null&&typeof v[key]!=="string")throw new DomainError("INVALID_INPUT",`Invalid ${key}.`);const result=String(v[key]??"").trim();if(result.length>max)throw new DomainError("INVALID_INPUT",`${key} is too long.`);return result;};
 if(v.action==="add_ref")return {action:v.action,jobId:id("jobId"),container:text("container",32).toUpperCase(),terminal:text("terminal",80),booking:text("booking",160),visit:text("visit",160)};
 if(v.action==="review"){if(!["matched","rejected","duplicate"].includes(String(v.decision)))throw new DomainError("INVALID_INPUT","Choose a review decision.");return {action:v.action,rowId:id("rowId"),jobId:id("jobId",true),decision:v.decision,note:text("note",1000),supersedesRowId:id("supersedesRowId",true)};}
 if(v.action==="revoke_fact")return {action:v.action,factId:id("factId"),reason:text("reason",500)};
 if(v.action==="verify_fact"){
 if(!["carrier_release","terminal_available","deadline"].includes(String(v.code)))throw new DomainError("INVALID_INPUT","Choose a source fact.");
 return {action:v.action,reportId:id("reportId"),rowId:id("rowId",true),movementId:id("movementId"),code:v.code,evidence:text("evidence",500),container:text("container",32).toUpperCase(),terminal:text("terminal",80).toUpperCase(),booking:text("booking",160)||null,visit:text("visit",160)||null,deadlineDate:text("deadlineDate",10)||null,deadlineTime:text("deadlineTime",16)||null,timezone:text("timezone",120)||null,timeRule:text("timeRule",80)||null};
 }throw new DomainError("INVALID_INPUT","Unsupported source review.");
}

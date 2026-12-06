import { DomainError } from "./errors";
const validUuid = (value:unknown):value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
// Input-only parser. No server clients or role claims are accepted from a form.
export function parseOutsourcingCommand(value: unknown): Record<string,string|number> {
  const fail=(message:string):never=>{throw new DomainError("INVALID_INPUT",message);};
  if(!value||typeof value!=="object"||Array.isArray(value))fail("Enter a valid command.");
  const input=value as Record<string,unknown>;
  const text=(key:string,min:number,max:number)=>typeof input[key]==="string"&&String(input[key]).trim().length>=min&&String(input[key]).trim().length<=max?String(input[key]).trim():fail(`Check ${key}.`);
  const id=(key:string)=>validUuid(input[key])?String(input[key]):fail(`Choose a valid ${key}.`);
  const action=text("action",3,30);
  if(action==="partner") {
    const email=text("email",3,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail("Enter a valid contact email.");
    return {action,name:text("name",2,160),contactName:text("contactName",2,160),email};
  }
  const version=()=>Number.isSafeInteger(input.version)&&Number(input.version)>0?Number(input.version):fail("Refresh and review the current partner record.");
  if(action==="verify_partner")return{action,id:id("id"),version:version()};
  if(["update_partner","deactivate_partner","reactivate_partner"].includes(action)) {
    const base={action,id:id("id"),version:version(),reason:text("reason",3,1000)};
    if(action!=="update_partner")return base;
    const email=text("email",3,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail("Enter a valid contact email.");
    return {...base,name:text("name",2,160),contactName:text("contactName",2,160),email};
  }
  const revision=()=>Number.isSafeInteger(input.revision)&&Number(input.revision)>0?Number(input.revision):fail("Choose the current proposal revision.");
  if(["approve","reject","request_changes"].includes(action))return{action,id:id("id"),revision:revision(),note:action==="approve"?textOptional(input.note,1000):text("note",3,1000)};
  if(action!=="create"&&action!=="revise")fail("Unsupported command.");
  const currency=text("currency",3,3).toUpperCase();if(!Intl.supportedValuesOf("currency").includes(currency))fail("Choose a recognised currency.");
  if(!Number.isSafeInteger(input.amountMinor)||Number(input.amountMinor)<=0)fail("Enter a positive transport cost.");
  const requestedPickup=text("requestedPickup",20,64);
  if(!/(Z|[+-]\d\d:\d\d)$/.test(requestedPickup)||!Number.isFinite(Date.parse(requestedPickup)))fail("Include the pickup time zone.");
  return{action,...(action==="revise"?{id:id("id"),revision:revision()}:{}),partnerId:id("partnerId"),movementId:id("movementId"),sourceDocumentId:id("sourceDocumentId"),amountMinor:Number(input.amountMinor),currency,requestedPickup:new Date(requestedPickup).toISOString(),scope:text("scope",10,2000),changeSummary:text("changeSummary",3,1000)};
}
function textOptional(value:unknown,max:number):string {
  if(value==null||value==="")return"";
  if(typeof value!=="string"||value.trim().length>max)throw new DomainError("INVALID_INPUT","Check the decision note.");
  return value.trim();
}

import { DomainError } from "./errors";
const invalid=(message:string):never=>{throw new DomainError("INVALID_INPUT",message);};
const uuid=(value:unknown)=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)?value:invalid("Choose the current appointment.");
export function parseOfferCommand(value:unknown) {
 if(!value||typeof value!=="object"||Array.isArray(value))invalid("A command is required.");
 const input=value as Record<string,unknown>;
 const action=input.action,id=uuid(input.id);
 if(action==="revoke_offer")return{action,id};
 if(action!=="queue_offer"&&action!=="issue_execution")invalid("Unsupported offer action.");
 if(typeof input.expiresAt!=="string"||!/(Z|[+-]\d\d:\d\d)$/.test(input.expiresAt)||!Number.isFinite(Date.parse(input.expiresAt)))invalid("Choose a valid expiry with its time zone.");
 const expiresAt=new Date(String(input.expiresAt)).toISOString();
 if(action==="queue_offer") {
  if(!Number.isSafeInteger(input.revision)||Number(input.revision)<1)invalid("Review the current proposal revision.");
  return{action,id,revision:Number(input.revision),expiresAt};
 }
 if(!Number.isSafeInteger(input.expectedVersion)||Number(input.expectedVersion)<1)invalid("Refresh the current shipment.");
 const text=(key:string,max:number,required=true)=>typeof input[key]==="string"&&String(input[key]).trim().length<=max&&(!required||String(input[key]).trim().length>0)?String(input[key]).trim():invalid(`Check ${key}.`);
 return{action,id,expectedVersion:Number(input.expectedVersion),expiresAt,vehicleReference:text("vehicleReference",80),operationsContact:text("operationsContact",200),instructions:text("instructions",2000,false)};
}
export function parsePartnerResponse(value:unknown) {
 if(!value||typeof value!=="object"||Array.isArray(value))invalid("A response is required.");
 const input=value as Record<string,unknown>;
 if(!["accepted","declined"].includes(String(input.decision)))invalid("Choose accept or decline.");
 if(input.decision==="accepted"&&input.acceptTerms!==true)invalid("Confirm that you accept this offer’s scope and transport cost.");
 if(typeof input.name!=="string"||input.name.trim().length<2||input.name.trim().length>160)invalid("Enter your full name.");
 if(typeof input.note!=="string"||input.note.length>1000)invalid("Keep the response note within 1,000 characters.");
 return{offerId:uuid(input.offerId),decision:String(input.decision),name:String(input.name).trim(),note:String(input.note).trim()};
}

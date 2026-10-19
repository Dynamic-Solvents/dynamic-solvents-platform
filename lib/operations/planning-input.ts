import { DomainError } from "./errors";
const validUuid=(value:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function invalid(message:string):never {throw new DomainError("INVALID_INPUT",message);}
function record(value:unknown):Record<string,unknown>{if(!value||typeof value!=="object"||Array.isArray(value))invalid("Planning details required.");return value as Record<string,unknown>;}
function text(value:unknown,label:string,max=1000,min=1){if(typeof value!=="string"||value.trim().length<min||value.trim().length>max)invalid(`${label} must contain ${min}–${max} characters.`);return value.trim();}
function uuid(value:unknown,label:string){if(typeof value!=="string"||!validUuid(value))invalid(`${label} is invalid.`);return value;}
function instant(value:unknown,label:string):string|null{if(value===null||value===""||value===undefined)return null;if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d\d:\d\d)$/.test(value)||!Number.isFinite(Date.parse(value)))invalid(`${label} needs a date, time and timezone.`);return new Date(value).toISOString();}
function quantity(value:unknown,label:string,zero=false){if(typeof value!=="number"||!Number.isFinite(value)||value<(zero?0:0.001)||value>1e9||Math.abs(value*1000-Math.round(value*1000))>0.00001)invalid(`${label} must be ${zero?"non-negative":"positive"}, with at most three decimal places.`);return value;}

export function parsePlanningCommand(value:unknown){
 const input=record(value),action=text(input.action,"Action",30),reason=text(input.reason,"Reason",1000,3);
 if(action==="vehicle_register")return {action,reason,reference:text(input.reference,"Vehicle reference",80,2),trackerIdentifier:input.trackerIdentifier?text(input.trackerIdentifier,"Tracker ID",120,2):null};
 if(action==="vehicle_unavailable"){const startsAt=instant(input.startsAt,"Start"),endsAt=instant(input.endsAt,"End");if(!startsAt||!endsAt||startsAt>=endsAt)invalid("Unavailability requires an end after its start.");return {action,reason,vehicleId:uuid(input.vehicleId,"Vehicle"),startsAt,endsAt};}
 if(action==="vehicle_available")return {action,reason,windowId:uuid(input.windowId,"Availability window")};
 const jobId=uuid(input.jobId,"Shipment");if(!Number.isSafeInteger(input.expectedVersion)||Number(input.expectedVersion)<1)invalid("Refresh the shipment version.");
 const base={action,reason,jobId,expectedVersion:Number(input.expectedVersion)};
 if(action==="handover"){const primaryOwnerId=uuid(input.primaryOwnerId,"Primary owner"),backupOwnerId=uuid(input.backupOwnerId,"Backup owner");if(primaryOwnerId===backupOwnerId)invalid("Primary and backup owners must differ.");return {...base,primaryOwnerId,backupOwnerId};}
 if(action==="cancel"){if(input.impactConfirmed!==true)invalid("Review and confirm cancellation impacts.");return {...base,impactConfirmed:true};}
 if(action==="commitments"){const committedPickupAt=instant(input.committedPickupAt,"Committed pickup"),committedDeliveryAt=instant(input.committedDeliveryAt,"Committed delivery");if(committedPickupAt&&committedDeliveryAt&&committedDeliveryAt<committedPickupAt)invalid("Delivery cannot precede pickup.");return {...base,committedPickupAt,committedDeliveryAt};}
 const movementId=uuid(input.movementId,"Movement");
 if(action==="movement_plan"){
  const startsAt=instant(input.startsAt,"Start"),endsAt=instant(input.endsAt,"End"),vehicleId=input.vehicleId?uuid(input.vehicleId,"Vehicle"):null;
  if((startsAt===null)!==(endsAt===null)||startsAt&&endsAt&&startsAt>=endsAt||vehicleId&&(!startsAt||!endsAt))invalid("A vehicle reservation requires a complete, increasing time window.");
  if(!Array.isArray(input.stops)||input.stops.length<2||input.stops.length>12)invalid("Keep between two and twelve existing stops.");
  const stops=input.stops.map(raw=>{const stop=record(raw);return {id:uuid(stop.id,"Stop"),name:text(stop.name,"Stop name",160),address:text(stop.address,"Address",500),plannedAt:instant(stop.plannedAt,"Stop planned time")};});
  if(new Set(stops.map(stop=>stop.id)).size!==stops.length)invalid("Each stop must appear once.");
  return {...base,movementId,vehicleId,startsAt,endsAt,containerReference:typeof input.containerReference==="string"?text(input.containerReference||" ","Container reference",80,0):null,instructions:typeof input.instructions==="string"?text(input.instructions,"Instructions",2000,0):"",stops};
 }
 if(action==="handling"){
  const enabled=input.reeferEnabled===true;
  if(enabled&&(typeof input.setpointC!=="number"||!Number.isFinite(input.setpointC)||input.setpointC< -100||input.setpointC>100||typeof input.toleranceC!=="number"||!Number.isFinite(input.toleranceC)||input.toleranceC<0||input.toleranceC>100||!Number.isSafeInteger(input.checkIntervalMinutes)||Number(input.checkIntervalMinutes)<1||Number(input.checkIntervalMinutes)>10080))invalid("Enter explicit Celsius setpoint/tolerance and check interval; no operating defaults are assumed.");
  return {...base,movementId,reeferEnabled:enabled,setpointC:enabled?input.setpointC:null,toleranceC:enabled?input.toleranceC:null,checkIntervalMinutes:enabled?input.checkIntervalMinutes:null,instructions:typeof input.instructions==="string"?text(input.instructions,"Handling instructions",2000,0):""};
 }
 if(action==="allocation"){
  if(!Number.isSafeInteger(input.cargoIndex)||Number(input.cargoIndex)<0||Number(input.cargoIndex)>49)invalid("Select a cargo item.");
  return {...base,movementId,stopId:uuid(input.stopId,"Delivery stop"),cargoIndex:Number(input.cargoIndex),expected:quantity(input.expected,"Expected quantity",true)};
 }
 if(action==="reconcile")return {...base,movementId,allocationId:uuid(input.allocationId,"Allocation"),received:quantity(input.received,"Received quantity",true),damaged:quantity(input.damaged,"Damaged quantity",true),sourceDocumentId:uuid(input.sourceDocumentId,"Reviewed evidence")};
 invalid("Unsupported planning action.");
}

import { DomainError } from "./errors";
export const CARGO_UNITS=["packages","pallets","containers","kg","tonnes","litres","units"] as const;
export type CargoItem={name:string;quantity:number;unit:typeof CARGO_UNITS[number];unNumber?:string};
export function routeClassification(input:Record<string,unknown>) {
 const result:{geography?:"domestic"|"cross_border";tradeProcess?:"import"|"export"|"none"}={};
 if(input.geography!=null&&input.geography!==""){
  if(input.geography!=="domestic"&&input.geography!=="cross_border")throw new DomainError("INVALID_INPUT","Choose domestic or cross-border geography.");result.geography=input.geography;
 }
 if(input.tradeProcess!=null&&input.tradeProcess!==""){
  if(!["import","export","none"].includes(String(input.tradeProcess)))throw new DomainError("INVALID_INPUT","Choose the trade process.");result.tradeProcess=input.tradeProcess as "import"|"export"|"none";
 }
 return result;
}
export function parseCargoItems(input:unknown):CargoItem[] {
 if(!Array.isArray(input)||input.length<1||input.length>50)throw new DomainError("INVALID_INPUT","Record between one and fifty cargo items.");
 return input.map(raw=>{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new DomainError("INVALID_INPUT","Check the cargo item.");
  const row=raw as Record<string,unknown>,quantity=row.quantity;
  if(typeof row.name!=="string"||!row.name.trim()||row.name.trim().length>160||typeof quantity!=="number"||!Number.isFinite(quantity)||quantity<=0||quantity>1e9||Math.abs(quantity*1000-Math.round(quantity*1000))>1e-5||!(CARGO_UNITS as readonly unknown[]).includes(row.unit))throw new DomainError("INVALID_INPUT","Each cargo item needs a description, positive quantity (up to three decimals) and unit.");
  const unNumber=typeof row.unNumber==="string"?row.unNumber.trim().toUpperCase():undefined;
  if(unNumber&&!/^UN\d{4}$/.test(unNumber))throw new DomainError("INVALID_INPUT","Use a UN number such as UN1993.");
  return {name:row.name.trim(),quantity,unit:row.unit as CargoItem["unit"],...(unNumber?{unNumber}:{})};
 });
}

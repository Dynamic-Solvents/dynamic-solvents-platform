/** Deterministic, conservative text extraction; candidates never constitute verified dispatch instructions. */
export const INSTRUCTION_PARSER_VERSION="transport-work-order-v1";
export type InstructionExtraction={parserVersion:string;supported:boolean;sourceReference:string|null;fields:Record<string,unknown>;issues:string[]};
export function parseInstructionPages(pages:unknown):InstructionExtraction{
 if(!Array.isArray(pages)||pages.length<1||pages.length>100||pages.some(page=>typeof page!=="string")||pages.join("\n").length>250000)throw new Error("Unsupported or oversized PDF text.");
 const text=pages.join("\n").replace(/\r/g,""),lines=text.split("\n").map(line=>line.trim()).filter(Boolean);
 const issues:string[]=[];
 const supported=/transport(?:ation)?\s+work\s*order/i.test(text);
 const reference=text.match(/\bCPT\d{5,12}\b/i)?.[0]?.toUpperCase()??null;
 const value=(labels:string)=>{const expression=new RegExp(`^(?:${labels})\\s*[:#]\\s*(.{1,500})$`,"i"),matches=lines.flatMap(line=>{const match=line.match(expression);return match?[match[1].trim()]:[];});const distinct=[...new Set(matches)];if(distinct.length>1){issues.push(`Multiple values found for ${labels.split("|")[0]}; compare the source.`);return null;}return distinct[0]??null;};
 const fields:Record<string,unknown>={};
 if(reference)fields.customerReference=reference;
 if(!supported)issues.push("PDF text does not match the supported transportation work-order heading. Enter the draft manually from the scanned source.");
 const client=value("Client|Customer|Bill to"),booking=value("Booking(?: reference| number| no\\.?)?"),voyage=value("Voyage(?: reference| number)?|Vessel / voyage"),cargo=value("Cargo(?: description)?|Commodity|Goods description");
 if(client)fields.clientName=client;if(booking)fields.bookingReference=booking;if(voyage)fields.voyageReference=voyage;if(cargo)fields.cargoSummary=cargo;
 const container=value("Container(?: number| no\\.?| reference)?|Equipment(?: number| reference)?");
 if(container&&/^[A-Z]{4}\s?\d{7}$/i.test(container))fields.containerReference=container.replace(/\s/g,"").toUpperCase();else issues.push("Container/equipment identity is missing or not confirmed; draft creation is allowed but dispatch requires verification.");
 const reefer=/\breefer\b|refrigerat(?:ed|ion)|temperature|celsius|fahrenheit/i.test(text);if(reefer){fields.serviceType="reefer";fields.handlingRequirements=["reefer"];issues.push("Confirm the shipper’s reefer setpoint, unit, tolerance and required check interval; extracted temperatures are not operating instructions.");}
 if(/(?:0(?:\.0+)?\s*(?:°?\s*[CF]|Celsius|Fahrenheit))|(?:Celsius|Fahrenheit)\s*[:=]?\s*0(?:\.0+)?/i.test(text)&&/celsius|°?\bC\b/i.test(text)&&/fahrenheit|°?\bF\b/i.test(text))issues.push("Celsius and Fahrenheit zero values are ambiguous and are not equivalent. Obtain confirmed instructions before readiness.");
 const handling=value("Special (?:handling|instructions)|Handling instructions");if(handling)fields.specialInstructions=handling;
 const stops=[{type:"pickup",label:"Origin|Pickup|Collection|Depot origin"},{type:"customer",label:"Customer stop|Intermediate stop"},{type:"terminal",label:"Terminal destination|Terminal|Destination|Delivery"}].flatMap(definition=>{const name=value(definition.label);if(!name)return [];const address=value(`${definition.label.split("|").map(label=>`${label} address`).join("|")}`);if(!address)issues.push(`Confirm the full address for ${name}; a location name alone is insufficient for dispatch.`);return [{type:definition.type,name,address:address??""}];});
 if(stops.length)fields.stops=stops;
 const weight=value("Gross weight|Cargo weight|Weight");if(weight){const match=weight.match(/^(\d+(?:\.\d{1,3})?)\s*(kg|kgs|tonnes?|tons?)$/i);if(match&&Number(match[1])>0)fields.cargoItems=[{name:cargo??"Cargo — confirm description",quantity:Number(match[1]),unit:/^kg/i.test(match[2])?"kg":"tonnes"}];else issues.push("Cargo weight/unit could not be parsed safely; enter verified quantities manually.");}
 if(!reference)issues.push("No stable CPT source reference found. Check duplicates before accepting this instruction.");
 if(!client)issues.push("Confirm the client company.");if(!cargo)issues.push("Confirm the cargo description and quantities.");if(stops.length<2)issues.push("Complete and verify the ordered route; at least two stops are required.");
 issues.push("Geography, customs/trade process, primary/backup owners and all extracted fields require staff review. Rates and charge lines are never imported as accounting entries.");
 return {parserVersion:INSTRUCTION_PARSER_VERSION,supported,sourceReference:reference,fields:supported?fields:{},issues:[...new Set(issues)]};
}

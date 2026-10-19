export const APPOINTMENT_FIELDS=["partner_id","movement_id","amount_minor","currency","requested_pickup","scope","source_document_id"] as const;
export type AppointmentSnapshot=Partial<Record<typeof APPOINTMENT_FIELDS[number],string|number|null>>;
export function appointmentSnapshot(value:unknown):AppointmentSnapshot{
 if(!value||typeof value!=="object"||Array.isArray(value))return {};
 const record=value as Record<string,unknown>;return Object.fromEntries(APPOINTMENT_FIELDS.flatMap(key=>{const field=record[key];return typeof field==="string"||typeof field==="number"||field===null?[[key,field]]:[];}));
}
export function appointmentChanges(before:AppointmentSnapshot,after:AppointmentSnapshot){return APPOINTMENT_FIELDS.filter(key=>before[key]!==after[key]).map(key=>({field:key,before:before[key]??null,after:after[key]??null}));}

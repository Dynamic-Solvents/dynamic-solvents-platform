import { DomainError } from "./errors";
const validUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function parseBookingMessage(value: unknown) {
 const input = value as Record<string, unknown>;
 if (!input || typeof input !== "object" || Array.isArray(input) || !validUuid(input.id) || !Number.isSafeInteger(input.expectedVersion) || Number(input.expectedVersion)<1 || typeof input.body!=="string" || input.body.trim().length<3 || input.body.trim().length>2000)
  throw new DomainError("INVALID_INPUT","Include the current booking and a message of 3 to 2,000 characters.");
 return {id:input.id,expectedVersion:Number(input.expectedVersion),body:input.body.trim()};
}

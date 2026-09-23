import { DomainError } from "./errors";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STOP_TYPES = new Set(["pickup","delivery","terminal","depot","customer","border","other"]);
const HANDLING = new Set(["reefer","bonded","non_bonded","dangerous_goods"]);
const FACTS = new Set(["cargo_checked","carrier_release","customs_cleared","terminal_available","empty_container_collected","vgm_cutoff","terminal_acceptance","reefer_setpoint","dangerous_goods_docs","bonded_docs"]);

function object(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new DomainError("INVALID_INPUT", "An object is required.");
  return value as Record<string, unknown>;
}
function id(value: unknown, field: string) {
  if (typeof value !== "string" || !UUID.test(value)) throw new DomainError("INVALID_INPUT", `${field} must be a UUID.`);
  return value;
}
function version(value: unknown, field: string) {
  if (!Number.isInteger(value) || Number(value) < 1) throw new DomainError("INVALID_INPUT", `${field} must be positive.`);
  return Number(value);
}
function field(value: unknown, name: string, max: number) {
  if (typeof value !== "string" || value.trim().length < 1 || value.trim().length > max)
    throw new DomainError("INVALID_INPUT", `${name} is required.`);
  return value.trim();
}
export function parseAddMovement(value: unknown) {
  const input = object(value);
  if (!Array.isArray(input.stops) || input.stops.length < 2 || input.stops.length > 12)
    throw new DomainError("INVALID_INPUT", "Two to twelve stops are required.");
  const stops = input.stops.map((raw) => {
    const stop = object(raw); const type = field(stop.type,"stop.type",30);
    if (!STOP_TYPES.has(type)) throw new DomainError("INVALID_INPUT", "Unsupported stop type.");
    return { type, name: field(stop.name,"stop.name",160), address: field(stop.address,"stop.address",500) };
  });
  if (!Array.isArray(input.handlingRequirements) || input.handlingRequirements.length > 8 ||
    input.handlingRequirements.some((item) => typeof item !== "string" || !HANDLING.has(item)))
    throw new DomainError("INVALID_INPUT", "Unsupported handling requirement.");
  const containerReference = input.containerReference === undefined || input.containerReference === "" ? null : field(input.containerReference,"containerReference",32);
  return { jobId: id(input.jobId,"jobId"), expectedVersion: version(input.expectedVersion,"expectedVersion"),
    stops, handlingRequirements: [...new Set(input.handlingRequirements as string[])], containerReference };
}
export function parseMovementAction(value: unknown) {
  const input = object(value); const action = field(input.action,"action",32);
  const movementId = id(input.movementId,"movementId");
  if (action === "readiness") {
    const code = field(input.code,"code",40);
    if (!FACTS.has(code)) throw new DomainError("INVALID_INPUT", "Unsupported readiness fact.");
    return { action, movementId, code, documentId: input.documentId ? id(input.documentId,"documentId") : null,
      note: field(input.note,"note",500) };
  }
  if (!["mark_ready","dispatch","complete","cancel"].includes(action)) throw new DomainError("INVALID_INPUT", "Unsupported movement action.");
  return { action, movementId, expectedMovementVersion: version(input.expectedMovementVersion,"expectedMovementVersion"),
    expectedJobVersion: version(input.expectedJobVersion,"expectedJobVersion") };
}

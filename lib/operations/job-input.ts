import { routeClassification,parseCargoItems,type CargoItem } from "./cargo";
import { DomainError } from "./errors";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SERVICES = new Set(["containerised", "bulk", "reefer", "general_road"]);
const DIRECTIONS = new Set(["import", "export", "domestic", "cross_border"]);
const HANDLING = new Set(["reefer", "bonded", "non_bonded", "dangerous_goods", "import", "export"]);
const STOP_TYPES = new Set(["pickup", "delivery", "terminal", "depot", "customer", "border", "other"]);
const ACTIONS = new Set(["accept", "plan", "mark_ready", "dispatch", "complete", "close", "cancel"]);

export type CreateJobInput = Readonly<{
  clientName: string;
  customerReference?: string;
  serviceType: "containerised" | "bulk" | "reefer" | "general_road";
  direction: "import" | "export" | "domestic" | "cross_border";
  cargoSummary: string;
  geography?: "domestic"|"cross_border";
  tradeProcess?: "import"|"export"|"none";
  cargoItems?: readonly CargoItem[];
  containerReference?: string;
  handlingRequirements: readonly string[];
  primaryOwnerId: string;
  backupOwnerId: string;
  stops: readonly Readonly<{ type: string; name: string; address: string }>[];
}>;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new DomainError("INVALID_INPUT", "A job object is required.");
  return value as Record<string, unknown>;
}

function text(value: unknown, field: string, max = 240): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new DomainError("INVALID_INPUT", `${field} is required and must be at most ${max} characters.`, { field });
  return value.trim();
}

function optionalText(value: unknown, field: string, max = 160): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return text(value, field, max);
}

function uuid(value: unknown, field: string): string {
  const parsed = text(value, field, 36);
  if (!UUID.test(parsed)) throw new DomainError("INVALID_INPUT", `${field} must be a UUID.`, { field });
  return parsed;
}

export function parseCreateJobInput(value: unknown): CreateJobInput {
  const input = object(value);
  const serviceType = text(input.serviceType, "serviceType", 40);
  const direction = text(input.direction, "direction", 40);
  if (!SERVICES.has(serviceType) || !DIRECTIONS.has(direction)) throw new DomainError("INVALID_INPUT", "Unsupported service or direction.");
  if (!Array.isArray(input.handlingRequirements) || input.handlingRequirements.length > 8)
    throw new DomainError("INVALID_INPUT", "handlingRequirements must be a bounded list.");
  const handlingRequirements = [...new Set(input.handlingRequirements.map((item) => text(item, "handlingRequirements", 40)))];
  if (handlingRequirements.some((item) => !HANDLING.has(item))) throw new DomainError("INVALID_INPUT", "Unsupported handling requirement.");
  if (!Array.isArray(input.stops) || input.stops.length < 2 || input.stops.length > 12)
    throw new DomainError("INVALID_INPUT", "A route requires between two and twelve stops.");
  const stops = input.stops.map((raw) => {
    const stop = object(raw);
    const type = text(stop.type, "stop.type", 30);
    if (!STOP_TYPES.has(type)) throw new DomainError("INVALID_INPUT", "Unsupported stop type.");
    return Object.freeze({ type, name: text(stop.name, "stop.name", 160), address: text(stop.address, "stop.address", 500) });
  });
  const primaryOwnerId = uuid(input.primaryOwnerId, "primaryOwnerId");
  const backupOwnerId = uuid(input.backupOwnerId, "backupOwnerId");
  if (primaryOwnerId === backupOwnerId) throw new DomainError("INVALID_INPUT", "Primary and backup owners must differ.");
  return Object.freeze({
    clientName: text(input.clientName, "clientName", 160),
    customerReference: optionalText(input.customerReference, "customerReference"),
    serviceType: serviceType as CreateJobInput["serviceType"],
    direction: direction as CreateJobInput["direction"],
    cargoSummary: text(input.cargoSummary, "cargoSummary", 500),
    ...routeClassification(input),
    ...(input.cargoItems===undefined?{}:{cargoItems:parseCargoItems(input.cargoItems)}),
    containerReference: optionalText(input.containerReference, "containerReference", 32),
    handlingRequirements: Object.freeze(handlingRequirements), primaryOwnerId, backupOwnerId,
    stops: Object.freeze(stops),
  });
}

export function parseJobCommand(value: unknown) {
  const input = object(value);
  const action = text(input.action, "action", 30);
  if (!ACTIONS.has(action)) throw new DomainError("INVALID_INPUT", "Unsupported job command.");
  if (!Number.isInteger(input.expectedVersion) || Number(input.expectedVersion) < 1)
    throw new DomainError("INVALID_INPUT", "expectedVersion must be a positive integer.");
  const evidenceReference = action === "close" ? text(input.evidenceReference, "evidenceReference", 240) : undefined;
  return Object.freeze({ jobId: uuid(input.jobId, "jobId"), expectedVersion: Number(input.expectedVersion), action, ...(evidenceReference ? { evidenceReference } : {}) });
}

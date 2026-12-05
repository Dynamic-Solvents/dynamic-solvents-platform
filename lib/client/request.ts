export const requestTypes = { quote: "Get a quote", booking: "Book a shipment", change: "Change an existing shipment" } as const;
export const services = { containerised: "Containerised", bulk: "Bulk", reefer: "Refrigerated", general_road: "General road" } as const;
export const deadlines = { none: "No deadline", date_only: "Date known, time unknown", time_given: "Date and time known" } as const;
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const date = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;

export function parseRequest(get: (key: string) => unknown) {
  const field = (key: string) => { const v = get(key); return typeof v === "string" ? v.trim() : ""; };
  const requestType = field("requestType"), requestedDate = field("requestedDate"), reference = field("reference"), notes = field("notes");
  const deadlineKind = field("deadlineKind"), booking = requestType !== "change", jobId = booking ? null : field("jobId");
  const deadlineDate = deadlineKind === "none" ? null : field("deadlineDate");
  const deadlineTime = deadlineKind === "time_given" ? field("deadlineTime") : null;
  const service = booking ? field("service") : null;
  const origin = booking ? field("origin") : null, destination = booking ? field("destination") : null, cargo = booking ? field("cargo") : null;
  const container = service === "containerised" || service === "reefer";
  const containerCount = container ? Number(field("containerCount")) : null, containerSize = container ? Number(field("containerSize")) : null;
  const key = field("submissionKey");
  if (!uuid.test(key) || !Object.hasOwn(requestTypes, requestType) || !date(requestedDate) || reference.length > 120 || notes.length > 2000) return null;
  if (!Object.hasOwn(deadlines, deadlineKind) || (deadlineDate !== null && (!date(deadlineDate) || deadlineDate < requestedDate)) ||
    (deadlineTime !== null && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(deadlineTime))) return null;
  if (jobId !== null && (!uuid.test(jobId) || notes.length < 10)) return null;
  if (booking && (!reference || !service || !Object.hasOwn(services, service) || !origin || origin.length < 2 || origin.length > 160 ||
    !destination || destination.length < 2 || destination.length > 160 || !cargo || cargo.length < 2 || cargo.length > 500)) return null;
  if (container && (!Number.isInteger(containerCount) || containerCount! < 1 || containerCount! > 99 || ![20, 40, 45].includes(containerSize!))) return null;
  return { key, payload: { requestType, reference, jobId, requestedDate, service, origin, destination, cargo, containerCount,
    containerSize, deadlineKind, deadlineDate, deadlineTime, notes } };
}

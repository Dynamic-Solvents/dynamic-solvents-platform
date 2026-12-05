const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const MAX_PROOF_BYTES = 2 * 1024 * 1024;
export const DRIVER_COOKIE = "ds_driver_session";
/** The WP-5 driver page. /driver/ itself is served by the legacy static app in public/driver. */
export const DRIVER_TASK_PATH = "/driver/task";
/** The link a driver receives: the WP-5 page when it is switched on, else the legacy static app. */
export function driverLink(origin: string, secret: string, env: Record<string, string | undefined> = process.env): string {
  return env.DRIVER_WORKSPACE_ENABLED === "1" ? `${origin}/driver/${secret}` : `${origin}/driver/#${secret}`;
}
export const DRIVER_KINDS = ["acknowledge", "arrived", "collected", "problem", "reefer_check", "completion"] as const;
export type DriverKind = typeof DRIVER_KINDS[number];
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request.");
  return value as Record<string, unknown>;
}
export function uuid(value: unknown): string {
  if (typeof value !== "string" || !uuidPattern.test(value)) throw new Error("Invalid record identifier.");
  return value;
}
export function boundedText(value: unknown, max: number, required = true): string {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) throw new Error("Check the required text fields.");
  return value.trim();
}
export function parseDriverReport(raw: unknown) {
  const v = record(raw);
  const kind = boundedText(v.kind, 24) as DriverKind;
  if (!DRIVER_KINDS.includes(kind)) throw new Error("Choose a supported progress action.");
  if (typeof v.occurredAt !== "string" || !/T.*(Z|[+-]\d\d:\d\d)$/.test(v.occurredAt) || !Number.isFinite(Date.parse(v.occurredAt)) || Date.parse(v.occurredAt) > Date.now() + 300000) throw new Error("A valid observation time is required.");
  const note = boundedText(v.note ?? "", 1000, kind === "problem");
  const stopId = ["arrived", "collected"].includes(kind) ? uuid(v.stopId) : null;
  const temperature = kind === "reefer_check" ? v.temperature : null;
  const unit = kind === "reefer_check" ? v.unit : null;
  if (kind === "reefer_check" && (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < -100 || temperature > 200 || !["C", "F"].includes(String(unit)))) throw new Error("Enter a temperature and select Celsius or Fahrenheit.");
  return { id: uuid(v.id), grantId: uuid(v.grantId), kind, occurredAt: new Date(v.occurredAt).toISOString(), note, stopId, temperature, unit };
}
export function parseAssignment(raw: unknown) {
  const v = record(raw);
  const expiresAt = boundedText(v.expiresAt, 40);
  const expiry = Date.parse(expiresAt);
  if (!Number.isFinite(expiry) || expiry <= Date.now() || expiry > Date.now() + 7 * 86400000) throw new Error("Access must expire within seven days.");
  if (!Number.isInteger(v.expectedVersion) || Number(v.expectedVersion) < 1) throw new Error("Reload the current job version.");
  if (!["driver", "subcontractor"].includes(String(v.assigneeType))) throw new Error("Choose driver or subcontractor.");
  return { movementId: uuid(v.movementId), expectedVersion: Number(v.expectedVersion), assigneeType: String(v.assigneeType), assigneeName: boundedText(v.assigneeName, 160), driverMembershipId: v.assigneeType === "driver" ? uuid(v.driverMembershipId) : null, vehicleReference: boundedText(v.vehicleReference, 80), instructions: boundedText(v.instructions ?? "", 2000, false), operationsContact: boundedText(v.operationsContact, 200), expiresAt: new Date(expiry).toISOString() };
}
export async function sha256(value: string | Uint8Array): Promise<string> {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)))).map((n) => n.toString(16).padStart(2, "0")).join("");
}
export function randomSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32))).map((n) => n.toString(16).padStart(2, "0")).join("");
}
export function validSecret(value: unknown): value is string { return typeof value === "string" && /^[a-f0-9]{64}$/.test(value); }
export function parseProof(raw: unknown): { bytes: Uint8Array; mime: string } | null {
  if (raw === undefined || raw === null) return null;
  const v = record(raw);
  if (typeof v.base64 !== "string" || v.base64.length > Math.ceil(MAX_PROOF_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.base64)) throw new Error("Proof must be a JPEG, PNG or PDF under 2 MB.");
  let binary: string;
  try { binary = atob(v.base64); } catch { throw new Error("Invalid proof encoding."); }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > MAX_PROOF_BYTES) throw new Error("Proof must be under 2 MB.");
  const header = Array.from(bytes.slice(0, 8)).join(",");
  const mime = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "image/jpeg" : header === "137,80,78,71,13,10,26,10" ? "image/png" : binary.startsWith("%PDF-") ? "application/pdf" : null;
  if (!mime || mime !== v.mime) throw new Error("Proof file type does not match its contents.");
  return { bytes, mime };
}

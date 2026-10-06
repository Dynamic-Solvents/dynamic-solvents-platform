import { readLimitedJson } from "../enquiries/read-limited-json";
import { DomainError } from "./errors";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

export function submissionKey(request: Request): string | null {
  const value = request.headers.get("idempotency-key");
  return value && UUID.test(value) ? value.toLowerCase() : null;
}

function invalid(message: string): never {
  throw new DomainError("INVALID_INPUT", message);
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid("A submission object is required.");
  return value as Record<string, unknown>;
}

function uuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !UUID.test(value)) invalid(`${field} must be a valid identifier.`);
  return value.toLowerCase();
}

function optionalUuid(value: unknown, field: string): string | null {
  return value === undefined || value === null || value === "" ? null : uuid(value, field);
}

function text(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max)
    invalid(`${field} must contain ${min}–${max} characters.`);
  return value.trim();
}

function instant(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 64 || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    || !Number.isFinite(Date.parse(value))) invalid(`${field} must be a valid date and time with a time zone.`);
  return new Date(value).toISOString();
}

export function parseChargeSubmission(value: unknown) {
  const input = record(value);
  const currency = text(input.currency, "Currency", 3, 3).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) invalid("Currency must be a three-letter ISO code.");
  if (!Number.isSafeInteger(input.amountMinor) || Number(input.amountMinor) < 0)
    invalid("Amount must be a non-negative whole number of minor units.");
  return {
    jobId: uuid(input.jobId, "Job"), movementId: optionalUuid(input.movementId, "Movement"),
    sourceDocumentId: uuid(input.sourceDocumentId, "Source document"),
    supersedesId: optionalUuid(input.supersedesId, "Earlier charge"),
    amountMinor: Number(input.amountMinor), currency, description: text(input.description, "Description", 3, 240),
  };
}

export function parseClientRequestSubmission(value: unknown) {
  const input = record(value);
  return { reference: text(input.reference, "Reference", 1, 120), details: text(input.details, "Details", 10, 2000) };
}

export function parseClientPublicationSubmission(value: unknown) {
  const input = record(value);
  const command = input.command;
  const payload: Record<string, string | null> = { jobId: uuid(input.jobId, "Job") };
  if (command === "link_job") {
    payload.clientId = uuid(input.clientId, "Client");
    // This identifies the client's business request, not the HTTP submission.
    payload.requestId = optionalUuid(input.requestId, "Client request");
  } else if (command === "milestone") {
    payload.label = text(input.label, "Public update", 2, 160);
    payload.occurredAt = instant(input.occurredAt, "Occurred at");
    payload.confirmedEtaAt = instant(input.confirmedEtaAt, "Confirmed ETA");
  } else if (command === "share") {
    payload.documentId = uuid(input.documentId, "Document");
    payload.displayName = text(input.displayName, "Client file name", 1, 160);
  } else if (command === "revoke_share") {
    payload.shareId = uuid(input.shareId, "Share");
  } else invalid("Invalid client publication command.");
  payload.command = command;
  return { command, payload };
}

export function parseClientInvitationSubmission(value: unknown) {
  const input = record(value);
  const email = text(input.email, "Email", 3, 254).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) invalid("Enter a valid email address.");
  if (input.role !== "viewer" && input.role !== "client_admin") invalid("Select a valid client access role.");
  return { clientId: uuid(input.clientId, "Client"), email, role: input.role };
}

type RpcResult = { data: unknown; error: unknown };
type SubmissionOptions<T> = {
  maxBytes: number;
  parse(value: unknown): T;
  execute(input: T, key: string): PromiseLike<RpcResult>;
  resultKey: "job" | "request" | "id";
  successStatus?: number;
  failureMessage: string;
};

function failure(message: string, status: number, code: string) {
  return Response.json({ error: message, code }, { status, headers: PRIVATE_HEADERS });
}

function databaseCode(error: unknown): string | null {
  return error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : null;
}

/** Authorization and origin checks precede this shared POST boundary in each route. */
export async function handleSubmission<T>(request: Request, options: SubmissionOptions<T>): Promise<Response> {
  const key = submissionKey(request);
  if (!key) return failure("A valid submission identifier is required. Refresh the form and try again.", 400, "INVALID_SUBMISSION_KEY");
  const body = await readLimitedJson(request, options.maxBytes);
  if (!body.ok) return failure("Invalid submission.", body.reason === "too_large" ? 413 : 400, "INVALID_INPUT");
  try {
    const { data, error } = await options.execute(options.parse(body.value), key);
    if (error) throw error;
    const result = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : null;
    const value = result?.[options.resultKey];
    const resultId = options.resultKey === "id" ? value
      : value && typeof value === "object" && "id" in value ? value.id : null;
    if (!result || typeof result.replayed !== "boolean" || typeof resultId !== "string" || !UUID.test(resultId))
      return failure("The submission result could not be confirmed. Retry this submission to check it safely.", 503, "SUBMISSION_UNCONFIRMED");
    return Response.json(result, { status: result.replayed ? 200 : options.successStatus ?? 201, headers: PRIVATE_HEADERS });
  } catch (error) {
    if (error instanceof DomainError) return failure(error.message, 400, "INVALID_INPUT");
    const code = databaseCode(error);
    if (code === "PT409") return failure("This submission identifier was already used with different information. Check the original submission before starting another.", 409, "IDEMPOTENCY_CONFLICT");
    if (code === "PT410") return failure("This invitation was replaced. Start a new invitation if access is still needed.", 410, "INVITATION_SUPERSEDED");
    if (code === "42501") return failure("Current workspace access is required.", 403, "ACCESS_REQUIRED");
    if (code === "PT400" || code === "22023" || code === "22P02") return failure("Invalid submission.", 400, "INVALID_INPUT");
    if (code === "23514" || code === "P0002" || code === "40001" || code === "23505")
      return failure(options.failureMessage, 409, "COMMAND_CONFLICT");
    return failure("The connection could not confirm this submission. Keep your entries and retry the same submission.", 503, "SUBMISSION_UNCONFIRMED");
  }
}

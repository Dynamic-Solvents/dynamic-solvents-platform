import { parseCreateJobInput } from "../operations/job-input";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(["assign", "note", "progress", "await_customer", "close", "convert", "reopen"]);

export function parseEnquiryCommand(raw: unknown, deferFollowupWindowToDatabase=false) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid enquiry command.");
  const value = raw as Record<string, unknown>;
  if (typeof value.enquiryId !== "string" || !UUID.test(value.enquiryId) ||
    !Number.isInteger(value.expectedVersion) || Number(value.expectedVersion) < 1 ||
    typeof value.action !== "string" || !ACTIONS.has(value.action)) throw new Error("Invalid enquiry command.");
  const text = typeof value.note === "string" ? value.note.trim() : "";
  if (text.length > 4000 || (["note", "await_customer", "close", "convert", "reopen"].includes(value.action) && !text))
    throw new Error("A note is required, up to 4,000 characters.");
  const followup = typeof value.followupAt === "string" ? new Date(value.followupAt) : null;
  if (["assign", "progress", "await_customer", "reopen"].includes(value.action) &&
    (!followup || Number.isNaN(followup.getTime()) || (!deferFollowupWindowToDatabase && followup.getTime() <= Date.now())))
    throw new Error("Choose a future follow-up time.");
  if (["assign", "reopen"].includes(value.action) && (typeof value.assigneeId !== "string" || !UUID.test(value.assigneeId)))
    throw new Error("Choose a staff assignee.");
  if (value.action === "close" && !["declined", "spam", "resolved"].includes(String(value.outcome)))
    throw new Error("Choose a closure outcome.");
  if (value.action === "convert" && (typeof value.conversionKey !== "string" || !UUID.test(value.conversionKey)))
    throw new Error("A conversion request key is required.");
  const job = value.action === "convert" ? parseCreateJobInput(value.job) : null;
  return {
    p_enquiry_id: value.enquiryId, p_expected_version: value.expectedVersion, p_action: value.action,
    p_assignee_id: ["assign", "reopen"].includes(value.action) ? value.assigneeId : null,
    p_followup_at: followup?.toISOString() ?? null,
    p_note: text || null,
    p_outcome: value.action === "close" ? value.outcome : null,
    p_conversion_key: value.action === "convert" ? value.conversionKey : null,
    p_job_input: job,
  };
}

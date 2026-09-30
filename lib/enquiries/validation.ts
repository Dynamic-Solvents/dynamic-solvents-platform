export type EnquiryKind = "contact" | "quote";

export type ValidEnquiry = {
  kind: EnquiryKind;
  idempotencyKey: string;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  subject: string;
  message: string;
  details: Record<string, string | boolean>;
};

export type EnquiryFieldErrors = Record<string, string>;

export type ParseResult =
  | { ok: true; value: ValidEnquiry }
  | { ok: false; fieldErrors: EnquiryFieldErrors }
  | { ok: false; bot: true };

const rawText = (value: unknown) => typeof value === "string" ? value.trim() : "";
const text = (value: unknown, max: number) => rawText(value).slice(0, max);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const acceptedConsent = (value: unknown) => value === true || value === "on";

export function parseEnquiry(input: unknown): ParseResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) return invalid({ form: "Please refresh the page and try again." });
  const source = input as Record<string, unknown>;
  if (rawText(source.website)) return { ok: false, bot: true };

  const errors: EnquiryFieldErrors = {};
  const kind = source.kind === "contact" || source.kind === "quote" ? source.kind : null;
  const idempotencyKey = text(source.idempotencyKey, 36);
  const name = rawText(source.name);
  const email = rawText(source.email).toLowerCase();
  const companyInput = rawText(source.company);
  const phoneInput = rawText(source.phone);
  const company = companyInput.slice(0, 160) || null;
  const phone = phoneInput.slice(0, 40) || null;

  if (!kind || !uuidPattern.test(idempotencyKey)) errors.form = "Please refresh the page and try again.";
  if (name.length < 2) errors.name = "Enter your full name.";
  else if (name.length > 120) errors.name = "Keep your name under 120 characters.";
  if (!emailPattern.test(email) || email.length > 254) errors.email = "Enter a valid email address.";
  if (!acceptedConsent(source.consent)) errors.consent = "Please agree before sending your enquiry.";

  if (kind === "quote") {
    if (!companyInput) errors.company = "Enter your company name.";
    else if (companyInput.length > 160) errors.company = "Keep your company name under 160 characters.";
    if (!phoneInput) errors.phone = "Enter your phone number.";
    else if (phoneInput.length > 40) errors.phone = "Keep your phone number under 40 characters.";
  } else if (companyInput.length > 160) {
    errors.company = "Keep your company name under 160 characters.";
  }
  if (phoneInput.length > 40) errors.phone = "Keep your phone number under 40 characters.";

  if (!kind) return invalid(errors);

  if (kind === "contact") {
    const subject = text(source.enquiryType, 80) || "General enquiry";
    const message = rawText(source.message);
    if (message.length < 10) errors.message = "Enter at least 10 characters.";
    else if (message.length > 4000) errors.message = "Keep your message under 4,000 characters.";
    if (Object.keys(errors).length) return invalid(errors);
    return {
      ok: true,
      value: {
        kind,
        idempotencyKey,
        name: name.slice(0, 120),
        email,
        company,
        phone,
        subject,
        message,
        details: {},
      },
    };
  }

  const required = ["serviceType", "cargo", "collection", "delivery", "date"] as const;
  const quoteFieldErrors: Record<(typeof required)[number], string> = {
    serviceType: "Choose a service type.",
    cargo: "Enter a cargo description.",
    collection: "Enter a collection address.",
    delivery: "Enter a delivery address.",
    date: "Choose a preferred collection date.",
  };
  for (const field of required) {
    const value = rawText(source[field]);
    if (value.length < 2) errors[field] = quoteFieldErrors[field];
    else if (value.length > 500) errors[field] = "Keep this detail under 500 characters.";
  }
  const notes = rawText(source.notes);
  if (notes.length > 4000) errors.notes = "Keep additional information under 4,000 characters.";
  if (Object.keys(errors).length) return invalid(errors);

  const details = Object.fromEntries([
    ...required.map((field) => [field, text(source[field], 500)]),
    ["deadline", text(source.deadline, 20)],
    ["bonded", source.bonded === true],
    ["reefer", source.reefer === true],
    ["dangerousGoods", source.dangerousGoods === true],
    ["importExport", source.importExport === true],
  ]);
  return {
    ok: true,
    value: {
      kind,
      idempotencyKey,
      name: name.slice(0, 120),
      email,
      company,
      phone,
      subject: `Quote request: ${details.serviceType}`,
      message: notes || "No additional information supplied.",
      details,
    },
  };
}

function invalid(fieldErrors: EnquiryFieldErrors): ParseResult {
  return { ok: false, fieldErrors };
}

export function tooManyRequests(attempts: Date[], now = new Date(), limit = 5, windowMinutes = 60) {
  const threshold = now.getTime() - windowMinutes * 60_000;
  return attempts.filter((attempt) => attempt.getTime() >= threshold).length >= limit;
}

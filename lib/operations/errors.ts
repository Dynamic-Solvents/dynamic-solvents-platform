export type DomainErrorCode =
  | "INVALID_INPUT"
  | "INVALID_STATUS_TRANSITION"
  | "READINESS_REQUIREMENTS_MISSING"
  | "CLOSURE_EVIDENCE_REQUIRED"
  | "ALERT_NOT_ACTIONABLE";

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: DomainErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

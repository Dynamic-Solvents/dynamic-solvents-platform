import { DomainError } from "./errors";

export function requireNonEmpty(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new DomainError("INVALID_INPUT", `${field} is required.`, { field });
  }
  return normalized;
}

export function parseInstant(value: string, field: string): number {
  const instant = Date.parse(value);
  if (!Number.isFinite(instant)) {
    throw new DomainError("INVALID_INPUT", `${field} must be a valid date-time.`, {
      field,
      value,
    });
  }
  return instant;
}

export function freeze<T extends object>(value: T): Readonly<T> {
  return Object.freeze(value);
}

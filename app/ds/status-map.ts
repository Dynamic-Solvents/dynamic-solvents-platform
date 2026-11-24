// GENERATED FILE. Do not edit.
// Source: planning/design/brand/tokens.json (workspace.statusMap, version 2.0.0)
// Build:  npm run tokens:build   Check: npm run check:tokens

export const STATUS_TONES = ["neutral", "accepted", "warn", "info", "progress", "ok", "err"] as const;
export type StatusTone = (typeof STATUS_TONES)[number];

export const STATUS_MAP = {
  job: {
    draft: "neutral",
    accepted: "accepted",
    planned: "warn",
    ready: "info",
    dispatched: "progress",
    partially_completed: "progress",
    completed: "ok",
    closed: "ok",
    cancelled: "err",
  },
  movement: {
    planned: "warn",
    ready: "info",
    dispatched: "progress",
    completed: "ok",
    cancelled: "err",
  },
  stop: {
    planned: "neutral",
    arrived: "progress",
    completed: "ok",
  },
  enquiry: {
    new: "info",
    assigned: "accepted",
    in_progress: "progress",
    awaiting_customer: "warn",
    closed: "ok",
  },
  document: {
    received: "neutral",
    extracting: "progress",
    needs_review: "warn",
    verified: "ok",
    rejected: "err",
  },
  alert: {
    info: "info",
    warning: "warn",
    critical: "err",
  },
} as const satisfies Record<string, Record<string, StatusTone>>;

export type StatusDomain = keyof typeof STATUS_MAP;

/** The pill tone for a domain status. Unknown statuses fall back to neutral and still show their raw label. */
export function statusTone(domain: StatusDomain, status: string): StatusTone {
  const map: Record<string, StatusTone> = STATUS_MAP[domain];
  return map[status] ?? "neutral";
}

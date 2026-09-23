export type AdapterState = "disabled" | "unavailable" | "healthy" | "stale" | "failed";
export function adapterState(control: { enabled: boolean; last_success_at: string | null; last_attempt_at: string | null; last_error: string | null; expected_interval_minutes: number | null } | null, now: string): AdapterState {
  if (!control?.enabled) return "disabled";
  if (control.last_error && control.last_attempt_at && (!control.last_success_at || Date.parse(control.last_attempt_at) >= Date.parse(control.last_success_at))) return "failed";
  if (!control.last_success_at) return "unavailable";
  const age = Date.parse(now) - Date.parse(control.last_success_at);
  if (!Number.isFinite(age) || !control.expected_interval_minutes) return "unavailable";
  return age > control.expected_interval_minutes * 2 * 60_000 ? "stale" : "healthy";
}

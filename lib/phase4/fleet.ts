export type TrackerObservation = { trackerIdentifier: string; providerObservationId: string; observedAt: string; latitude: number; longitude: number; rawSha256: string };
export interface TrackerAdapter {
  readonly provider: "ezitrack";
  fetchObservations(since: string | null): Promise<readonly TrackerObservation[]>;
}
export type FleetFreshness = "unavailable" | "fresh" | "stale";
export function fleetFreshness(observedAt: string | null, lastSuccessAt: string | null, asOf: string, maxAgeMinutes: number): FleetFreshness {
  if (!observedAt || !lastSuccessAt || !Number.isFinite(Date.parse(observedAt)) || !Number.isFinite(Date.parse(lastSuccessAt))) return "unavailable";
  const now = Date.parse(asOf), age = maxAgeMinutes * 60_000;
  if (!Number.isFinite(now) || !Number.isFinite(age) || age <= 0) throw new Error("Invalid freshness threshold.");
  return now - Date.parse(observedAt) <= age && now - Date.parse(lastSuccessAt) <= age ? "fresh" : "stale";
}
export const disabledEzitrackAdapter: TrackerAdapter = {
  provider: "ezitrack",
  async fetchObservations() { throw new Error("Ezitrack integration is disabled until endpoint, entitlement, cadence and display rights are verified."); },
};

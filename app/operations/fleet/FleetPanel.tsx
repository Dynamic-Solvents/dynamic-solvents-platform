"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useSubmission } from "../../../lib/operations/use-submission";
import { SubmissionRecovery } from "../SubmissionRecovery";

type Vehicle = { vehicle_id: string; reference: string; tracker_identifier: string | null; observed_at: string | null; latitude: number | null; longitude: number | null; movement_id: string | null; freshness: "fresh" | "stale" | "unavailable" };
type FleetResult = { vehicles?: Vehicle[]; adapter?: string; lastSuccessAt?: string | null; error?: string };

export function FleetPanel({ canManageFleet }: { canManageFleet: boolean }) {
  const submission=useSubmission({scope:"fleet-register",endpoint:"/api/operations/fleet",method:"POST"});
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [adapter, setAdapter] = useState("disabled");
  const [lastSuccess, setLastSuccess] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/operations/fleet", { cache: "no-store" });
      const data = await response.json().catch(() => ({})) as FleetResult;
      if (!response.ok) throw new Error(data.error ?? "Fleet data is unavailable.");
      setVehicles(data.vehicles ?? []);
      setAdapter(data.adapter ?? "disabled");
      setLastSuccess(data.lastSuccessAt ?? null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Fleet data is unavailable. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setMessage("");
    try {
      const intent=submission.prepare({reference:values.get("reference"),trackerIdentifier:values.get("trackerIdentifier")});
      const response = await fetch("/api/operations/fleet", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key":intent.key },body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Registration failed. Your entries are still here; retry when ready.");
      submission.reset();
      form.reset();
      await load();
      setMessage("Vehicle registered.");
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. Your entries are still here; retry when ready."
        : error instanceof Error ? error.message : "Registration failed. Your entries are still here; retry when ready.");
    } finally {
      setPending(false);
    }
  }

  return <div aria-busy={loading}>
    {canManageFleet&&<SubmissionRecovery submission={submission} onRecovered={()=>{void load();setMessage("Original vehicle registration confirmed.");}}/>}
    <section className="career-admin-card"><h2>Tracker adapter: {adapter}</h2><p>Last successful sync: {lastSuccess ? new Date(lastSuccess).toLocaleString("en-ZA") : "Never"}. Live Ezitrack access remains disabled until the provider gate is verified.</p></section>
    <section aria-labelledby="fleet-vehicles-title"><h2 id="fleet-vehicles-title">Vehicles</h2>
      {loading ? <p role="status">Loading fleet data…</p> : loadError ? <div role="alert"><p>{loadError}</p><button type="button" onClick={() => void load()}>Retry loading fleet</button></div> : vehicles.length === 0 ? <p>No vehicles are registered yet.</p> :
        vehicles.map((vehicle) => <article className="career-admin-card" key={vehicle.vehicle_id}><h3>{vehicle.reference}</h3><p>Tracker: {vehicle.tracker_identifier ?? "not linked"} · {vehicle.freshness}</p><p>Last position: {vehicle.observed_at ? new Date(vehicle.observed_at).toLocaleString("en-ZA") : "Unavailable"}</p>{vehicle.freshness !== "unavailable" && <p>Coordinates: {vehicle.latitude}, {vehicle.longitude} · movement {vehicle.movement_id ?? "unassigned at observation time"}</p>}</article>)}
    </section>
    {canManageFleet && <form className="career-form source-upload" onSubmit={(event) => void register(event)} aria-busy={pending}><h2>Register vehicle</h2><p>Administrator AAL2 access required.</p><label>Vehicle reference<input name="reference" required maxLength={80} /></label><label>Tracker identifier<input name="trackerIdentifier" maxLength={120} /></label><button className="button button-primary" disabled={pending}>{pending ? "Registering…" : "Register"}</button></form>}
    {message && <p role="status" aria-live="polite">{message}</p>}
  </div>;
}

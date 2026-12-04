"use client";

import { useState } from "react";

type Assignment = { id: string; reference: string; vehicle: string; assigneeType: string; expiresAt: string };

export function AssignmentList({ assignments }: { assignments: Assignment[] }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  async function open(id: string) {
    setBusy(id);
    setMessage("");
    try {
      const response = await fetch("/api/operations/external-access/select", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accessId: id }),
      });
      if (!response.ok) throw new Error("This assignment is no longer available. Refresh the page or contact operations.");
      // The driver workspace is a separate static app with its own service worker.
      window.location.replace("/driver/");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not open the assignment."); }
    finally { setBusy(null); }
  }
  return <>
    {message && <p role="alert">{message}</p>}
    {assignments.length === 0 ? <p>No current movements are assigned to this account.</p> :
      <ul>{assignments.map(a => <li key={a.id} style={{ marginBottom: "1.5rem" }}>
        <strong>{a.reference}</strong> · {a.assigneeType} · Vehicle {a.vehicle}<br />
        <small>Available until {new Date(a.expiresAt).toLocaleString()}</small><br />
        <button type="button" onClick={() => open(a.id)} disabled={busy !== null}>
          {busy === a.id ? "Opening…" : "Open movement"}
        </button>
      </li>)}</ul>}
  </>;
}

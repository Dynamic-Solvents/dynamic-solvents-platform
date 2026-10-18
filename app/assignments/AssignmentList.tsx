"use client";

import { useRef, useState } from "react";

import { ArrowRight, Clock, Truck } from "@phosphor-icons/react";
import styles from "./assignments.module.css";

type Assignment = { id: string; reference: string; vehicle: string; assigneeType: string; expiresAt: string };

export function AssignmentList({ assignments }: { assignments: Assignment[] }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const opening = useRef(false);
  async function open(id: string) {
    if (opening.current) return;
    opening.current = true;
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
    finally { opening.current = false; setBusy(null); }
  }
  return <>
    {message && <p role="alert" className={styles.assignmentError}>{message}</p>}
    {assignments.length === 0 ? <div className={styles.emptyAssignments}>
      <Truck size={30} aria-hidden="true" /><h2>No current assignments</h2>
      <p>No current movements are assigned to this account. Your operations team will confirm when work is ready.</p>
      <button type="button" onClick={() => window.location.reload()}>Check assignments again</button>
    </div> : <ul className={styles.assignmentList} aria-label="Current assignments">{assignments.map(a => <li key={a.id} className={styles.assignmentCard}>
      <div className={styles.assignmentIcon}><Truck size={25} aria-hidden="true" /></div>
      <div className={styles.assignmentBody}><div className={styles.assignmentHeading}><strong>{a.reference}</strong><span className={styles.assignmentRole}>{a.assigneeType === "driver" ? "Driver" : a.assigneeType === "subcontractor" ? "Subcontractor" : a.assigneeType}</span></div>
        <p className={styles.vehicle}>{a.vehicle ? `Vehicle ${a.vehicle}` : "Vehicle not recorded"}</p>
        <p className={styles.availability}><Clock size={15} aria-hidden="true" /><span>Available until <time dateTime={a.expiresAt}>{new Date(a.expiresAt).toLocaleString()}</time></span></p>
      </div>
      <button type="button" className={styles.openAssignment} onClick={() => open(a.id)} disabled={busy !== null} aria-label={`${busy === a.id ? "Opening" : "Open movement"} ${a.reference}`}>
        {busy === a.id ? "Opening…" : "Open movement"}<ArrowRight size={17} aria-hidden="true" />
      </button>
    </li>)}</ul>}
  </>;
}

"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "../ds";
import { deadlines, requestTypes, services } from "../../lib/client/request";
import type { FormResult } from "./actions";

type Action = (previous: FormResult, form: FormData) => Promise<FormResult>;
export type JobOption = { id: string; reference: string };
const options = (values: Record<string, string>) => Object.entries(values).map(([key, value]) => <option key={key} value={key}>{value}</option>);
export function RequestForm({ action, jobs, submissionKey, selectedJob }: {
  action: Action; jobs: JobOption[]; submissionKey: string; selectedJob?: string;
}) {
  const [type, setType] = useState(selectedJob ? "change" : "quote");
  const [service, setService] = useState("");
  const [deadline, setDeadline] = useState("none");
  const [state, submit, pending] = useActionState(action, { message: "" });
  const change = type === "change", container = service === "containerised" || service === "reefer";
  if (state.success) return <div role="status"><p>{state.message}</p><Link className="wp8-link" href="/portal">Back to my shipments</Link></div>;
  return <form action={submit} className="wp8-form">
    <input type="hidden" name="submissionKey" value={submissionKey} />
    <div className="wp8-fields">
      <label>Request type<select name="requestType" value={type} onChange={(e) => setType(e.target.value)}>{options(requestTypes)}</select></label>
      <label>Your reference<input name="reference" maxLength={120} required={!change} placeholder="e.g. your purchase order" /></label>
    </div>
    {change ? <label>Existing shipment<select name="jobId" required defaultValue={selectedJob ?? ""}>
      <option value="">Select a shipment</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.reference}</option>)}
    </select></label> : <>
      <h3>What do you need moved?</h3>
      <div className="wp8-fields">
        <label>Service<select name="service" required value={service} onChange={(e) => setService(e.target.value)}><option value="">Select a service</option>{options(services)}</select></label>
        <label>Cargo<input name="cargo" required minLength={2} maxLength={500} placeholder="Goods, quantity and weight" /></label>
        {container && <>
          <label>Container count<input name="containerCount" type="number" required min={1} max={99} /></label>
          <label>Container size<select name="containerSize" required defaultValue=""><option value="">Select size</option><option value="20">20 ft</option><option value="40">40 ft</option><option value="45">45 ft</option></select></label>
        </>}
      </div>
      <h3>Where and when?</h3>
      <div className="wp8-fields">
        <label>Collection from<input name="origin" required minLength={2} maxLength={160} /></label>
        <label>Deliver to<input name="destination" required minLength={2} maxLength={160} /></label>
      </div>
    </>}
    <div className="wp8-fields">
      <label>{change ? "Requested change date" : "Preferred ready date"}<input name="requestedDate" type="date" required /></label>
      <label>Deadline<select name="deadlineKind" value={deadline} onChange={(e) => setDeadline(e.target.value)}>{options(deadlines)}</select></label>
      {deadline !== "none" && <label>Deadline date<input name="deadlineDate" type="date" required /></label>}
      {deadline === "time_given" && <label>Deadline time (South Africa)<input name="deadlineTime" type="time" required /></label>}
    </div>
    <label>{change ? "What should change?" : "Notes for the team (optional)"}<textarea rows={4} name="notes" required={change} minLength={change ? 10 : undefined} maxLength={2000} /></label>
    {state.message && <p role="alert">{state.message}</p>}
    <div><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Send request"}</Button></div>
  </form>;
}

export function InviteForm({ action }: { action: Action }) {
  const [state, submit, pending] = useActionState(action, { message: "" });
  return <form action={submit} className="wp8-form">
    <label>Work email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
    <fieldset><legend>Client role</legend>
      <label className="wp8-choice"><input type="radio" name="role" value="client_viewer" defaultChecked />
        <span><strong>Client viewer</strong><small>Can see shipments and shared documents.</small></span></label>
      <label className="wp8-choice"><input type="radio" name="role" value="client_admin" />
        <span><strong>Client admin</strong><small>Can also send requests and invite team members.</small></span></label>
    </fieldset>
    {state.message && <p role={state.success ? "status" : "alert"}>{state.message}</p>}
    <div><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Send invite"}</Button></div>
  </form>;
}

export function InvitationButton({ action, id, label }: { action: Action; id?: string; label: string }) {
  const [token, setToken] = useState("");
  const [state, submit, pending] = useActionState(action, { message: "" });
  useEffect(() => {
    if (id || !location.hash) return;
    const value = new URLSearchParams(location.hash.slice(1)).get("token");
    if (value) {
      setToken(value);
      history.replaceState(history.state, "", location.pathname + location.search);
    }
  }, [id]);
  if (!id && !token) return null;
  return <form action={submit} className="wp8-form">
    <input type="hidden" name={id ? "invite" : "token"} value={id ?? token} />
    {id && <details><summary>Set a password for future sign-ins (optional)</summary>
      <label>New password<input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={128} /></label>
      <label>Confirm new password<input type="password" name="confirmation" autoComplete="new-password" minLength={12} maxLength={128} /></label>
      <small>Leave these blank if you already have a Dynamic Solvents password.</small>
    </details>}
    {state.message && <p role="alert">{state.message}</p>}
    <div><Button type="submit" disabled={pending}>{pending ? "Checking…" : label}</Button></div>
  </form>;
}

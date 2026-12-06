"use client";

import { IncidentPanel } from "../IncidentPanel";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useSubmission } from "../../../lib/operations/use-submission";
import { SubmissionRecovery } from "../SubmissionRecovery";

type Alert = { id: string; title: string; status: string; acknowledgement_due_at: string | null; escalation_level: number };
type Failure = { id: string; alert_id: string; status: string; attempt_count: number; last_error: string | null };
type Issue = { id: string; alert_id: string; escalation_level: number; reason: string };
type Member = { id: string; display_name: string; role: string };
type Duty = { id: string; director_membership_id: string; starts_at: string; ends_at: string };
type WorkspaceEmail={counts:Record<string,number>|null;review:{id:string;kind:string;attempt_count:number;created_at:string}[]};
type NotificationResult = { alerts?: Alert[]; outbox?: Failure[]; issues?: Issue[]; roster?: Duty[]; members?: Member[]; workspaceEmail?:WorkspaceEmail; error?: string };

export function NotificationsPanel({ canManageDutySchedule }: { canManageDutySchedule: boolean }) {
  const ackSubmission=useSubmission({scope:"legacy-alert-ack",endpoint:"/api/operations/notifications",method:"PATCH"});
  const dutySubmission=useSubmission({scope:"director-duty",endpoint:"/api/operations/notifications",method:"POST"});
  const absenceSubmission=useSubmission({scope:"staff-absence",endpoint:"/api/operations/notifications",method:"POST"});
  const [workspaceEmail,setWorkspaceEmail]=useState<WorkspaceEmail|null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [outbox, setOutbox] = useState<Failure[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [roster, setRoster] = useState<Duty[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/operations/notifications", { cache: "no-store" });
      const result = await response.json().catch(() => ({})) as NotificationResult;
      if (!response.ok) throw new Error(result.error ?? "Could not load alerts.");
      setAlerts(result.alerts ?? []);
      setOutbox(result.outbox ?? []);
      setIssues(result.issues ?? []);
      setRoster(result.roster ?? []);
      setMembers(result.members ?? []);
      setWorkspaceEmail(result.workspaceEmail??null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load alerts. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function acknowledge(id: string) {
    if (pending) return;
    setPending(id);
    setMessage("");
    try {
      const intent=ackSubmission.prepare({alertId:id});
      const response = await fetch("/api/operations/notifications", { method: "PATCH", headers: { "content-type": "application/json", "Idempotency-Key":intent.key }, body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Acknowledgement failed. Retry when ready.");
      await load();
      ackSubmission.reset();
      setMessage("Alert acknowledged in the portal.");
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. The alert was not confirmed; retry when ready."
        : error instanceof Error ? error.message : "Acknowledgement failed. Retry when ready.");
    } finally {
      setPending("");
    }
  }

  async function schedule(event: FormEvent<HTMLFormElement>, action: "duty" | "absence") {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const start = new Date(String(values.get("startsAt")));
    const end = new Date(String(values.get("endsAt")));
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setMessage("Choose a valid end time after the start time.");
      return;
    }
    setPending(action);
    setMessage("");
    try {
      const submission=action==="duty"?dutySubmission:absenceSubmission;
      const intent=submission.prepare({action,memberId:values.get("memberId"),startsAt:start.toISOString(),endsAt:end.toISOString()});
      const response = await fetch("/api/operations/notifications", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key":intent.key },body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Schedule failed. Your entries are still here; retry when ready.");
      submission.reset();
      form.reset();
      await load();
      setMessage(action === "duty" ? "Director duty period saved." : "Staff absence saved.");
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. Your entries are still here; retry when ready."
        : error instanceof Error ? error.message : "Schedule failed. Your entries are still here; retry when ready.");
    } finally {
      setPending("");
    }
  }

  const recovery=<><SubmissionRecovery submission={ackSubmission} onRecovered={()=>{void load();setMessage("Original acknowledgement confirmed.");}}/>{canManageDutySchedule&&<><SubmissionRecovery submission={dutySubmission} onRecovered={()=>{void load();setMessage("Original duty period confirmed.");}}/><SubmissionRecovery submission={absenceSubmission} onRecovered={()=>{void load();setMessage("Original absence confirmed.");}}/></>}</>;
  if (loading) return <div>{recovery}<p role="status">Loading notifications…</p></div>;
  if (loadError) return <div role="alert">{recovery}<p>{loadError}</p><button type="button" onClick={() => void load()}>Retry loading notifications</button></div>;

  return <div aria-busy={Boolean(pending)}>
    <IncidentPanel/>
    {recovery}
    {message && <p role="status" aria-live="polite">{message}</p>}
    <section><h2>Open and recent alerts</h2>{alerts.length === 0 ? <p>No critical alerts.</p> : alerts.map((alert) => <article className="career-admin-card" key={alert.id}><h3>{alert.title}</h3><p>{alert.status.replaceAll("_", " ")} · acknowledgement due {alert.acknowledgement_due_at ? new Date(alert.acknowledgement_due_at).toLocaleString("en-ZA") : "not set"} · escalation level {alert.escalation_level}</p>{alert.status === "open" && <button type="button" onClick={() => void acknowledge(alert.id)} disabled={Boolean(pending)}>{pending === alert.id ? "Saving…" : "Acknowledge"}</button>}</article>)}</section>
    {workspaceEmail&&<section><h2>Workspace email delivery</h2><p>{workspaceEmail.counts?.pending??0} queued · {workspaceEmail.counts?.processing??0} processing · {workspaceEmail.counts?.sent??0} accepted by email provider · {workspaceEmail.counts?.cancelled??0} cancelled · {workspaceEmail.counts?.review??0} requiring review.</p><p>Provider acceptance is separate from inbox delivery and staff acknowledgement.</p>{workspaceEmail.review.length>0&&<><p>Reconcile these outcomes with the email provider before any reissue. Automatic retries have stopped.</p><ul>{workspaceEmail.review.map(item=><li key={item.id}>{item.kind.replaceAll("_"," ")} · {item.attempt_count} attempts · Delivery {item.id}</li>)}</ul></>}</section>}
    <section><h2>Delivery failures</h2>{outbox.length === 0 ? <p>No pending delivery failures.</p> : outbox.map((item) => <p key={item.id}>Alert {item.alert_id}: {item.status}, attempt {item.attempt_count}{item.last_error ? ` · ${item.last_error}` : ""}</p>)}</section>
    <section><h2>Escalation gaps</h2>{issues.length === 0 ? <p>No recorded gaps.</p> : issues.map((issue) => <p key={issue.id}>Alert {issue.alert_id}, level {issue.escalation_level}: {issue.reason}</p>)}</section>
    <section><h2>Duty roster</h2>{roster.length === 0 ? <p>No future duty cover recorded. Escalation to a director cannot be delivered without one.</p> : roster.map((duty) => <p key={duty.id}>{members.find((member) => member.id === duty.director_membership_id)?.display_name ?? "Director"}: {new Date(duty.starts_at).toLocaleString("en-ZA")}–{new Date(duty.ends_at).toLocaleString("en-ZA")}</p>)}</section>
    {canManageDutySchedule && <section className="career-admin-grid">
      <form className="career-form" onSubmit={(event) => void schedule(event, "duty")} aria-busy={pending === "duty"}><h2>Schedule director duty</h2><label>Director<select name="memberId" required defaultValue=""><option value="" disabled>Select director</option>{members.filter((member) => ["administrator", "director"].includes(member.role)).map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label><label>Starts<input name="startsAt" type="datetime-local" required /></label><label>Ends<input name="endsAt" type="datetime-local" required /></label><button disabled={Boolean(pending)}>{pending === "duty" ? "Saving…" : "Save duty period"}</button></form>
      <form className="career-form" onSubmit={(event) => void schedule(event, "absence")} aria-busy={pending === "absence"}><h2>Record staff absence</h2><label>Member<select name="memberId" required defaultValue=""><option value="" disabled>Select member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label><label>Starts<input name="startsAt" type="datetime-local" required /></label><label>Ends<input name="endsAt" type="datetime-local" required /></label><button disabled={Boolean(pending)}>{pending === "absence" ? "Saving…" : "Save absence"}</button></form>
    </section>}
  </div>;
}

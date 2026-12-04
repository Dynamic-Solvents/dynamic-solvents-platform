"use client";

import { useEffect, useState, type FormEvent } from "react";

type Member = { id: string; display_name: string; role: string };
type Config = { primary_membership_id: string; backup_membership_id: string; cover_membership_id: string | null;
  cover_from: string | null; cover_until: string | null; enabled: boolean;
  calendar_covered_from: string | null; calendar_covered_until: string | null; calendar_reviewed_at: string | null };
type Holiday = { holiday_date: string; label: string };

function localInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";
}

export function TriageSettings() {
  const [members, setMembers] = useState<Member[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [holidays, setHolidays] = useState("");
  const [message, setMessage] = useState("Loading settings…");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch("/api/operations/enquiries/triage", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Triage settings are unavailable.");
      return response.json() as Promise<{ config: Config | null; holidays: Holiday[]; members: Member[] }>;
    }).then((data) => {
      if (!active) return;
      setConfig(data.config); setMembers(data.members);
      setHolidays(data.holidays.map((item) => `${item.holiday_date},${item.label}`).join("\n"));
      setMessage("");
    }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Triage settings are unavailable."); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const lines = holidays.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const parsed: { date: string; label: string }[] = [];
    for (const line of lines) {
      const separator = line.indexOf(",");
      if (separator < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(line.slice(0, separator)) || !line.slice(separator + 1).trim()) {
        setMessage("Enter each reviewed holiday as YYYY-MM-DD,Name on a separate line."); return;
      }
      parsed.push({ date: line.slice(0, separator), label: line.slice(separator + 1).trim() });
    }
    const coverId = String(form.get("coverId") ?? "");
    const from = String(form.get("coverFrom") ?? ""), until = String(form.get("coverUntil") ?? "");
    if (coverId && (!from || !until)) { setMessage("Choose both start and end times for the duty cover."); return; }
    setBusy(true); setMessage("Saving settings…");
    try {
      const response = await fetch("/api/operations/enquiries/triage", { method: "PUT", headers: { "content-type": "application/json" },
        body: JSON.stringify({ primaryId: form.get("primaryId"), backupId: form.get("backupId"), coverId,
          coverFrom: coverId ? new Date(from).toISOString() : null, coverUntil: coverId ? new Date(until).toISOString() : null,
          calendarFrom: form.get("calendarFrom"), calendarUntil: form.get("calendarUntil"), holidays: parsed,
          calendarReviewed: form.get("calendarReviewed") === "on", enabled: form.get("enabled") === "on" }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Settings were not saved.");
      setMessage("Triage settings saved. Reminders run only when the notification worker is active.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Settings were not saved."); }
    finally { setBusy(false); }
  }

  return <>
    <p role="status">{message}</p>
    <form onSubmit={(event) => void save(event)} key={config?.calendar_reviewed_at ?? "new"} style={{ display: "grid", gap: "1rem" }}>
      <label>Primary owner <select name="primaryId" defaultValue={config?.primary_membership_id ?? ""} required>
        <option value="">Choose primary</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name} · {member.role}</option>)}
      </select></label>
      <label>Backup owner <select name="backupId" defaultValue={config?.backup_membership_id ?? ""} required>
        <option value="">Choose backup</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name} · {member.role}</option>)}
      </select></label>
      <fieldset><legend>Optional duty cover</legend>
        <label>Cover person <select name="coverId" defaultValue={config?.cover_membership_id ?? ""}>
          <option value="">No temporary cover</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}
        </select></label>
        <label>From <input name="coverFrom" type="datetime-local" defaultValue={localInput(config?.cover_from ?? null)} /></label>
        <label>Until <input name="coverUntil" type="datetime-local" defaultValue={localInput(config?.cover_until ?? null)} /></label>
      </fieldset>
      <fieldset><legend>Reviewed South African calendar</legend>
        <label>Covered from <input name="calendarFrom" type="date" defaultValue={config?.calendar_covered_from ?? ""} required /></label>
        <label>Covered until <input name="calendarUntil" type="date" defaultValue={config?.calendar_covered_until ?? ""} required /></label>
        <label>Public holidays in this range, one per line as YYYY-MM-DD,Name
          <textarea value={holidays} onChange={(event) => setHolidays(event.target.value)} rows={8} placeholder="2026-09-24,Example holiday" />
        </label>
        <label><input name="calendarReviewed" type="checkbox" required /> I have checked the holiday dates and coverage for our operating calendar.</label>
      </fieldset>
      <label><input name="enabled" type="checkbox" defaultChecked={config?.enabled ?? false} /> Enable first-response reminders</label>
      <p>Reminders reach the named owners after two working hours for new, unassigned enquiries. Keep this off until the calendar and notification worker are verified.</p>
      <button type="submit" disabled={busy || members.length === 0}>{busy ? "Saving…" : "Save triage settings"}</button>
    </form>
  </>;
}

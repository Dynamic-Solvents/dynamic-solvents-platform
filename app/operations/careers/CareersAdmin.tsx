"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type Vacancy = { id: string; title: string; location: string; employment_type: string; description: string; requirements: string; closing_date: string | null; status: string; version: number };
type Applicant = { id: string; vacancy_id: string; name: string; email: string; phone: string; cover_note: string | null; scan_status: string; stage: string; submitted_at: string };
const stages = ["received", "reviewing", "shortlisted", "declined", "hired"];
export function CareersAdmin() {
  const [vacancies, setVacancies] = useState<Vacancy[]>([]); const [applications, setApplications] = useState<Applicant[]>([]);
  const [selected, setSelected] = useState<Vacancy | null>(null); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const [messageError, setMessageError] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const mutationLock = useRef(false);
  const [preview, setPreview] = useState<{ title: string; location: string; employmentType: string; description: string; requirements: string } | null>(null);
  const load = useCallback(async () => {
    const response = await fetch("/api/careers/admin", { cache: "no-store" });
    const result = await response.json() as { vacancies?: Vacancy[]; applications?: Applicant[]; error?: string };
    if (!response.ok) throw new Error(result.error ?? "Could not load careers data.");
    if (!Array.isArray(result.vacancies) || !Array.isArray(result.applications)) throw new Error("Could not load careers data.");
    setVacancies(result.vacancies); setApplications(result.applications); setLoaded(true); setLoadError(""); setNeedsReload(false);
  }, []);
  useEffect(() => {
    let active = true;
    void fetch("/api/careers/admin", { cache: "no-store" })
      .then(async (response) => ({ response, result: await response.json() as { vacancies?: Vacancy[]; applications?: Applicant[]; error?: string } }))
      .then(({ response, result }) => {
        if (!active) return;
        if (!response.ok || !Array.isArray(result.vacancies) || !Array.isArray(result.applications)) { setLoadError(result.error ?? "Could not load careers data."); return; }
        setVacancies(result.vacancies); setApplications(result.applications); setLoaded(true);
      }).catch(() => { if (active) setLoadError("Could not load careers data."); });
    return () => { active = false; };
  }, []);
  async function refresh() {
    try { await load(); } catch { setLoadError("Careers data could not be refreshed. Please retry before making another change."); }
  }
  async function mutate(url: string, method: string, payload: unknown, success: string, afterSuccess?: () => void) {
    if (mutationLock.current || needsReload || !loaded) return;
    mutationLock.current = true; setBusy(true); setMessage(""); setMessageError(false);
    let confirmed = false;
    try {
      const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw new Error(result.error ?? "The change could not be saved. Reload and check its current state.");
      }
      confirmed = true; setNeedsReload(true); setMessage(success);
      afterSuccess?.(); await load();
    } catch (error) {
      setNeedsReload(true);
      if (confirmed) setLoadError("Your change was saved, but careers data could not be refreshed. Retry loading the list before another change.");
      else { setMessageError(true); setMessage(`${error instanceof Error ? error.message : "The response could not be confirmed."} Refresh the list to check before submitting again.`); }
    } finally { mutationLock.current = false; setBusy(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const payload = Object.fromEntries(["title", "location", "employmentType", "description", "requirements", "closingDate"].map(key => [key, form.get(key)]));
    await mutate("/api/careers/vacancies", "POST", { action: selected ? "edit" : "create", id: selected?.id, version: selected?.version, payload }, "Vacancy saved.", () => {
      setSelected(null); setPreview(null); element.reset();
    });
  }
  async function command(vacancy: Vacancy, action: string) {
    const messages: Record<string, string> = { publish: "Vacancy published.", close: "Vacancy closed.", archive: "Vacancy archived." };
    await mutate("/api/careers/vacancies", "POST", { action, id: vacancy.id, version: vacancy.version }, messages[action] ?? "Vacancy updated.");
  }
  async function stage(application: Applicant, value: string) {
    await mutate("/api/careers/admin", "PATCH", { id: application.id, stage: value }, "Application stage updated.");
  }
  return <>{loadError && <p role="alert">{loadError}</p>}{!loaded && !loadError && <p role="status">Loading careers data…</p>}{(loadError || needsReload) && <button type="button" disabled={busy} onClick={() => void refresh()}>Retry loading careers data</button>}<section className="career-admin-grid"><form key={selected?.id ?? "new"} onSubmit={save} className="career-form"><fieldset disabled={busy || needsReload || !loaded} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: "grid", gap: "1rem" }}><h2>{selected ? "Edit vacancy" : "New vacancy"}</h2><label>Title<input name="title" required minLength={3} maxLength={160} defaultValue={selected?.title}/></label><label>Location<input name="location" required maxLength={160} defaultValue={selected?.location}/></label><label>Employment type<input name="employmentType" required maxLength={80} defaultValue={selected?.employment_type}/></label><label>Description<textarea name="description" required minLength={20} maxLength={10000} rows={7} defaultValue={selected?.description}/></label><label>Requirements<textarea name="requirements" required minLength={5} maxLength={6000} rows={5} defaultValue={selected?.requirements}/></label><label>Closing date<input name="closingDate" type="date" defaultValue={selected?.closing_date ?? ""}/></label><button className="button button-primary" disabled={busy || needsReload || !loaded}>Save vacancy</button><button type="button" onClick={(event) => { const form = event.currentTarget.form; if (!form) return; const data = new FormData(form); setPreview({ title: String(data.get("title") ?? ""), location: String(data.get("location") ?? ""), employmentType: String(data.get("employmentType") ?? ""), description: String(data.get("description") ?? ""), requirements: String(data.get("requirements") ?? "") }); }}>Preview</button>{selected && <button type="button" onClick={() => { setSelected(null); setPreview(null); }}>Cancel edit</button>}{preview && <article className="career-admin-card" aria-label="Vacancy preview"><p>Preview only</p><h3>{preview.title}</h3><p>{preview.location} · {preview.employmentType}</p><h4>About the role</h4><p className="preserve-lines">{preview.description}</p><h4>Requirements</h4><p className="preserve-lines">{preview.requirements}</p></article>}</fieldset></form><div><h2>Vacancies</h2>{loaded && !loadError && vacancies.length === 0 && <p>No vacancies created yet.</p>}{vacancies.map((vacancy) => <article className="career-admin-card" key={vacancy.id}><h3>{vacancy.title}</h3><p>{vacancy.location} · {vacancy.employment_type} · {vacancy.status}</p><button onClick={() => { setSelected(vacancy); setPreview(null); }}>Edit</button>{["draft", "closed"].includes(vacancy.status) && <button disabled={busy || needsReload || !loaded} onClick={() => void command(vacancy, "publish")}>Publish</button>}{vacancy.status === "published" && <button disabled={busy || needsReload || !loaded} onClick={() => void command(vacancy, "close")}>Close</button>}{["draft", "closed"].includes(vacancy.status) && <button disabled={busy || needsReload || !loaded} onClick={() => void command(vacancy, "archive")}>Archive</button>}</article>)}</div></section><section className="career-applicants"><h2>Applications</h2>{loaded && !loadError && applications.length === 0 && <p>No applications yet.</p>}{applications.map((application) => <article className="career-admin-card" key={application.id}><h3>{application.name}</h3><p>{vacancies.find((vacancy) => vacancy.id === application.vacancy_id)?.title ?? "Vacancy"} · {new Date(application.submitted_at).toLocaleDateString()}</p><p><a href={`mailto:${application.email}`}>{application.email}</a> · {application.phone}</p>{application.cover_note && <p className="preserve-lines">{application.cover_note}</p>}<p>CV security scan: {application.scan_status}</p>{application.scan_status === "clean" && <a href={`/api/careers/admin/cv/${application.id}`}>Download CV</a>}<label>Stage <select disabled={busy || needsReload || !loaded} value={application.stage} onChange={(event) => void stage(application, event.target.value)}>{stages.map((value) => <option key={value} value={value}>{value}</option>)}</select></label></article>)}</section>{message && <p role={messageError ? "alert" : "status"}>{message}</p>}</>;
}

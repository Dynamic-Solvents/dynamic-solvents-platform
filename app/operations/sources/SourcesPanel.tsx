"use client";
import { useSubmission } from "../../../lib/operations/use-submission";
import { SubmissionRecovery } from "../SubmissionRecovery";
import type { HistoryCursor } from "../../../lib/operations/staff-history";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type Report = { id: string; source_name: string; status: string; scan_status: string; expected_rows: number | null; extracted_rows: number | null; reported_at_raw: string | null; issues: string[]; warnings: string[]; created_at: string };
type Row = { id: string; report_id: string; container_number: string; terminal_code: string; booking_reference: string | null; visit_reference: string | null; raw_status: string; raw_hold: string | null; raw_last_free: string | null; review_status: string; job_id: string | null; supersedes_row_id: string | null; review_note: string | null };
type Job = { id: string; job_number: string; client_name: string; container_reference: string | null; status: string };
type Ref = { id: string; job_id: string; job_number:string; container_number: string; terminal_code: string; booking_reference: string | null; visit_reference: string | null };
type Movement = { id: string; job_id: string; job_number:string; container_reference: string | null; status: string; sequence_number: number };
type Fact = { id: string; report_id: string; row_id: string | null; movement_id: string; code: string; evidence_text: string; deadline_date: string | null; deadline_time: string | null; deadline_timezone: string | null; revoked_at: string | null };

type VerifiedRow={id:string;job_id:string;container_number:string;terminal_code:string};
type SourceSection="reports"|"rows"|"refs"|"jobs"|"verifiedRows"|"movements"|"facts";
export function SourcesPanel() {
  const sourceSubmission=useSubmission({scope:"source-review",endpoint:"/api/operations/sources",method:"PATCH"});
  const [cursors,setCursors]=useState<Partial<Record<SourceSection,HistoryCursor|null>>>({});
  const rowGeneration=useRef(0);
  const [activeQueries,setActiveQueries]=useState<Partial<Record<SourceSection,string>>>({});
  const [queries,setQueries]=useState<Partial<Record<SourceSection,string>>>({});
  const [selectedReport,setSelectedReport]=useState("");
  const [reports, setReports] = useState<Report[]>([]), [rows, setRows] = useState<Row[]>([]), [jobs, setJobs] = useState<Job[]>([]), [refs, setRefs] = useState<Ref[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]), [facts, setFacts] = useState<Fact[]>([]);
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [navisHealth, setNavisHealth] = useState("disabled");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/operations/sources", { cache: "no-store" });
      const result = await response.json().catch(() => ({})) as { reports?: Report[]; rows?: Row[]; jobs?: Job[]; refs?: Ref[]; verifiedRows?: { id: string; job_id: string; container_number: string; terminal_code: string }[]; movements?: Movement[]; facts?: Fact[]; navisHealth?: string; cursors?:Partial<Record<SourceSection,HistoryCursor|null>>; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load reports.");
      const merge=<T extends {id:string}>(fresh:T[])=>(old:T[])=>Array.from(new Map([...old,...fresh].map(item=>[item.id,item])).values());
      setReports(merge(result.reports ?? []));setJobs(merge(result.jobs ?? []));setRefs(merge(result.refs ?? []));setMovements(merge(result.movements ?? []));setFacts(merge(result.facts ?? []));setActiveQueries({}); setNavisHealth(result.navisHealth ?? "disabled");setCursors(result.cursors??{});setSelectedReport(old=>old||result.reports?.[0]?.id||"");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load reports. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);
  const loadRows=useCallback(async(reportId:string)=>{
    const generation=++rowGeneration.current;
    setRows([]);setFacts([]);setCursors(old=>({...old,rows:null,facts:null}));setActiveQueries(old=>({...old,rows:"",facts:""}));
    if(!reportId)return;
    setLoading(true);setLoadError("");
    try{const params=new URLSearchParams({section:"rows",parentId:reportId});const response=await fetch(`/api/operations/sources?${params}`,{cache:"no-store"});const result=await response.json() as {items:Row[];nextCursor:HistoryCursor|null;error?:string};if(!response.ok)throw new Error(result.error??"Rows unavailable.");if(generation!==rowGeneration.current)return;setRows(result.items);setCursors(old=>({...old,rows:result.nextCursor}));
      const factsResponse=await fetch(`/api/operations/sources?${new URLSearchParams({section:"facts",parentId:reportId})}`,{cache:"no-store"});const factsResult=await factsResponse.json() as {items:Fact[];nextCursor:HistoryCursor|null;error?:string};if(!factsResponse.ok)throw new Error(factsResult.error??"Report facts unavailable.");if(generation!==rowGeneration.current)return;setFacts(factsResult.items);setCursors(old=>({...old,facts:factsResult.nextCursor}));}catch(error){if(generation===rowGeneration.current)setLoadError(error instanceof Error?error.message:"Rows unavailable.");}finally{if(generation===rowGeneration.current)setLoading(false);}
  },[]);
  useEffect(()=>{const timer=setTimeout(()=>void loadRows(selectedReport),0);return()=>clearTimeout(timer);},[selectedReport,loadRows]);
  async function loadSection(section:SourceSection,append:boolean,search=queries[section]??""){
    setLoading(true);setLoadError("");
    try{
      const effectiveSearch=append?(activeQueries[section]??""):search;if(!append)setActiveQueries(old=>({...old,[section]:search}));
      const params=new URLSearchParams({section,q:effectiveSearch});if(section==="rows"||section==="facts")params.set("parentId",selectedReport);const cursor=cursors[section];if(append&&cursor)params.set("cursor",JSON.stringify(cursor));
      const response=await fetch(`/api/operations/sources?${params}`,{cache:"no-store"}),result=await response.json() as {items:{id:string}[];nextCursor:HistoryCursor|null;error?:string};if(!response.ok)throw new Error(result.error??"Source history unavailable.");
      // Keep selected form options when a search adds older records to the loaded set.
      const merge=<T extends {id:string}>(old:T[])=>Array.from(new Map([...old,...result.items].map(item=>[item.id,item])).values()) as T[];
      if(section==="reports")setReports(merge);else if(section==="rows")setRows(merge);else if(section==="jobs")setJobs(merge);else if(section==="refs")setRefs(merge);else if(section==="movements")setMovements(merge);else setFacts(merge);
      setCursors(old=>({...old,[section]:result.nextCursor}));
    }catch(error){setLoadError(error instanceof Error?error.message:"Source history unavailable.");}finally{setLoading(false);}
  }
  const pageControls=(section:SourceSection,label:string)=><div className="source-row-actions"><form onSubmit={event=>{event.preventDefault();void loadSection(section,false);}}><label>{label}<input type="search" maxLength={120} value={queries[section]??""} onChange={event=>setQueries(old=>({...old,[section]:event.target.value}))}/></label><button disabled={loading}>Find records</button></form>{cursors[section]&&<button type="button" disabled={loading} onClick={()=>void loadSection(section,true)}>Load more {section==="verifiedRows"?"verified rows":section}</button>}</div>;
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const element = event.currentTarget, form = new FormData(element);
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/operations/sources", { method: "POST", body: form });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Upload failed. Your entries are still here; retry when ready.");
      element.reset(); await load(); setMessage("Report queued for scanning and extraction.");
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. Your entries are still here; retry when ready."
        : error instanceof Error ? error.message : "Upload failed. Your entries are still here; retry when ready.");
    } finally { setBusy(false); }
  }
  async function patch(value: Record<string, unknown>) {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const intent=sourceSubmission.prepare(value);
      const response = await fetch("/api/operations/sources", { method: "PATCH", headers: { "content-type": "application/json","Idempotency-Key":intent.key }, body:intent.body });
      const result = await response.json().catch(() => ({})) as { error?: string;code?:string };
      if(!response.ok&&["COMMAND_CONFLICT","INVALID_INPUT"].includes(result.code??""))sourceSubmission.reset();
      if (!response.ok) throw new Error(result.error ?? "Could not update source. Your entries are still here; retry when ready.");
      sourceSubmission.reset();await load();if(selectedReport)await loadRows(selectedReport);setMessage("Source review saved.");
    } catch (error) {
      setMessage(error instanceof TypeError ? "Connection failed. Your entries are still here; retry when ready."
        : error instanceof Error ? error.message : "Could not update source. Your entries are still here; retry when ready.");
    } finally { setBusy(false); }
  }
  async function reviewRow(row: Row, decision: "matched" | "rejected" | "duplicate") {
    if (decision === "duplicate") {
      void patch({ action: "review", rowId: row.id, decision, note: "Duplicate source row" });
      return;
    }
    const note = (reviewNotes[row.id] ?? "").trim();
    if (note.length < 10) { setMessage("Enter a review reason of at least 10 characters."); return; }
    const value: Record<string, unknown> = { action: "review", rowId: row.id, decision, note };
    if (decision === "matched") {
      const select = document.getElementById("match-" + row.id) as HTMLSelectElement | null;
      if (!select?.value) { setMessage("Choose a matching job before confirming this row."); return; }
      value.jobId = select.value;
      // Lookup the selected job/context against the complete retained set, not the picker page.
      try{
        let cursor:HistoryCursor|null=null,prior:VerifiedRow|undefined;
        do{const params=new URLSearchParams({section:"verifiedRows",parentId:select.value,q:row.container_number});if(cursor)params.set("cursor",JSON.stringify(cursor));const response=await fetch(`/api/operations/sources?${params}`,{cache:"no-store"});const page=await response.json() as {items:VerifiedRow[];nextCursor:HistoryCursor|null;error?:string};if(!response.ok)throw new Error(page.error??"Current matching evidence unavailable.");prior=(page.items as VerifiedRow[]).find(item=>item.container_number===row.container_number&&item.terminal_code===row.terminal_code);cursor=page.nextCursor;if(prior)break;}while(cursor);
        if(prior)value.supersedesRowId=prior.id;
      }catch(error){setMessage(error instanceof Error?error.message:"Current matching evidence unavailable.");return;}
    }
    void patch(value);
  }
  return <><SubmissionRecovery submission={sourceSubmission} onRecovered={()=>void load()}/>{loadError && reports.length === 0 ? <div role="alert"><p>{loadError}</p><button type="button" onClick={() => void load()}>Retry loading source data</button></div> : loading && reports.length === 0 ? <p role="status">Loading source data…</p> : <>{loadError && <div role="alert"><p>{loadError} Existing rows may be out of date.</p><button type="button" onClick={() => void load()}>Retry loading source data</button></div>}<p role="status">Automatic Navis source: {navisHealth}. Manual PDF upload is the current intake path.</p><form className="career-form source-upload" onSubmit={upload}><h2>Upload Navis PDF</h2><label>Source name<input name="sourceName" defaultValue="Navis assigned units" required maxLength={120}/></label><label>PDF report<input name="report" type="file" accept="application/pdf,.pdf" required/></label><button className="button button-primary" disabled={busy}>Queue report</button></form><section><h2>Imports</h2><p>Search adds matching records to the loaded list and preserves form selections.</p>{pageControls("reports","Find report by source name or status")}{reports.length === 0 && !loading && !loadError && <p>No reports uploaded.</p>}{reports.map((report) => <article className="career-admin-card" key={report.id}><h3>{report.source_name}</h3><p>{new Date(report.created_at).toLocaleString()} · {report.status} · scan {report.scan_status}</p><p>Rows: {report.extracted_rows ?? "—"} / {report.expected_rows ?? "—"}</p>{report.scan_status === "clean" && <a href={`/api/operations/sources/${report.id}`}>Download scanned original</a>}{report.reported_at_raw && <p>Report time as printed: {report.reported_at_raw} (timezone unconfirmed)</p>}{report.issues?.length > 0 && <ul>{report.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}{report.warnings?.length > 0 && <ul>{report.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}</article>)}</section><section><h2>Job matching context</h2>{pageControls("jobs","Find job, client or container")}{pageControls("refs","Find matching job context")}<p>Record a container plus terminal and booking or visit before matching a report row.</p><form className="source-ref-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void patch({ action: "add_ref", jobId: form.get("jobId"), container: form.get("container"), terminal: form.get("terminal"), booking: form.get("booking"), visit: form.get("visit") }); }}><label>Job<select name="jobId" required defaultValue=""><option value="" disabled>Select job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.job_number} · {job.client_name}</option>)}</select></label><label>Container<input name="container" required maxLength={11}/></label><label>Terminal<input name="terminal" required maxLength={50}/></label><label>Booking<input name="booking" maxLength={100}/></label><label>Visit<input name="visit" maxLength={100}/></label><button disabled={busy}>Add context</button></form></section><section><h2>Report rows</h2><label>Report to review<select value={selectedReport} onChange={event=>setSelectedReport(event.target.value)}><option value="">Choose report</option>{reports.map(report=><option value={report.id} key={report.id}>{report.source_name} · {new Date(report.created_at).toLocaleString("en-ZA")}</option>)}</select></label>{selectedReport&&pageControls("rows","Find container, booking or review status")}<p>All retained row decisions are visible; only pending or conflicting rows accept review.</p>{rows.length === 0 && <p>No loaded rows for this report.</p>}{rows.map((row) => { const report = reports.find((item) => item.id === row.report_id); const candidates = refs.filter((ref) => ref.container_number === row.container_number && ref.terminal_code === row.terminal_code && ((row.booking_reference && ref.booking_reference === row.booking_reference) || (row.visit_reference && ref.visit_reference === row.visit_reference))); return <article className="career-admin-card" key={row.id}><h3>{row.container_number}{row.review_status === "conflict" ? " · conflict review" : ""}</h3><p>Review: {row.review_status}{row.review_note ? ` · ${row.review_note}` : ""}</p><p>{row.terminal_code} · visit {row.visit_reference ?? "unknown"} · {report?.source_name ?? "report"}</p><p>Raw position: {row.raw_status}. Raw hold: {row.raw_hold ?? "unreported"}. Raw last-free marker: {row.raw_last_free ?? "--no time"}. These are unverified source values.</p>{report?.status === "review" && ["pending","conflict"].includes(row.review_status) ? <>
  <button type="button" disabled={loading} onClick={()=>{setQueries(old=>({...old,refs:row.container_number}));void loadSection("refs",false,row.container_number);}}>Find matching job contexts</button>
  <label>Match job <select id={"match-" + row.id} defaultValue=""><option value="">Select context</option>{candidates.map((ref) => <option key={ref.id} value={ref.job_id}>{ref.job_number ?? jobs.find((job) => job.id === ref.job_id)?.job_number ?? "Job"}</option>)}</select></label>
  <label>Review or correction reason<textarea value={reviewNotes[row.id] ?? ""} onChange={(event) => setReviewNotes((current) => ({ ...current, [row.id]: event.target.value }))} minLength={10} maxLength={1000} required /></label>
  <div className="source-row-actions"><button disabled={busy || candidates.length === 0 || (reviewNotes[row.id] ?? "").trim().length < 10} onClick={() => reviewRow(row, "matched")}>Match</button><button disabled={busy || (reviewNotes[row.id] ?? "").trim().length < 10} onClick={() => reviewRow(row, "rejected")}>Reject</button><button disabled={busy} onClick={() => reviewRow(row, "duplicate")}>Duplicate</button></div>
</> : <p>{["pending","conflict"].includes(row.review_status)?"Report must pass completeness and scan checks before review.":"Retained review decision; no pending action."}</p>}</article>; })}</section><section><h2>Verified movement facts</h2>{pageControls("movements","Find movement by job, client or container")}{pageControls("facts","Find fact or evidence text")}<p>Choose a current matched row, or a scanned invalid report for manual entry. Verify the exact printed evidence. A date-only deadline stays date-only.</p><form className="source-ref-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const record = Object.fromEntries(form.entries()); void patch({ action: "verify_fact", ...record }); }}><label>Report<select name="reportId" required value={selectedReport} onChange={event=>setSelectedReport(event.target.value)}><option value="" disabled>Select scanned report</option>{reports.filter((report) => report.scan_status === "clean" && ["review", "invalid"].includes(report.status)).map((report) => <option key={report.id} value={report.id}>{report.source_name} · {report.status}</option>)}</select></label><label>Matched row (leave blank for invalid report)<select name="rowId"><option value="">Manual evidence</option>{rows.filter((row) => row.review_status === "matched").map((row) => <option key={row.id} value={row.id}>{row.container_number} · {row.terminal_code} · {row.raw_status}</option>)}</select></label><label>Movement<select name="movementId" required defaultValue=""><option value="" disabled>Select movement</option>{movements.map((movement) => <option key={movement.id} value={movement.id}>{movement.job_number ?? jobs.find((job) => job.id === movement.job_id)?.job_number} · {movement.container_reference ?? "no container"} · #{movement.sequence_number}</option>)}</select></label><label>Fact<select name="code"><option value="carrier_release">Carrier release</option><option value="terminal_available">Terminal available</option><option value="deadline">Source deadline</option></select></label><label>Evidence in scanned report<textarea name="evidence" required minLength={10} maxLength={500}/></label><label>Container<input name="container" required maxLength={11}/></label><label>Terminal<input name="terminal" required maxLength={50}/></label><label>Booking<input name="booking" maxLength={100}/></label><label>Visit<input name="visit" maxLength={100}/></label><label>Deadline date<input name="deadlineDate" type="date"/></label><label>Printed time, if present<input name="deadlineTime" type="time"/></label><label>Source timezone<input name="timezone" placeholder="Africa/Johannesburg"/></label><label>Time rule<input name="timeRule" placeholder="source_printed or date_only"/></label><button disabled={busy}>Verify movement fact</button></form>{facts.map((fact) => <article className="career-admin-card" key={fact.id}><p>{fact.code} · {movements.find((movement) => movement.id === fact.movement_id)?.container_reference ?? fact.movement_id} · {fact.revoked_at ? "revoked" : "active"}</p><p>{fact.evidence_text}</p>{fact.deadline_date && <p>Deadline: {fact.deadline_date}{fact.deadline_time ? ` ${fact.deadline_time}` : " (date only)"} · {fact.deadline_timezone}</p>}{!fact.revoked_at && <form className="career-form" onSubmit={(event) => { event.preventDefault(); const values = new FormData(event.currentTarget); void patch({ action: "revoke_fact", factId: fact.id, reason: values.get("reason") }); }}><label>Reason for revocation<textarea name="reason" minLength={10} maxLength={500} required /></label><button disabled={busy}>Revoke fact</button></form>}</article>)}</section></>}{message && <p role="status" aria-live="polite">{message}</p>}</>;
}

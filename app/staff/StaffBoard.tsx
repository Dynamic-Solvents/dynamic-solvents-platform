"use client";
import { useActionState, useEffect, useState } from "react";
import { Button, DetailPanel, Lanes, NavStrip, RankedList, StateBlock } from "../ds/components";
import { ACTIVE_STAGES, CLOCK_LABELS, deadlineState, dueTime, matchesQueue, matchesSearch, ownershipGap, rankWork,
  STAGE_LABELS, STAGE_SHORT,
  type StaffScreen, type StaffWorkspaceItem } from "../../lib/operations/staff-workspace";
import { type PortalRole } from "../../lib/domain/generated";
import type { StaffActionResult } from "./actions";
type Action = (previous:StaffActionResult|null, form:FormData) => Promise<StaffActionResult>;

const SAST = "Africa/Johannesburg";
const timeOnly = new Intl.DateTimeFormat("en-ZA",{ timeZone:SAST,hour:"2-digit",minute:"2-digit",hourCycle:"h23" });
const fullTime = new Intl.DateTimeFormat("en-ZA",{ timeZone:SAST,day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23" });
const settings = {
  today: { heading:"Today", view:"Shape of the day", caption:"Select an item on the timeline or in the queue to see the same detail.", rank:"Act on · ranked by risk",
    lanes:["Port deadlines","Open alerts","Intake & review"] },
  intake: { heading:"Intake & review", view:"Document intake", caption:"Scanning comes first. Only clean documents can be reviewed.", rank:"Review queue",
    lanes:["Scanning","Needs review","Scan blocked","Rejected"] },
  jobs: { heading:"Shipments", view:"Where every shipment is", caption:"One lane per stage. Select a shipment to open it below. Closed and cancelled shipments are hidden here.",
    rank:"Shipments · ranked by risk", lanes:ACTIVE_STAGES.map(stage => STAGE_LABELS[stage]) },
  deadlines: { heading:"Port deadlines", view:"Deadline clocks", caption:"Storage, demurrage and detention are separate clocks. Unconfirmed times never appear as real cutoffs.",
    rank:"Deadlines · ranked by risk", lanes:Object.values(CLOCK_LABELS) },
} as const;
const filters = [{key:"all",label:"Team"},{key:"mine",label:"Mine & backup"},{key:"unassigned",label:"Ownership gaps"}] as const;
const north = [...Array(6)].map((_,n) => ({ label:`${String(6+n*2).padStart(2,"0")}:00`,column:n*2+1 }));
function position(time:number) {
  const [hour,minute] = timeOnly.format(time).split(":").map(Number);
  return Math.min(100, Math.max(0, (hour+minute/60-6)/12*100));
}
/** Board PortalBC headline, e.g. "Good morning. 9 things need you today." Hour is read in SAST. */
export function todayHeadline(now:number, count:number) {
  const hour = Number(timeOnly.format(now).split(":")[0]);
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  if (!count) return `${greeting}. Nothing needs you right now.`;
  return `${greeting}. ${count} ${count===1 ? "thing needs" : "things need"} you today.`;
}
function description(item: StaffWorkspaceItem) {
  return `${item.reference} · Owner: ${item.owner ?? "missing"} · Backup: ${item.backup ?? "missing"}`;
}
function dueLabel(item: StaffWorkspaceItem) {
  const due = dueTime(item.dueAt);
  return due === null ? (item.kind === "deadline" ? "Time unknown" : "No due time recorded") : `${fullTime.format(due)} SAST`;
}
function detailText(item:StaffWorkspaceItem){
  if (item.kind==="deadline") return "Only a verified deadline with clean evidence is shown as a confirmed cutoff.";
  if (item.kind==="alert") return "Acknowledging in the workspace records the action. Delivery of an email does not count.";
  if (item.kind==="intake") return "Check the original document before verifying. Parser suggestions do not count as evidence.";
  return "Review this shipment’s recorded stage and who is responsible before moving it forward.";
}

function DeadlineTable({ items, selectedId, onSelect }: {
  items:readonly StaffWorkspaceItem[]; selectedId?:string; onSelect:(id:string) => void;
}) {
  return <section className="ds-block sw-deadline-table" aria-labelledby="sw-deadlines-title">
    <div className="ds-section-head"><h2 id="sw-deadlines-title">Deadline clocks</h2>
      <p>Storage, demurrage and detention are separate clocks. Select a row to see it below.</p></div>
    <div className="sw-table-scroll"><table>
      <thead><tr><th scope="col">Shipment</th><th scope="col">Clock</th><th scope="col">Free until</th>
        <th scope="col">Owner · backup</th><th scope="col"><span className="sw-visually-hidden">Select</span></th></tr></thead>
      <tbody>{items.map(x => {
        const due = dueTime(x.dueAt);
        return <tr key={x.id} data-selected={selectedId===x.id || undefined} data-tone={x.tone}>
          <th scope="row">{x.reference}</th>
          <td>{x.title}</td>
          <td className="sw-free-until">{due === null
            ? <><strong>Time unknown</strong><small>No hour recorded, so none is guessed</small></>
            : <><strong>{x.tone==="critical" ? `Passed · ${fullTime.format(due)} SAST` : `${fullTime.format(due)} SAST`}</strong>
              <small>{x.state}</small></>}</td>
          <td>{x.owner ?? "Owner missing"} · {x.backup ?? "backup missing"}</td>
          <td><Button variant={selectedId===x.id ? "primary" : "secondary"} aria-pressed={selectedId===x.id}
            onClick={() => onSelect(x.id)}>Open<span className="sw-visually-hidden"> {x.reference} {x.title}</span></Button></td>
        </tr>;
      })}</tbody>
    </table></div>
    <p className="sw-table-note">A date without an hour is never shown as a guessed time, and an unconfirmed time is never shown as a real cutoff.</p>
  </section>;
}

function StageTracker({ stage }: { stage:string }) {
  const current = ACTIVE_STAGES.indexOf(stage as typeof ACTIVE_STAGES[number]);
  if (current < 0) return null;
  return <div className="sw-stages">
    <p className="sw-stages-head"><strong>Stage · {STAGE_LABELS[stage]}</strong><code>{stage}</code></p>
    <ol aria-label="Shipment stages">{ACTIVE_STAGES.map((name,index) =>
      <li key={name} data-state={index<current ? "done" : index===current ? "current" : "next"}
        aria-current={index===current ? "step" : undefined}>
        <span aria-hidden="true">{index+1}</span>{STAGE_SHORT[name]}
        {index<current && <span className="sw-visually-hidden"> (done)</span>}
      </li>)}</ol>
  </div>;
}

function ItemAction({ item, staffId, role, runStaffAction }: { item:StaffWorkspaceItem; staffId:string; role:PortalRole; runStaffAction:Action }) {
  const [state,act,pending] = useActionState(runStaffAction,null);
  const allowed = !ownershipGap(item) && (role === "admin" || role === "director"
    || item.ownerId === staffId || item.backupId === staffId);
  const intent = item.kind==="alert" ? "acknowledge" : item.kind==="intake" && item.canVerify ? "verify"
    : item.kind==="job" && item.jobStage==="draft" ? "accept" : item.kind==="job" && item.jobStage==="accepted" ? "plan" : null;
  const label = intent==="acknowledge" ? "Acknowledge alert" : intent==="verify" ? "Verify clean document"
    : intent==="accept" ? "Accept job" : "Move to planned";
  if (!allowed || !intent) return null;
  return <form action={act} className="sw-action">
    <input type="hidden" name="record" value={item.recordId} /><input type="hidden" name="intent" value={intent} />
    {item.version !== undefined && <input type="hidden" name="version" value={item.version}/>}
    {intent==="verify" && <><a className="sw-text-link" href={`/api/operations/documents/${item.recordId}`}>Download clean document for review</a>
      <label><input required type="checkbox" name="reviewed" value="yes"/> I reviewed the original and it is correct.</label></>}
    <Button type="submit" disabled={pending || state?.ok}>{pending ? "Saving…" : label}</Button>
    {state && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
  </form>;
}

export function StaffBoard({ screen, items, initialNow, role, staffId, page=1, more=false, readOnly=false, runStaffAction }: {
  screen:StaffScreen; items:readonly StaffWorkspaceItem[]; initialNow:number;
  staffId:string; role:PortalRole; page?:number; more?:boolean; readOnly?:boolean; runStaffAction?:Action;
}) {
  const config = settings[screen];
  const clockFilters = screen === "deadlines" ? Object.values(CLOCK_LABELS).filter(kind => items.some(item => item.lane===kind)) : [];
  const [now,setNow] = useState(initialNow);
  const [filter,setFilter] = useState<typeof filters[number]["key"]>("all");
  const [clock,setClock] = useState("");
  const [search,setSearch] = useState("");
  const [selected,setSelected] = useState<string>();
  useEffect(() => {
    if (readOnly) return;
    const id = window.setInterval(() => setNow(Date.now()),60_000);
    return () => window.clearInterval(id);
  },[readOnly]);
  const queue = rankWork(items.map(item => item.kind==="deadline" ? {
    ...item, tone:deadlineState(item.dueAt,now).tone, state:deadlineState(item.dueAt,now).label,
  } : item),now);
  const visible = queue.filter(item => matchesQueue(item,filter,staffId) && (!clock || item.lane===clock)
    && (screen!=="jobs" || matchesSearch(item,search)));
  const active = visible.find(x => x.id===selected) ?? visible[0];
  const unknown = visible.filter(x => x.kind==="deadline" && !x.dueAt);
  const baseLanes = screen==="deadlines" ? clockFilters.filter(kind => visible.some(item => item.lane===kind && item.timelineAt)) : config.lanes;
  const laneNames = [...new Set([...baseLanes,...visible.filter(x => x.timelineAt || screen==="jobs").map(x => x.lane)])];
  const lanes = laneNames.filter(name => !clock || name===clock).map(name => ({
    id:name,name:screen==="jobs" ? `${name} · ${visible.filter(x => x.lane===name).length}` : name,entries:visible.filter(x => x.lane===name && (x.timelineAt || screen==="jobs")).map((x,index) => {
      const when = dueTime(x.timelineAt);
      return { id:x.id,label:x.kind==="deadline" ? `${x.reference} · ${x.title}` : x.title,status:x.tone,
        span:3, column:screen==="jobs" ? 1+(index%4)*3 : when === null ? 1 : 1+Math.min(9,Math.floor(position(when)*12/100)),
        time:screen==="jobs" || when===null ? x.state : fullTime.format(when) };
    }),
  }));
  const counts = [
    { label:"In this view",value:visible.length },
    { label:"Critical",value:visible.filter(x => x.tone==="critical").length,tone:"critical" as const },
    { label:"Time unknown",value:unknown.length,tone:"high" as const },
    { label:"Ownership gaps",value:visible.filter(ownershipGap).length },
  ];
  return <div className={`sw-board sw-${screen}`}>
    <h1 className="sw-heading">{config.heading}</h1>
    <NavStrip eyebrow={`${fullTime.format(now)} SAST · Staff workspace`}
      title={screen==="today" ? todayHeadline(now,queue.length)
        : screen==="jobs" ? `${queue.length} active shipment${queue.length===1 ? "" : "s"}` : config.heading} counts={counts}/>
    {(page>1 || more) && <nav aria-label="Work queue pages" className="sw-page-nav">
      {page>1 && <a className="sw-text-link" href={`?page=${page-1}`}>Previous page</a>}
      <span>Page {page} · Counts reflect this page only</span>
      {more && <a className="sw-text-link" href={`?page=${page+1}`}>Next page</a>}
    </nav>}
    {!!clockFilters.length && <nav className="sw-filters" aria-label="Deadline kind">
      <Button variant="secondary" aria-pressed={!clock} onClick={() => setClock("")}>All clocks</Button>
      {clockFilters.map(kind => <Button key={kind} variant="secondary" aria-pressed={clock===kind} onClick={() => setClock(kind)}>{kind}</Button>)}
    </nav>}
    {screen==="jobs" && <div className="sw-search">
      <label htmlFor="sw-shipment-search">Search shipments on this page</label>
      <input id="sw-shipment-search" type="search" value={search} autoComplete="off"
        placeholder="WO number, owner, backup or stage" onChange={event => setSearch(event.target.value)}/>
    </div>}
    {screen==="deadlines" && !!visible.length && <DeadlineTable items={visible} selectedId={active?.id} onSelect={setSelected}/>}
    {screen!=="deadlines" && (!!visible.length || screen==="jobs") && <Lanes title={config.view} description={config.caption} lanes={lanes}
      ticks={screen==="jobs" ? [] : north} unknown={unknown.map(x => ({id:x.id,label:`${x.reference} · ${x.title}`}))}
      now={screen==="jobs" ? undefined : { label:`Now ${timeOnly.format(now)} SAST`,percent:position(now) }}
      selectedId={active?.id} onSelect={setSelected}/>}
    <div className="sw-split">
      <RankedList title={config.rank} selectedId={active?.id} onSelect={setSelected}
        controls={<div className="sw-filters" role="group" aria-label="Work queue filter">{filters.map(f =>
          <Button key={f.key} variant="secondary" aria-pressed={filter===f.key} onClick={() => setFilter(f.key)}>{f.label}</Button>)}
          {active && <a className="sw-text-link sw-detail-link" href="#staff-item-detail">View selected details</a>}</div>}
        items={visible.map(x => ({ id:x.id,title:x.title,description:description(x),status:x.tone,detail:ownershipGap(x) ?? x.state }))}
        empty={<StateBlock state="empty" title="Nothing in this queue"
          description={queue.length ? "Change the filters to see more work." : "There are no items for this screen yet."}/>} />
      <div className="sw-selection" id="staff-item-detail" tabIndex={-1} aria-live="polite">
        {active && <DetailPanel title={active.title} reference={active.reference} status={{status:active.tone,detail:active.state}}>
          {ownershipGap(active) && <p className="sw-notice"><strong>{ownershipGap(active)}.</strong> Ask a workspace lead to assign this item before it can be acted on here.</p>}
          <dl className="sw-facts">
            <div><dt>Owner</dt><dd>{active.owner ?? "Not assigned"}</dd></div>
            <div><dt>Backup</dt><dd>{active.backup ?? "Not assigned"}</dd></div>
            <div><dt>Due</dt><dd>{dueLabel(active)}</dd></div>
            <div><dt>Escalation</dt><dd>{active.escalation ? `Level ${active.escalation}` : "Not escalated"}</dd></div>
          </dl>
          {active.kind==="job" && active.jobStage && <StageTracker stage={active.jobStage}/>}
          <p>{detailText(active)}</p>
          {!readOnly && runStaffAction && <ItemAction key={active.id} item={active} staffId={staffId} role={role} runStaffAction={runStaffAction}/>}
        </DetailPanel>}
      </div>
    </div>
  </div>;
}

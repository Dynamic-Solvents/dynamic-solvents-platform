"use client";

import { useState } from "react";
import {
  Block, Button, ConfirmPopover, Checklist, DataTable, DetailPanel, Field, Lanes, NavStrip, Pill, RankedList,
  StateBlock, StatusPill, Toast, STATUS_LABELS, type LanesProps, type RankedListProps, type StatusTone,
} from "../ds";

const ranked: RankedListProps["items"] = [
  { id: "release", title: "Upload release order", description: "WO-2041 · M2 · Backup L. Mokoena", status: "critical", detail: "overdue 3 h" },
  { id: "incident", title: "Acknowledge incident", description: "WO-2036 · Escalated from S. Naidoo", status: "critical", detail: "18 min" },
  { id: "storage", title: "Verify storage cutoff", description: "WO-2044 · M1 · Date only from source", status: "time_unknown" },
  { id: "review", title: "Review three uncertain fields", description: "WO-2045 · Draft", status: "high", detail: "11:00" },
  { id: "proof", title: "Review proof of delivery", description: "WO-2039 · M3 · T. Dlamini", status: "dispatched", detail: "15:00" },
  { id: "cutoff", title: "Confirm demurrage cutoff", description: "WO-2050 · M1 · Backup S. Naidoo", status: "high", detail: "16:00" },
];

const lanes: LanesProps["lanes"] = [
  { id: "port", name: "Port deadlines", entries: [
    { id: "release", label: "WO-2041 · Release order", status: "critical", time: "Overdue", column: 1, span: 3 },
    { id: "cutoff", label: "WO-2050", status: "high", time: "16:00", column: 11, span: 2 },
  ] },
  { id: "incidents", name: "Incidents", entries: [{ id: "incident", label: "WO-2036 · Escalated", status: "critical", time: "07:24", column: 2, span: 3 }] },
  { id: "intake", name: "Intake & review", entries: [{ id: "review", label: "WO-2045 · Review fields", status: "high", time: "11:00", column: 6, span: 3 }] },
  { id: "road", name: "On the road", entries: [{ id: "proof", label: "WO-2039 · M3 · T. Dlamini", status: "dispatched", time: "09:00 to 15:00", column: 4, span: 6 }] },
];

const ticks = [{ label: "06:00", column: 1 }, { label: "08:00", column: 3 }, { label: "10:00", column: 5 }, { label: "12:00", column: 7 }, { label: "14:00", column: 9 }, { label: "16:00", column: 11 }];
const docs = [{ ref: "WO-2041", title: "Release order", status: "expected" }, { ref: "WO-2039", title: "Delivery proof", status: "completed" }] as const;

export function TidelinePreview() {
  const [selectedId, setSelectedId] = useState("release");
  const [filter, setFilter] = useState<"all" | "mine" | "unassigned">("all");
  const [toast, setToast] = useState<string | null>(null);
  const selected = ranked.find(item => item.id === selectedId) ?? ranked[0];
  const shown = ranked.filter(item => filter === "all" || item.id === "storage" && filter === "unassigned" || item.id !== "storage" && filter === "mine");
  function select(id: string) {
    if (!shown.some(item => item.id === id)) setFilter("all");
    setSelectedId(id);
  }
  return <main className="ds-surface ds-preview">
    <div className="ds-preview-main">
      <div className="ds-preview-intro">
        <p className="ds-eyebrow">Dynamic Solvents / Component catalogue</p>
        <h1>Tideline <em>preview.</em></h1>
        <p>Shared foundations for the public site, staff workspace and client portal. All examples are fictional.</p>
      </div>

      <NavStrip eyebrow="Today · Example board · 07:42 SAST" title="Good morning. 6 things need you today."
        counts={[{ label: "critical", value: 2, tone: "critical" }, { label: "time unknown", value: 1 }, { label: "expected docs", value: 1 }]}
        actions={<>
          <Button onClick={() => { select("release"); setToast("Release order selected. This preview does not accept files."); }}>Upload work order</Button>
          <Button variant="outline-light" onClick={() => setToast("Manual creation is shown for design review only.")}>Create shipment manually</Button>
        </>} />

      <Lanes title="Shape of the day" description="Select an item to see it in the ranked list and detail panel."
        lanes={lanes} ticks={ticks} now={{ label: "Now · 07:42 SAST (example)", percent: 14.17 }}
        unknown={[{ id: "storage", label: "WO-2044 · Storage cutoff" }]} selectedId={selectedId} onSelect={select} />

      <div className="ds-preview-work">
        <RankedList title="Act on · ranked by risk" items={shown} selectedId={selectedId} onSelect={select}
          controls={<div className="ds-actions" role="group" aria-label="Filter work">
            {([["all", "All work"], ["mine", "Mine & backup"], ["unassigned", "Unassigned"]] as const).map(([value, label]) =>
              <Button key={value} variant={filter === value ? "ink" : "secondary"} aria-pressed={filter === value} onClick={() => {
                setFilter(value);
                if (value === "unassigned") setSelectedId("storage");
                if (value === "mine" && selectedId === "storage") setSelectedId("release");
              }}>{label}</Button>
            )}
          </div>} />
        <DetailPanel title={selected.title} reference={selected.description} status={{ status: selected.status, detail: selected.detail }}
          actions={<Button onClick={() => setToast(`Preview only: ${selected.title}. Nothing was changed.`)}>Try action</Button>}>
          {selected.id === "release" ? <>
            <dl className="ds-preview-meta">
              <div><dt>Why it exists</dt><dd>Required when work was accepted</dd></div>
              <div><dt>Owner · backup</dt><dd>You · L. Mokoena</dd></div>
              <div><dt>Done when</dt><dd>Clean file reviewed on M2</dd></div>
            </dl>
            <Checklist title="Before this truck can roll" items={[
              { label: "Collection appointment confirmed", state: "complete" },
              { label: "Customs evidence", state: "open" },
              { label: "Release order received and reviewed", state: "blocked" },
            ]} />
          </> : <p>This sample shows how a selected item opens in place. No operational changes are made.</p>}
        </DetailPanel>
      </div>

      {toast && <Toast tone="info" title={toast} onDismiss={() => setToast(null)} />}
      <div className="ds-preview-grid">
        <Block title="Actions & status" className="ds-preview-stack">
          <div className="ds-actions">
            <Button onClick={() => setToast("Primary action previewed.")}>Primary</Button>
            <Button variant="secondary" onClick={() => setToast("Secondary action previewed.")}>Secondary</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="ds-actions"><Pill>Fictional fixture</Pill>{(Object.keys(STATUS_LABELS) as StatusTone[]).map(status => <StatusPill status={status} key={status} />)}</div>
        </Block>
        <Block title="Fields" className="ds-preview-stack">
          <Field label="Work order reference" name="sample_reference" hint="Use the reference on your work order." autoComplete="off" placeholder="WO-2041" />
          <Field label="Client email" name="sample_email" type="email" hint="Shown to the client before sending." autoComplete="off" error="Enter an email address in the correct format." defaultValue="not-an-email" required />
        </Block>
        <Block title="Tables" className="ds-preview-stack">
          <DataTable caption="Evidence register" rows={docs} rowKey={row => row.ref} columns={[
            { key: "title", label: "Document", rowHeader: true, render: row => row.title },
            { key: "status", label: "Status", render: row => <StatusPill status={row.status} /> },
          ]} />
          <DataTable caption="Empty register" rows={[]} rowKey={() => ""} columns={[{ key: "ref", label: "Reference", render: () => null }]} />
        </Block>
      </div>
      <Block title="Workspace states" className="ds-preview-stack">
        <div className="ds-preview-grid">
          <StateBlock state="empty" title="Nothing to review" description="New documents will appear here." />
          <StateBlock state="loading" title="Reading the document" description="Your work order is being prepared in this example." />
          <StateBlock state="offline" title="You are offline" description="Review the example once your connection returns." />
          <StateBlock state="denied" title="You cannot open this item" description="Ask an admin to check your workspace access." />
          <StateBlock state="error" title="Evidence could not be read" description="Try again or enter the fields manually."
            action={<Button variant="secondary" onClick={() => setToast("Retry previewed. No request was sent.")}>Try again</Button>} />
        </div>
      </Block>
      <Block title="Notifications" className="ds-preview-stack">
        <Toast tone="success" title="Draft saved" description="The example does not save to a server." />
        <Toast tone="info" title="Review still needed" description="A notification does not complete the task." />
        <Toast tone="error" title="Client update failed" description="The task remains open until the client is told." />
      </Block>
      <Block title="Motion samples" className="ds-preview-stack" variant="navy">
        <div className="ds-preview-grid">
          <div className="ds-preview-motion-tile ds-motion-wipe">Wipe<small>One reveal</small></div>
          <div className="ds-preview-motion-tile ds-motion-rise">Rise<small>One entrance</small></div>
          <Button className="ds-motion-lift" onClick={() => setToast("Lift previewed.")}>Lift on focus or hover</Button>
          <div className="ds-preview-motion-tile ds-motion-zoom">Slow zoom<small>One gentle scale</small></div>
        </div>
        <div className="ds-preview-grid">
          <div className="ds-preview-motion-tile" data-reveal="left">Drift from left<small>Scroll reveal</small></div>
          <div className="ds-preview-motion-tile" data-reveal="up" style={{ ["--reveal-i" as string]: 1 }}>Rise on scroll<small>Staggered</small></div>
          <div className="ds-preview-motion-tile" data-reveal="right" style={{ ["--reveal-i" as string]: 2 }}>Drift from right<small>Scroll reveal</small></div>
          <div className="ds-preview-motion-tile" data-reveal="quiet">Quiet fade<small>Workspace rows</small></div>
        </div>
        <ConfirmPopover trigger="Sign out" triggerClassName="ds-button" title="Sign out?" description="You will return to the Dynamic Solvents home page." confirmLabel="Sign out" placement="bottom-start" onConfirm={() => setToast("Sign-out confirmed (preview only).")} />
      </Block>
    </div>
  </main>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { portalContext, sharedDocuments, shipments } from "../../../lib/client/data";
import { Block, NavStrip, StateBlock } from "../../ds";
import { PortalFrame, shipmentLabel } from "../surfaces";
import { DocumentList, type DocumentGroup } from "./DocumentList";

export const metadata: Metadata = { title: "Documents", robots: { index: false, follow: false } };

const WEEK = 7 * 24 * 60 * 60 * 1000;
const dayParts = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Johannesburg" });
const day = (at: Date) => { const part = (type: string) => dayParts.formatToParts(at).find(p => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`; };
const time = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Johannesburg" });
const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" });

function sharedLabel(at: Date, now: Date) {
  return dateKey.format(at) === dateKey.format(now) ? `today ${time.format(at)}` : day(at);
}

export default async function PortalDocuments() {
  const context = await portalContext();
  if (!context) redirect("/portal/invitation");
  const [documents, jobs] = await Promise.all([sharedDocuments(context), shipments(context).limit(500)]);
  const unavailable = Boolean(documents.error || jobs.error);
  const now = new Date();
  const byJob = new Map((jobs.data ?? []).map(job => [job.id as string, job]));

  const groups: DocumentGroup[] = [];
  for (const doc of documents.data ?? []) {
    let group = groups.find(entry => entry.jobId === doc.job_id);
    if (!group) {
      const job = byJob.get(doc.job_id);
      group = { jobId: doc.job_id, reference: job?.reference ?? "Shipment", summary: job ? shipmentLabel(job) : "", documents: [] };
      groups.push(group);
    }
    const at = new Date(doc.shared_at);
    group.documents.push({ id: doc.id, name: doc.display_name, sharedAt: doc.shared_at, sharedLabel: sharedLabel(at, now),
      isNew: now.getTime() - at.getTime() < WEEK });
  }
  const total = documents.data?.length ?? 0;
  const fresh = groups.reduce((n, group) => n + group.documents.filter(doc => doc.isNew).length, 0);
  const company = context.scope.displayName;

  return <PortalFrame identity={context.scope} active="/portal/documents">
    <h1 className="wp8-visually-hidden">Documents</h1>
    <NavStrip eyebrow={`Documents · shared with ${company}`} title={<>Every file our team <em>has shared with you.</em></>}
      counts={unavailable ? [] : total ? [{ label: "documents", value: total }, { label: "new this week", value: fresh }, { label: "shipments", value: groups.length }]
        : [{ label: "documents", value: 0 }]} />
    <div className="wp8-split wp8-docs-page">
      {unavailable ? <StateBlock state="error" title="Documents are temporarily unavailable" description="Try again shortly." /> : total ?
        <Block title="Shared documents" className="wp8-docs"><DocumentList groups={groups} /></Block> :
        <section className="ds-block wp8-docs-empty">
          <span className="wp8-doc-icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></svg></span>
          <h2>No documents shared yet</h2>
          <p>When our team shares a delivery note, invoice or proof of delivery, it appears here and on the shipment page.</p>
        </section>}
      <div className="wp8-stack">
        {total > 0 && <Block title="Not seeing a file?"><p>Our team shares documents once they are checked. {context.scope.role === "client_admin"
            ? "Ask for one on the shipment page under “Need something changed?”." : "Ask your company’s portal admin to request it."}</p>
          <Link className="ds-button" data-variant="secondary" href="/portal">Go to my shipments</Link></Block>}
        <Block variant="navy" title="Who can see these?"><p>Everyone at {company} with portal access.{total > 0 && " If our team stops sharing a file, it disappears here straight away."}</p></Block>
      </div>
    </div>
  </PortalFrame>;
}

import type { ReactNode } from "react";
import Link from "next/link";
import { Block, Button, NavStrip, Pill, StateBlock } from "../ds";
import { InviteForm, RequestForm, type JobOption } from "./forms";
import type { FormResult } from "./actions";

type Identity = { displayName: string; role: string };
export type Shipment = { id: string; reference: string; service: string; direction: string; status: string; customer_reference?: string | null;
  confirmed_eta?: string | null; eta_confirmed_by?: string | null };
export type RequestRow = { id: string; reference: string; status: string; request_type: string; requested_date?: string | null };
export type Update = { id: string; label: string; occurred_at: string | null; created_at: string };
export type Shared = { id: string; display_name: string };
export type TeamRow = { id: string; email: string; role: string; status?: string; delivery_state?: string };
type Action = (previous: FormResult, form: FormData) => Promise<FormResult>;
const stamp = new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Johannesburg" });
const labels: Record<string,string> = { accepted: "Accepted", planned: "Planned", ready: "Ready", dispatched: "In transit", completed: "Delivered",
  closed: "Closed", cancelled: "Cancelled", submitted: "Submitted", under_review: "Under review", declined: "Declined", general_road: "General road",
  reefer: "Refrigerated", containerised: "Containerised", bulk: "Bulk", quote: "Quote", booking: "Booking", change: "Change", legacy: "Previous request" };
const label = (key: string) => labels[key] ?? key.replaceAll("_", " ");
export const shipmentLabel = (job: Pick<Shipment, "service" | "status">) => `${label(job.service)} · ${label(job.status)}`;
export const clientRole = (role: string) => role === "client_admin" ? "Client admin" : "Client viewer";

export function PortalFrame({ identity, active, children }: { identity?: Identity; active?: string; children: ReactNode }) {
  const admin = identity?.role === "client_admin";
  const links = [{ name: "My shipments", href: "/portal" }, ...(admin ? [{ name: "Request work", href: "/portal/request" }] : []),
    { name: "Documents", href: "/portal/documents" }, ...(admin ? [{ name: "Team", href: "/portal/team" }] : [])];
  return <div className="wp8-frame">
    <a className="wp8-skip" href="#portal-main">Skip to content</a>
    <header className="wp8-nav"><div><strong>{identity?.displayName ?? "Dynamic Solvents"}</strong><small>Client portal</small></div>
      {identity && <>
        <nav aria-label="Client portal">{links.map(({ name, href }) =>
          <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{name}</Link>)}</nav>
        <form action="/api/auth/logout" method="post"><Button type="submit" variant="secondary">Sign out</Button></form>
      </>}
    </header>
    <main id="portal-main" className="wp8-main">{children}</main>
  </div>;
}

function Eta({ shipment }: { shipment: Shipment }) {
  return shipment.confirmed_eta && shipment.eta_confirmed_by
    ? <p className="wp8-eta" data-confirmed="true"><strong>{stamp.format(new Date(shipment.confirmed_eta))} SAST</strong><br />Confirmed by {shipment.eta_confirmed_by}</p>
    : <p className="wp8-eta">ETA not confirmed yet</p>;
}
function Progress({ status }: { status: string }) {
  const at = status === "accepted" ? 0 : status === "planned" || status === "ready" ? 1 : status === "dispatched" ? 2 :
    status === "completed" ? 3 : status === "closed" ? 4 : -1;
  if (at < 0) return null;
  return <ol className="wp8-progress" aria-label="Shipment progress">
    {["Accepted", "Preparing", "In transit", "Delivered", "Closed"].map((step, i) =>
      <li key={step} data-reached={i <= at} aria-current={i === at ? "step" : undefined}><span aria-hidden="true">{i < at ? "✓" : i + 1}</span>{step}</li>)}
  </ol>;
}
function ShipmentCard({ item }: { item: Shipment }) {
  return <article className="ds-block wp8-card">
    <div className="wp8-row"><h3><Link className="wp8-link" href={`/portal/shipments/${item.id}`}>{item.reference}</Link></h3><Pill>{label(item.status)}</Pill></div>
    <p>{label(item.service)} · {label(item.direction)}</p>
    <Progress status={item.status} /><Eta shipment={item} />
  </article>;
}
export function HomeScreen({ identity, jobs, requests, unavailable = false }: {
  identity: Identity; jobs: Shipment[]; requests: RequestRow[]; unavailable?: boolean;
}) {
  const open = jobs.filter((job) => !["closed", "completed", "cancelled"].includes(job.status)).length;
  return <PortalFrame identity={identity} active="/portal">
    <h1 className="wp8-visually-hidden">My shipments</h1>
    <NavStrip eyebrow="My shipments" title={`Welcome to ${identity.displayName}`} counts={unavailable ? [] :
      [{ label: "In progress", value: open }, { label: "Delivered", value: jobs.filter((job) => ["completed", "closed"].includes(job.status)).length }]}
      actions={identity.role === "client_admin" && <Link className="ds-button" data-variant="primary" href="/portal/request">Request work</Link>} />
    <div className="wp8-split">
      <section aria-label="All shipments"><h2>All shipments</h2><p>See your shipment status and any milestones our team has published.</p>
        {unavailable ? <StateBlock state="error" title="Shipment data is temporarily unavailable" description="Try again shortly." /> :
          jobs.length ? <div className="wp8-cards">{jobs.map((item) => <ShipmentCard key={item.id} item={item} />)}</div> :
          <StateBlock state="empty" title="No shipments yet" description="Accepted work will appear here." />}
      </section>
      <Block title="Your requests"><p>Our operations team reviews each request before work starts.</p>
        {unavailable ? <p>Requests are temporarily unavailable.</p> : requests.length ?
          <ul className="wp8-rows">{requests.map((row) => <li key={row.id}>
            <div><strong>{row.reference}</strong><small>{label(row.request_type)}{row.requested_date ? ` · ${row.requested_date}` : ""}</small></div>
            <Pill>{label(row.status)}</Pill></li>)}</ul> : <p>No requests yet.</p>}
      </Block>
    </div>
  </PortalFrame>;
}
export function RequestScreen({ identity, action, jobs, submissionKey, selectedJob }: {
  identity: Identity; action: Action; jobs: JobOption[]; submissionKey: string; selectedJob?: string;
}) {
  return <PortalFrame identity={identity} active="/portal/request"><h1>Request work</h1>
    <div className="wp8-split"><Block title="Tell us about the work">
      <RequestForm action={action} jobs={jobs} submissionKey={submissionKey} selectedJob={selectedJob} />
    </Block>
    <Block title="What happens next" variant="navy"><h3>Sending a request does not book a shipment.</h3>
      <ol className="wp8-timeline"><li><strong>Submitted</strong><p>We save the request with your reference.</p></li>
        <li><strong>Under review</strong><p>Our operations team checks the route, cargo and timing.</p></li>
        <li><strong>Accepted or declined</strong><p>Track the decision under Your requests.</p></li></ol>
    </Block></div>
  </PortalFrame>;
}
export function ShipmentScreen({ identity, job, updates, documents, updatesUnavailable = false, documentsUnavailable = false }: {
  identity: Identity; job: Shipment; updates: Update[]; documents: Shared[]; updatesUnavailable?: boolean; documentsUnavailable?: boolean;
}) {
  return <PortalFrame identity={identity} active="/portal">
    <Block variant="navy"><Link className="wp8-link" href="/portal">Back to My shipments</Link>
      <div className="wp8-row"><h1>{job.reference}</h1><Pill>{label(job.status)}</Pill></div>
      <p>{label(job.service)} · {label(job.direction)}{job.customer_reference ? ` · Reference: ${job.customer_reference}` : ""}</p>
      <Progress status={job.status} />
    </Block>
    <div className="wp8-split">
      <div className="wp8-stack"><Block title="What has happened so far"><p>Only updates published for your company appear here.</p>
        {updatesUnavailable ? <p>Updates are temporarily unavailable.</p> : updates.length ? <ol className="wp8-timeline">
          {updates.map((event) => <li key={event.id}><strong>{event.label}</strong><small>{stamp.format(new Date(event.occurred_at ?? event.created_at))} SAST</small></li>)}</ol>
          : <p>No published updates yet.</p>}
      </Block>
      {identity.role === "client_admin" && <Block title="Need something changed?"><p>Your shipment won’t change until the team confirms the request.</p>
        <Link className="ds-button" data-variant="primary" href={`/portal/request?job=${job.id}`}>Request a change</Link></Block>}</div>
      <div className="wp8-stack"><Block title="Estimated arrival"><Eta shipment={job} /><p>We only show a time when a named member of our team confirms it.</p></Block>
        <Block title="Shared documents">{documentsUnavailable ? <p>Documents are temporarily unavailable.</p> : documents.length ?
          <ul className="wp8-rows">{documents.map((doc) => <li key={doc.id}><span>{doc.display_name}</span>
            <a className="wp8-link" href={`/api/client/documents/${doc.id}`} aria-label={`Download ${doc.display_name}`}>Download</a></li>)}</ul> :
          <p>No shared documents yet.</p>}</Block>
      </div>
    </div>
  </PortalFrame>;
}
export function TeamScreen({ identity, members, invites, action, unavailable = false }: {
  identity: Identity; members: TeamRow[]; invites: TeamRow[]; action: Action; unavailable?: boolean;
}) {
  return <PortalFrame identity={identity} active="/portal/team">
    <h1 className="wp8-visually-hidden">Team access</h1>
    <NavStrip eyebrow="Team · Client admins only" title={`Who can use the portal at ${identity.displayName}`}
      counts={unavailable ? [] : [{ label: "Active", value: members.length }, { label: "Pending", value: invites.length }]} />
    <div className="wp8-split"><Block title="Members">
      {unavailable ? <StateBlock state="error" title="Team information is temporarily unavailable" description="Try again shortly." /> :
        <ul className="wp8-rows">{[...members, ...invites].map((row) => <li key={row.id}>
          <div><strong>{row.email}</strong><small>{clientRole(row.role)}</small></div>
          <Pill>{!row.status ? "Active" : row.delivery_state === "sent" ? "Invited" :
            row.delivery_state === "failed" ? "Delivery failed" : "Pending"}</Pill></li>)}</ul>}
    </Block><div className="wp8-stack"><Block title="Invite someone"><InviteForm action={action} /></Block>
      <Block variant="navy" title="Access stays with your company"><p>Viewers can see shipments and documents. They can’t send work requests or manage access.</p></Block></div></div>
  </PortalFrame>;
}

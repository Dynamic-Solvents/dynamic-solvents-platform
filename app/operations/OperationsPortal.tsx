"use client";

import Image from "../site-image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CaretDown,
  Check,
  CheckCircle,
  Clock,
  FileArrowUp,
  FileText,
  House,
  ListChecks,
  LockKey,
  MagnifyingGlass,
  ShieldCheck,
  SignOut,
  Truck,
  UserCircle,
  Warning,
  X,
} from "@phosphor-icons/react";
import { activity, documents, shipments, type Shipment } from "./operations-data";
import styles from "./operations.module.css";

type Role = "Director" | "Operations controller" | "Coordinator" | "Client viewer" | "Driver" | "Finance";
type View = "overview" | "shipments" | "documents" | "client" | "driver";

const roles: Role[] = ["Director", "Operations controller", "Coordinator", "Client viewer", "Driver", "Finance"];

export function OperationsPortal({ identityConfigured }: { identityConfigured: boolean }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [role, setRole] = useState<Role>("Operations controller");
  const [view, setView] = useState<View>("overview");
  const [selected, setSelected] = useState<Shipment>(shipments[0]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState("");

  const visibleShipments = useMemo(
    () => role === "Driver"
      ? shipments.filter((shipment) => shipment.id === "DEMO-2415")
      : role === "Client viewer"
        ? shipments.filter((shipment) => shipment.customer === "Demo consignee A")
        : shipments,
    [role],
  );

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }

  if (!previewOpen) {
    return (
      <main className={styles.signInShell}>
        <section className={styles.signInPanel}>
          <Link href="/" className={styles.backLink}><ArrowLeft /> Public website</Link>
          <Image className={styles.logo} src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" priority />
          <div className={styles.signInCopy}>
            <p className={styles.kicker}>Private operations</p>
            <h1>Every deadline.<br />Clearly owned.</h1>
            <p>A control workspace for shipment readiness, collection deadlines and accountable handovers.</p>
          </div>
          <div className={styles.configNotice} role="status">
            <ShieldCheck />
            <div>
              <strong>{identityConfigured ? "Identity configuration detected" : "Configuration required"}</strong>
              <p>Invitation-only email access, client organisation permissions and phone-based driver access are not enabled in this interface preview.</p>
            </div>
          </div>
          <button className={styles.accessButton} type="button" disabled>
            <LockKey /> Email me a secure sign-in link
          </button>
          <button className={styles.driverAccessButton} type="button" disabled><Truck /> Driver phone / WhatsApp access</button>
          <button className={styles.previewButton} type="button" onClick={() => setPreviewOpen(true)}>
            Open interface preview <ArrowRight />
          </button>
          <p className={styles.prototypeNote}><span>Interface preview</span> No live shipment data. All records and people shown are fictional.</p>
        </section>
        <aside className={styles.signInVisual} aria-hidden="true">
          <div className={styles.visualGrid} />
          <div className={styles.signalCard}><span>READY</span><strong>Collection window protected</strong><small>Owner and backup notified</small></div>
          <div className={styles.routeLine}><i /><i /><i /><i /></div>
          <p>CONTROL / VISIBILITY / ACTION</p>
        </aside>
      </main>
    );
  }

  function openShipment(shipment: Shipment) {
    setSelected(shipment);
    setDrawerOpen(true);
  }

  function chooseRole(nextRole: Role) {
    setRole(nextRole);
    setDrawerOpen(false);
    setView(nextRole === "Driver" ? "driver" : nextRole === "Client viewer" ? "client" : "overview");
  }

  return (
    <main className={styles.appShell}>
      <aside className={styles.sidebar}>
        <Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="Dynamic Solvents" />
        <nav aria-label="Operations navigation">
          <button className={view === "overview" ? styles.navActive : ""} onClick={() => setView("overview")}><House /> Control centre</button>
          <button className={view === "shipments" ? styles.navActive : ""} onClick={() => setView("shipments")}><ListChecks /> Shipments <span>3</span></button>
          {role !== "Client viewer" && role !== "Driver" && <button className={view === "documents" ? styles.navActive : ""} onClick={() => setView("documents")}><FileText /> Document review <span>1</span></button>}
          {role === "Driver" && <button className={view === "driver" ? styles.navActive : ""} onClick={() => setView("driver")}><Truck /> Driver workspace</button>}
        </nav>
        <div className={styles.sidebarStatus}>
          <span><i /> Preview environment</span>
          <small>Integrations are disconnected</small>
        </div>
        <button className={styles.exitButton} onClick={() => setPreviewOpen(false)}><SignOut /> Exit preview</button>
      </aside>

      <section className={styles.workspace}>
        <header className={styles.topbar}>
          <div><p>Saturday, 06 September</p><strong>{role === "Driver" ? "My assigned work" : role === "Client viewer" ? "Client shipment tracking" : "Operations control centre"}</strong></div>
          <div className={styles.topActions}>
            <label className={styles.search}><MagnifyingGlass /><input aria-label="Search demo records" placeholder="Search shipments" /></label>
            <button className={styles.iconButton} aria-label="Notifications"><Bell /><span /></button>
            <label className={styles.roleSelect}><UserCircle /><select value={role} onChange={(event) => chooseRole(event.target.value as Role)}>{roles.map((item) => <option key={item}>{item}</option>)}</select><CaretDown /></label>
          </div>
        </header>

        <div className={styles.previewBar}><ShieldCheck /> Interface preview · no live systems connected</div>

        {view === "overview" && (
          <div className={styles.content}>
            <section className={styles.pageHeading}>
              <div><p className={styles.kicker}>Live operating picture</p><h1>Good morning, Lerato.</h1><p>One shipment needs acknowledgement before storage exposure begins.</p></div>
              <button className={styles.newButton} onClick={() => notify("New shipment form is available in the production build plan.")}>New shipment <ArrowRight /></button>
            </section>

            <section className={styles.metricStrip} aria-label="Operations summary">
              <article><span className={styles.metricIconCritical}><Warning /></span><div><small>Action required</small><strong>{acknowledged ? "0" : "1"}</strong><p>{acknowledged ? "Critical queue acknowledged" : "Acknowledgement overdue in 08:42"}</p></div></article>
              <article><span><Clock /></span><div><small>At risk</small><strong>1</strong><p>Due within the next 24 hours</p></div></article>
              <article><span><Truck /></span><div><small>In motion</small><strong>1</strong><p>Transport booked or dispatched</p></div></article>
              <article><span><FileText /></span><div><small>Needs review</small><strong>1</strong><p>Source fields require confirmation</p></div></article>
            </section>

            {!acknowledged && (
              <section className={styles.criticalBanner}>
                <span><Warning weight="fill" /></span>
                <div><p>ACTION REQUIRED · IMPORT</p><h2>{shipments[0].container} is ready for collection</h2><small>Last free today at 14:00 · potential exposure {shipments[0].exposure}</small></div>
                <button onClick={() => { setAcknowledged(true); notify("Acknowledged. The audit event has been added to this preview."); }}><Check /> Acknowledge</button>
                <button className={styles.bannerLink} onClick={() => openShipment(shipments[0])}>Open shipment <ArrowRight /></button>
              </section>
            )}

            {acknowledged && <div className={styles.resolvedBanner}><CheckCircle weight="fill" /> Critical alert acknowledged in this preview. Pickup ownership remains visible until gate-out is confirmed.</div>}

            <section className={styles.sectionBlock}>
              <div className={styles.sectionTitle}><div><p className={styles.kicker}>Priority queue</p><h2>What needs attention</h2></div><button onClick={() => setView("shipments")}>View all shipments <ArrowRight /></button></div>
              <ShipmentTable shipments={visibleShipments} onOpen={openShipment} />
            </section>

            <div className={styles.bottomGrid}>
              <section className={styles.sectionBlock}>
                <div className={styles.sectionTitle}><div><p className={styles.kicker}>Handover health</p><h2>Today’s controls</h2></div></div>
                <div className={styles.controlList}>
                  <div><CheckCircle /><span><strong>Duty coverage assigned</strong><small>Primary and backup coverage through 23:59</small></span><b>Covered</b></div>
                  <div><Warning /><span><strong>Document review queue</strong><small>One work order has four unverified fields</small></span><b className={styles.warnText}>Review</b></div>
                  <div><CheckCircle /><span><strong>Notification worker</strong><small>Preview state · provider connections disabled</small></span><b>Healthy</b></div>
                </div>
              </section>
              <section className={`${styles.sectionBlock} ${styles.activityBlock}`}>
                <div className={styles.sectionTitle}><div><p className={styles.kicker}>Audit trail</p><h2>Recent activity</h2></div></div>
                {activity.slice(0, 3).map((item) => <div className={styles.activityRow} key={item.time}><time>{item.time}</time><span><strong>{item.title}</strong><small>{item.detail}</small></span></div>)}
              </section>
            </div>
          </div>
        )}

        {view === "shipments" && <ListView shipments={visibleShipments} onOpen={openShipment} />}
        {view === "documents" && <DocumentsView notify={notify} />}
        {view === "client" && <ClientView shipment={visibleShipments[0]} />}
        {view === "driver" && <DriverView notify={notify} />}
      </section>

      {drawerOpen && <ShipmentDrawer shipment={selected} acknowledged={acknowledged} onClose={() => setDrawerOpen(false)} onAcknowledge={() => { setAcknowledged(true); notify("Shipment acknowledged in this preview."); }} />}
      {toast && <div className={styles.toast} role="status"><CheckCircle weight="fill" /> {toast}</div>}
    </main>
  );
}

function ClientView({ shipment }: { shipment: Shipment }) {
  return <div className={styles.content}><section className={styles.pageHeading}><div><p className={styles.kicker}>Client shipment tracking</p><h1>Your movements.</h1><p>A read-only view of shipments assigned to your organisation.</p></div></section><section className={styles.driverCard}><div className={styles.driverCardTop}><span><Truck/></span><div><p>{shipment.id} · {shipment.movement}</p><h2>{shipment.container}</h2><small>{shipment.state}</small></div><b>{shipment.deadline}</b></div><div className={styles.driverRoute}><i/><div><small>ROUTE</small><strong>{shipment.route}</strong><span>{shipment.deadlineLabel}</span></div><i/><div><small>NEXT UPDATE</small><strong>Movement milestone</strong><span>Updates appear after the operations team confirms them.</span></div></div></section><section className={styles.reviewNotice}><FileText/><div><strong>Authorised documents</strong><p>Only documents approved for your organisation appear here. Operational notes, internal alerts and other customers remain private.</p></div></section></div>;
}

function ShipmentTable({ shipments: rows, onOpen }: { shipments: Shipment[]; onOpen: (shipment: Shipment) => void }) {
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead><tr><th>Shipment</th><th>Movement</th><th>Status</th><th>Critical deadline</th><th>Owner</th><th>Risk</th><th><span className={styles.srOnly}>Open</span></th></tr></thead>
        <tbody>{rows.map((shipment) => <tr key={shipment.id}>
          <td><button className={styles.shipmentName} onClick={() => onOpen(shipment)}><strong>{shipment.container}</strong><small>{shipment.id} · {shipment.customer}</small></button></td>
          <td>{shipment.movement}</td><td><span className={styles.statusDot}><i />{shipment.state}</span></td>
          <td><strong className={shipment.risk === "critical" ? styles.dangerText : ""}>{shipment.deadline}</strong><small className={styles.cellSub}>{shipment.deadlineLabel}</small></td>
          <td>{shipment.owner}</td><td><span className={`${styles.risk} ${styles[shipment.risk.replace("-", "")]}`}>{shipment.risk.replace("-", " ")}</span></td>
          <td><button className={styles.rowArrow} aria-label={`Open ${shipment.id}`} onClick={() => onOpen(shipment)}><ArrowRight /></button></td>
        </tr>)}</tbody>
      </table>
    </div>
  );
}

function ListView({ shipments: rows, onOpen }: { shipments: Shipment[]; onOpen: (shipment: Shipment) => void }) {
  return <div className={styles.content}><section className={styles.pageHeading}><div><p className={styles.kicker}>Movement register</p><h1>Shipments</h1><p>Every active movement, deadline and accountable owner.</p></div></section><section className={styles.sectionBlock}><ShipmentTable shipments={rows} onOpen={onOpen} /></section></div>;
}

function DocumentsView({ notify }: { notify: (message: string) => void }) {
  return <div className={styles.content}><section className={styles.pageHeading}><div><p className={styles.kicker}>Human verification</p><h1>Document review</h1><p>Extracted values remain drafts until an authorised person confirms them.</p></div><button className={styles.newButton} onClick={() => notify("Upload opened in preview mode; no file was transmitted.")}><FileArrowUp /> Upload source</button></section><section className={styles.sectionBlock}><div className={styles.documentList}>{documents.map((document) => <article key={document.name}><FileText /><div><strong>{document.name}</strong><small>{document.kind} · {document.reviewer}</small></div><span className={document.status === "Needs review" ? styles.needsReview : styles.verified}>{document.status}</span><button onClick={() => notify(`${document.name} opened in review preview.`)}>Review <ArrowRight /></button></article>)}</div></section><section className={styles.reviewNotice}><Warning /><div><strong>Readiness and last-free deadlines are never auto-confirmed.</strong><p>OCR suggestions display source evidence and confidence, but require a recorded human decision.</p></div></section></div>;
}

function DriverView({ notify }: { notify: (message: string) => void }) {
  const job = shipments[2];
  return <div className={styles.content}><section className={styles.pageHeading}><div><p className={styles.kicker}>Driver workspace</p><h1>One assigned job.</h1><p>Only work assigned to this driver identity appears here.</p></div></section><section className={styles.driverCard}><div className={styles.driverCardTop}><span><Truck /></span><div><p>{job.id} · {job.movement}</p><h2>{job.container}</h2><small>{job.state}</small></div><b>Today · 11:00</b></div><div className={styles.driverRoute}><i /><div><small>COLLECT</small><strong>Cape Town Port</strong><span>Collection window 10:30–11:00</span></div><i /><div><small>DELIVER</small><strong>Bellville, Cape Town</strong><span>Contact shown after secure sign-in</span></div></div><div className={styles.driverActions}><button onClick={() => notify("Job acknowledged in this preview.")}><Check /> Acknowledge job</button><button onClick={() => notify("Evidence picker opened in preview mode; no file was transmitted.")}><FileArrowUp /> Upload collection evidence</button></div></section></div>;
}

function ShipmentDrawer({ shipment, acknowledged, onClose, onAcknowledge }: { shipment: Shipment; acknowledged: boolean; onClose: () => void; onAcknowledge: () => void }) {
  return <div className={styles.drawerBackdrop} onMouseDown={onClose}><aside className={styles.drawer} onMouseDown={(event) => event.stopPropagation()} aria-label="Shipment details"><header><div><p>{shipment.id} · {shipment.movement}</p><h2>{shipment.container}</h2></div><button onClick={onClose} aria-label="Close shipment"><X /></button></header><div className={styles.drawerAlert}><Warning /><div><small>{shipment.risk.toUpperCase()}</small><strong>{shipment.deadlineLabel}</strong><span>{shipment.exposure}</span></div>{shipment.risk === "critical" && !acknowledged && <button onClick={onAcknowledge}>Acknowledge</button>}</div><dl className={styles.shipmentFacts}><div><dt>Route</dt><dd>{shipment.route}</dd></div><div><dt>Owner</dt><dd>{shipment.owner}</dd></div><div><dt>Backup</dt><dd>{shipment.backup}</dd></div><div><dt>Verified source</dt><dd>{shipment.source}</dd></div></dl><section className={styles.timeline}><p className={styles.kicker}>Activity timeline</p><h3>Traceable from intake to handover</h3>{activity.map((item, index) => <div key={item.time}><span className={index === 0 ? styles.timelineActive : ""}><i /></span><time>{item.time}</time><p><strong>{item.title}</strong><small>{item.detail}</small></p></div>)}</section><footer><button onClick={onClose}>Close</button><button onClick={() => window.print()}>Export activity <ArrowRight /></button></footer></aside></div>;
}

"use client";
import Link from "next/link";
import { useState } from "react";
import { PublishedProgress } from "./PublishedProgress";
import { clientStatusLabel } from "../../lib/operations/client-workflow";
import styles from "../workspace/role-pages.module.css";
import board from "./shipment-board.module.css";
type Update = { id:string; job_id:string; label:string; occurred_at:string|null; confirmed_eta_at:string|null; created_at:string; progress_snapshot?:unknown };
type Shipment = { id:string; job_number:string; status:string; service_type:string; direction:string; customer_reference:string|null };
const date = (value:string) => new Date(value).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg",dateStyle:"medium",timeStyle:"short"}) + " SAST";
export function ShipmentBoard({shipments,updates,updatesUnavailable}:{shipments:Shipment[];updates:Update[];updatesUnavailable:boolean}) {
  const [selected,setSelected]=useState(shipments[0]?.id??"");
  const job=shipments.find(item=>item.id===selected)??shipments[0];
  const timeline=updates.filter(update=>update.job_id===job?.id);
  const eta=timeline.find(update=>update.confirmed_eta_at)?.confirmed_eta_at;
  return <div className={styles.columns}><section className={styles.panel} aria-label="Company shipments">
    {!shipments.length ? <p className={styles.empty}>Your published shipments will appear here once operations accepts and shares your work.</p> : <ul className={board.shipments}>{shipments.map(item=>{
      const latest=updates.find(update=>update.job_id===item.id);
      return <li key={item.id} data-selected={job?.id===item.id}><button type="button" onClick={()=>setSelected(item.id)} aria-pressed={job?.id===item.id}><span><strong>{item.job_number}</strong><small>{item.customer_reference || item.service_type.replaceAll("_"," ")}</small></span><span className={styles.status}>{clientStatusLabel(item.status)}</span><span>{updatesUnavailable ? "Updates unavailable" : latest?.label??"Awaiting a published update"}<small>{latest?.confirmed_eta_at ? date(latest.confirmed_eta_at) : "ETA awaiting confirmation"}</small></span></button><Link href={`/client/jobs/${item.id}`}>Open shipment</Link></li>;
    })}</ul>}
  </section><aside className={styles.panel} aria-label="Published shipment details">{job ? <><h2>{job.job_number}</h2><span className={styles.status}>{clientStatusLabel(job.status)}</span><h3>Latest approved update</h3>{updatesUnavailable ? <p role="alert">Updates are temporarily unavailable. Open the shipment to retry.</p> : <p>{timeline[0]?.label??"Operations has not published an update yet."}</p>}<ol className={board.timeline}>{timeline.slice(0,5).map(update=><li key={update.id}><strong>{update.label}</strong><time dateTime={update.occurred_at??update.created_at}>{date(update.occurred_at??update.created_at)}</time></li>)}</ol>{timeline.find(u=>u.progress_snapshot)&&<PublishedProgress snapshot={timeline.find(u=>u.progress_snapshot)!.progress_snapshot} publishedAt={timeline.find(u=>u.progress_snapshot)!.created_at}/>}<h3>Confirmed delivery estimate</h3><p>{eta ? date(eta) : "Awaiting confirmation"}</p><Link className={styles.secondary} href={`/client/jobs/${job.id}`}>Updates &amp; shared documents</Link></> : <><h2>Shipment updates</h2><p>Select a published shipment to see the latest approved update.</p></>}<div className={styles.actions}><Link href="/client/bookings">Booking requests</Link></div></aside></div>;
}

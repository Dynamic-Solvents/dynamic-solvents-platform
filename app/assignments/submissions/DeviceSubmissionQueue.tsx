"use client";
import { useEffect,useState } from "react";
import { allReports } from "../../../public/driver/store.mjs";
import styles from "../../workspace/role-pages.module.css";
type LocalReport={report:{id:string;grantId:string;kind:string};state:string;error?:string};
export function DeviceSubmissionQueue({accessIds}:{accessIds:string[]}) {
  const [rows,setRows]=useState<LocalReport[]|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{let active=true;void allReports().then((reports:LocalReport[])=>{if(active){setRows(reports.filter(row=>accessIds.includes(row.report.grantId)));setError(false);}}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[accessIds,attempt]);
  return <section className={styles.panel}><h2>Saved on this device</h2><p>Saved reports remain on this device until operations confirms receipt. Staff review is a separate step.</p>{error?<p role="alert">Device storage is unavailable. Keep your evidence and contact operations.</p>:rows===null?<p role="status">Reading device submissions…</p>:!rows.length?<p className={styles.empty}>No locally saved reports for your assigned movements on this browser.</p>:<ul className={styles.list}>{rows.map(row=><li key={row.report.id}><strong>{row.report.kind.replaceAll("_"," ")}</strong> <span className={styles.status}>{row.state.replaceAll("_"," ")}</span></li>)}</ul>}<div className={styles.actions}><button className={styles.secondary} onClick={()=>setAttempt(value=>value+1)}>Refresh device queue</button><a className={styles.primary} href="/driver/?view=submissions">Retry or export in reporting workspace</a></div></section>;
}

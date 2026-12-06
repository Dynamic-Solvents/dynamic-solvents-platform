'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';
import { allReports } from '../../public/driver/store.mjs';
import { clearForLogout,finishLogout } from '../../public/driver/logout.mjs';
import styles from '../workspace/role-pages.module.css';
type Row={state:string;report:{id:string;kind:string};proof?:unknown};
export default function LogoutPage(){
 const [rows,setRows]=useState<Row[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirmed,setConfirmed]=useState(false),[cleared,setCleared]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;void allReports().then((saved:Row[])=>{if(active){setRows(saved.filter(row=>row.state!=='synced'));setError('');}}).catch(()=>{if(active)setError('Device storage could not be checked. Retry before clearing or signing out. Keep your evidence secure.');});return()=>{active=false;};},[attempt]);
 function exportRows(){const url=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),reports:rows},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='pending-driver-reports.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function logout(){if(busy||rows===null||(!cleared&&rows.length&&!confirmed))return;setBusy(true);setError('');try{
  if(!cleared){await clearForLogout();setCleared(true);for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('ds-submission:')||key?.startsWith('dynamic-solvents-client-request:')||key?.startsWith('ds-invite:'))sessionStorage.removeItem(key);}}
  await finishLogout();window.location.replace('/login');
 }catch(error){setError(error instanceof Error?error.message:'Sign-out is incomplete. Reconnect and retry.');}finally{setBusy(false);}}
 return <main className={styles.page}><section className={styles.panel} style={{maxWidth:680,marginInline:'auto'}}><h1>Sign out safely</h1>{rows===null&&!error&&<p role="status">Checking saved reports on this device…</p>}{rows!==null&&<><p>{cleared?'Local task data has been cleared. Finish ending your session.':rows.length?`${rows.length} reports have not been received by operations. Export or sync them before clearing this device.`:'Your account session and locally saved task data will be cleared.'}</p>{rows.length>0&&!cleared&&<><button className={styles.secondary} onClick={exportRows}>Export unsent reports</button><p>Exports contain private proof. Share them only with operations using your agreed secure channel.</p><label><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} disabled={busy}/> I have kept the evidence I need and want to clear this device.</label></>}<div className={styles.actions}><button className={styles.primary} disabled={busy||(!cleared&&rows.length>0&&!confirmed)} onClick={()=>void logout()}>{busy?'Signing out…':cleared?'Retry sign out':'Clear device and sign out'}</button>{!cleared&&<Link href="/login/continue" className={styles.secondary}>Keep working</Link>}</div></>}{error&&<p role="alert">{error}</p>}{rows===null&&error&&<button onClick={()=>setAttempt(value=>value+1)}>Retry device check</button>}</section></main>;
}

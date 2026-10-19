import {publishedProgress} from "../../lib/operations/client-conversation-progress";
import {clientStatusLabel} from "../../lib/operations/client-workflow";
import styles from "./client-finish.module.css";
export function PublishedProgress({snapshot,publishedAt}:{snapshot:unknown;publishedAt:string}){
 const progress=publishedProgress(snapshot);if(!progress)return null;
 const complete=progress.movements.filter(m=>["completed","closed"].includes(m.status)).length;
 return <section aria-label="Staff-published route and movement progress"><h3>{progress.routeFrom} <span aria-hidden="true">→</span><span className="sr-only"> to </span> {progress.routeTo}</h3><p><strong>{complete} of {progress.movements.length} movements complete</strong></p><p className={styles.hint}>Reviewed and published {new Date(publishedAt).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})} SAST. This is the last published snapshot.</p><ol style={{paddingInlineStart:20,display:"grid",gap:12}}>{progress.movements.map(m=><li key={m.id}><strong>{m.label}</strong> <span className={styles.status}>{clientStatusLabel(m.status)}</span>{m.plannedQuantity!==null&&<p>{m.completedQuantity} of {m.plannedQuantity} {m.unit} complete · verified by operations</p>}</li>)}</ol></section>;
}

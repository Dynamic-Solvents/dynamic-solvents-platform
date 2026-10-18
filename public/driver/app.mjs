import {allReports,saveReport,getTask,saveTask,clearDevice} from "./store.mjs";
import {flushReports} from "./outbox.mjs";
const el=(id)=>document.getElementById(id);
let task=null, syncing=false, installPrompt=null, storageReady=true, savedCopy=false;
let token=location.hash.slice(1);
const openSubmissions=new URLSearchParams(location.search).get("view")==="submissions";
history.replaceState(null,"",location.pathname);
const say=(message)=>{el("status").textContent=message;el("status").dataset.tone=!storageReady ? "critical" : (!navigator.onLine || /offline|reconnect|not connect/i.test(message)) ? "warning" : "info";};
function updateStopOptions(){
  const kind=el("kind").value, selected=el("stop").value;el("stop").replaceChildren();
  for(const stop of task?.stops||[]){
    if(kind==="completion" && stop.type!=="delivery")continue;
    if(kind==="collected" && stop.type!=="pickup")continue;
    const option=document.createElement("option");option.value=stop.id;option.textContent=stop.name;el("stop").append(option);
  }
  if([...el("stop").options].some(option=>option.value===selected))el("stop").value=selected;
  renderStopFocus();
}
function renderStopFocus() {
  const stops=task?.stops||[];
  const reportedStop=!el("stop-field").hidden && stops.find(stop=>stop.id===el("stop").value);
  const authoritative=stops.length>0 && stops.every(stop=>["planned","arrived","completed"].includes(stop.progressStatus));
  const next=authoritative ? stops.find(stop=>stop.progressStatus!=="completed") : null;
  const focused=reportedStop||next||(!authoritative ? stops[0] : null);
  el("next-stop-label").textContent=reportedStop ? "Reporting at this stop" : authoritative ? "Next stop" : "First assigned stop";
  el("next-stop-name").textContent=focused?.name||(authoritative ? "All stops confirmed complete" : "No stops recorded");
  el("next-stop-address").textContent=focused?.address||"";
  el("next-stop-note").textContent=reportedStop ? "Check the stop before saving your report. Operations reviews all reports." : authoritative ? "Stop progress is confirmed by operations. Your reports remain subject to review." : "Follow the instructions from operations. Stop completion is not available in this saved task.";
}
const storageFailure=(error)=>["QuotaExceededError","SecurityError","InvalidStateError","NotReadableError"].includes(error?.name);
function stopOfflineCapture() {
  storageReady=false;
  el("save").disabled=true;
  el("sync").disabled=true;
  el("export").disabled=true;
  say(`Device storage is unavailable or full. Stop capturing reports here. Keep your evidence and call operations${task?.operationsContact ? ` at ${task.operationsContact}` : " using your agreed phone route"} for staff-assisted recovery. Do not clear browser data.`);
}
async function encodeProof(file) {
  const bytes=new Uint8Array(await file.arrayBuffer());let binary="";
  for(let offset=0;offset<bytes.length;offset+=32768)binary+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
  return btoa(binary);
}
async function api(path,options={}) {
  const r=await fetch(`/api/driver/${path}`,{cache:"no-store",signal:AbortSignal.timeout(20000),...options});
  const data=await r.json().catch(()=>({error:"Service returned an unreadable response."}));
  return {...data,ok:r.ok,status:r.status};
}
function renderTask() {
  el("task").hidden=!task;
  if(!task) return;
  el("reference").textContent=task.reference;
  el("summary").textContent=`${task.assignee} · ${task.vehicle} · ${task.movementStatus}`;
  el("instructions").textContent=task.instructions || "No additional instructions recorded.";
  el("contact").textContent=task.operationsContact;
  el("expiry").textContent=`Access expires ${new Date(task.expiresAt).toLocaleString()}`;
  const offline=!navigator.onLine||savedCopy;
  el("connection").textContent=offline ? "Saved copy" : "Online";
  el("connection").dataset.mode=offline ? "offline" : "online";
  el("cargo").textContent=typeof task.cargoSummary==="string" ? task.cargoSummary : "";
  el("cargo").hidden=!el("cargo").textContent;
  el("stops").replaceChildren(); el("stop").replaceChildren();
  for(const stop of task.stops) {
    const li=document.createElement("li"), name=document.createElement("strong"), detail=document.createElement("span");
    name.textContent=stop.name;detail.className="stop-detail";detail.textContent=stop.address;li.append(name,detail);
    const type=stop.type==="pickup" ? "Collection" : stop.type==="delivery" ? "Delivery" : "Stop";
    const progress=["planned","arrived","completed"].includes(stop.progressStatus) ? stop.progressStatus : null;
    const state=document.createElement("span");state.className="stop-progress";state.textContent=`${type}${progress ? ` · ${progress==="completed" ? "Complete · confirmed by operations" : progress==="arrived" ? "Arrival confirmed by operations" : "Planned"}` : ""}`;
    if(progress)li.dataset.progress=progress;li.append(state);el("stops").append(li);
  }
  updateStopOptions();
  let reviews=el("reviews");if(!reviews){reviews=document.createElement("section");reviews.id="reviews";el("task").append(reviews);}reviews.replaceChildren();
  const heading=document.createElement("h2");heading.textContent="Received by operations";reviews.append(heading);
  if(!(task.reports||[]).length){const empty=document.createElement("p");empty.textContent="No reports received for this assignment yet.";reviews.append(empty);}
  for(const report of task.reports||[]) {const p=document.createElement("p");p.textContent=`${report.kind.replaceAll("_"," ")} · ${report.review}`;if(report.hasProof && report.scan==="clean"){const a=document.createElement("a");a.href=`/api/driver/evidence/${report.id}`;a.textContent=" · Download scanned proof";p.append(a);}reviews.append(p);}
}
async function renderQueue() {
  const rows=await allReports(); el("queue").replaceChildren();
  el("queue-summary").textContent=`${rows.filter((r)=>r.state!=="synced").length} pending or failed; ${rows.filter((r)=>r.state==="synced").length} received by operations.`;
  for(const row of rows) {
    const li=document.createElement("li"), heading=document.createElement("div"), name=document.createElement("strong"), state=document.createElement("span"), detail=document.createElement("p");
    li.dataset.state=row.state;heading.className="queue-report";name.textContent=row.report.kind.replaceAll("_"," ");state.className="queue-state";
    state.textContent=row.state==="synced" ? "Received by operations" : row.state==="failed" ? "Needs attention" : "Not yet received";
    heading.append(name,state);detail.className="queue-detail";detail.textContent=`${row.state==="synced" ? "Receipt confirmed; staff review is separate." : "Saved on this device. Keep this page and your evidence."}${row.report.grantId!==task?.grantId ? " Previous assignment: open the matching task to retry." : ""}${row.error ? ` ${row.error}` : ""}`;
    li.append(heading,detail);el("queue").append(li);
  }
}
async function sync() {
  if(syncing || !storageReady || !task || localStorage.getItem("ds-driver-logout")) return;
  syncing=true;el("sync").disabled=true;el("logout").disabled=true;el("activate").disabled=true;
  try {await flushReports(await allReports(),task.grantId,(body)=>api("reports",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}),saveReport);await renderQueue();}
  catch{say("Device session changed or storage is unavailable. Reload before retrying.");}
  finally{syncing=false;el("sync").disabled=false;el("logout").disabled=false;el("activate").disabled=false;}
}
async function refresh() {
  try {
    if(localStorage.getItem("ds-driver-logout")) {
      await clearDevice();
      const r=await api("session",{method:"DELETE"});if(!r.ok) throw new Error();
      localStorage.removeItem("ds-driver-logout");
    }
    const response=await api("task");
    if(response.ok) {savedCopy=false;task=response;await saveTask(task);el("access").hidden=true;renderTask();say("Assignment loaded. Reports are reviewed by operations.");await sync();}
    else if(response.status===403) {task=null;await saveTask(null);renderTask();el("access").hidden=false;say(response.error);}
    else throw new Error();
  } catch {
    savedCopy=true;
    task=localStorage.getItem("ds-driver-logout") ? null : await getTask().catch(()=>null);
    if(task && Date.parse(task.expiresAt)<=Date.now()) task=null;
    renderTask();say(localStorage.getItem("ds-driver-logout") ? "Logout is pending. Local data may still be on this device. Keep it secure and reconnect to clear data and revoke access." : task ? "Offline copy. Reports will stay on this device until received by operations." : "Cannot connect. Reconnect to open a task.");
  }
  await renderQueue().catch(()=>stopOfflineCapture());
}
el("activate").addEventListener("click",async()=>{
  el("activate").disabled=true;
  try {const r=await api("session",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token})});if(!r.ok){say(r.error);return;}token="";el("activate").hidden=true;await refresh();}
  catch{say("Could not open the link. Reconnect and retry; if it was already used, ask operations for a replacement.");}
  finally{el("activate").disabled=false;}
});
el("kind").addEventListener("change",()=>{const kind=el("kind").value;el("stop-field").hidden=!['arrived','collected','completion'].includes(kind);el("stop").required=!el("stop-field").hidden;updateStopOptions();el("temperature-fields").hidden=kind!=="reefer_check";el("temperature").required=kind==="reefer_check";el("note").required=kind==="problem";el("proof").required=kind==="completion";renderStopFocus();});
el("stop").addEventListener("change",renderStopFocus);
el("report").addEventListener("submit",async(event)=>{
  event.preventDefault();if(!task)return;el("save").disabled=true;el("logout").disabled=true;
  try {
    const rows=await allReports();if(rows.filter(r=>r.state!=="synced").length>=50)throw new Error("Sync or export the existing pending reports before adding more.");
    const file=el("proof").files[0];let proof=null;
    if(file){if(file.size>2097152 || !["image/jpeg","image/png","application/pdf"].includes(file.type))throw new Error("Use a JPEG, PNG or PDF under 2 MB.");
      const base64=await encodeProof(file);proof={base64,mime:file.type};}
    if(rows.reduce((sum,r)=>sum+(r.proof?.base64.length||0),0)+(proof?.base64.length||0)>28000000)throw new Error("Pending files have reached this device's 20 MB limit. Sync or export first.");
    const report={id:crypto.randomUUID(),grantId:task.grantId,kind:el("kind").value,occurredAt:new Date().toISOString(),note:el("note").value,stopId:el("stop-field").hidden?null:el("stop").value,temperature:el("temperature").value===""?null:Number(el("temperature").value),unit:el("unit").value};
    await saveReport({report,proof,state:"pending",queuedAt:new Date().toISOString()});el("note").value="";el("proof").value="";say("Saved on this device. Waiting for receipt by operations.");await renderQueue();await sync();
  } catch(error){if(storageFailure(error))stopOfflineCapture();else say(error.message||"Could not save on this device. Keep your evidence and contact operations.");}
  finally{el("save").disabled=!storageReady;el("logout").disabled=false;}
});
el("sync").addEventListener("click",()=>refresh().catch(()=>say("Retry failed. Your saved reports remain on this device.")));
el("export").addEventListener("click",async()=>{const rows=(await allReports()).filter(r=>r.state!=="synced");const url=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),reports:rows},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="pending-driver-reports.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say("Export contains private reports. Share it only with operations using your agreed secure channel.");});
el("logout").addEventListener("click",async()=>{
  if(!confirm("Clear all saved tasks and reports on this device? Export unsent reports first."))return;
  try {localStorage.setItem("ds-driver-logout","1");} catch {stopOfflineCapture();}
  try {await clearDevice();} catch {task=null;token="";renderTask();say("Logout is pending: reports may remain in device storage. Keep this device secure, reconnect to retry, and call operations to revoke access if clearing still fails. Do not clear browser data.");return;}
  task=null;token="";renderTask();await renderQueue();
  try{const r=await api("session",{method:"DELETE"});if(!r.ok)throw new Error();try{localStorage.removeItem("ds-driver-logout");}catch{}say("Logged out. Local reports and tasks cleared. Ask operations for a new link when needed.");}
  catch{say("Local data cleared. Reconnect to finish revoking this session.");}
});
window.addEventListener("online",()=>{void refresh();});window.addEventListener("offline",()=>{renderTask();say("Offline. Reports will be saved on this device.");});
window.addEventListener("storage",(event)=>{if(event.key==="ds-driver-logout" && event.newValue==="1"){task=null;token="";renderTask();say("Logout started in another tab. Local data and server access may still need clearing. Keep this device secure.");}});
window.addEventListener("beforeinstallprompt",(event)=>{event.preventDefault();installPrompt=event;el("install").hidden=false;});
el("install").addEventListener("click",async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;el("install").hidden=true;}});
if("serviceWorker" in navigator) navigator.serviceWorker.register("/driver/sw.js",{scope:"/driver/"}).catch(()=>say("Offline shell could not be installed. Keep this page open while working offline."));
try {
  localStorage.setItem("ds-driver-storage-check","1");localStorage.removeItem("ds-driver-storage-check");
  await allReports();
  if(token && /^[a-f0-9]{64}$/.test(token) && !localStorage.getItem("ds-driver-logout")) {el("access").hidden=false;el("activate").hidden=false;say("Open the assignment only if this link was sent to you.");await renderQueue();}
  else await refresh();
} catch {
  try {const response=await api("task");if(response.ok){task=response;renderTask();}} catch {}
  stopOfflineCapture();
}

if(openSubmissions)document.getElementById("submission-queue")?.scrollIntoView();

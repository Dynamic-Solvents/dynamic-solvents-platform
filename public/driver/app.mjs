import {allReports,saveReport,getTask,saveTask,clearDevice} from "./store.mjs";
import {flushReports} from "./outbox.mjs";
const el=(id)=>document.getElementById(id);
let task=null, syncing=false, installPrompt=null, storageReady=true;
let token=location.hash.slice(1);
history.replaceState(null,"",location.pathname);
const say=(message)=>{el("status").textContent=message;};
const storageFailure=(error)=>["QuotaExceededError","SecurityError","InvalidStateError","NotReadableError"].includes(error?.name);
function stopOfflineCapture() {
  storageReady=false;
  el("save").disabled=true;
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
  el("connection").textContent=navigator.onLine ? "Online" : "Offline copy";
  el("stops").replaceChildren(); el("stop").replaceChildren();
  for(const stop of task.stops) {const li=document.createElement("li");li.textContent=`${stop.name} — ${stop.address}`;el("stops").append(li);const opt=document.createElement("option");opt.value=stop.id;opt.textContent=stop.name;el("stop").append(opt);}
  let reviews=el("reviews");if(!reviews){reviews=document.createElement("section");reviews.id="reviews";el("task").append(reviews);}reviews.replaceChildren();
  const heading=document.createElement("h2");heading.textContent="Received by operations";reviews.append(heading);
  for(const report of task.reports||[]) {const p=document.createElement("p");p.textContent=`${report.kind.replaceAll("_"," ")} · ${report.review}`;if(report.hasProof && report.scan==="clean"){const a=document.createElement("a");a.href=`/api/driver/evidence/${report.id}`;a.textContent=" · Download scanned proof";p.append(a);}reviews.append(p);}
}
async function renderQueue() {
  const rows=await allReports(); el("queue").replaceChildren();
  el("queue-summary").textContent=`${rows.filter((r)=>r.state!=="synced").length} pending or failed; ${rows.filter((r)=>r.state==="synced").length} received by operations.`;
  for(const row of rows) {const li=document.createElement("li");li.textContent=`${row.report.kind.replaceAll("_"," ")} · ${row.state}${row.report.grantId!==task?.grantId ? " · previous assignment" : ""}${row.error ? ` — ${row.error}` : ""}`;el("queue").append(li);}
}
async function sync() {
  if(syncing || !task || localStorage.getItem("ds-driver-logout")) return;
  syncing=true;el("sync").disabled=true;el("logout").disabled=true;el("activate").disabled=true;
  try {await flushReports(await allReports(),task.grantId,(body)=>api("reports",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}),saveReport);await renderQueue();}
  catch{say("Device session changed or storage is unavailable. Reload before retrying.");}
  finally{syncing=false;el("sync").disabled=false;el("logout").disabled=false;el("activate").disabled=false;}
}
async function refresh() {
  try {
    if(localStorage.getItem("ds-driver-logout")) {const r=await api("session",{method:"DELETE"});if(!r.ok) throw new Error();localStorage.removeItem("ds-driver-logout");}
    const response=await api("task");
    if(response.ok) {task=response;await saveTask(task);el("access").hidden=true;renderTask();say("Assignment loaded. Reports are reviewed by operations.");await sync();}
    else if(response.status===403) {task=null;await saveTask(null);renderTask();el("access").hidden=false;say(response.error);}
    else throw new Error();
  } catch {
    task=localStorage.getItem("ds-driver-logout") ? null : await getTask();
    if(task && Date.parse(task.expiresAt)<=Date.now()) task=null;
    renderTask();say(task ? "Offline copy. Reports will stay on this device until received by operations." : "Cannot connect. Reconnect to open a task or finish logging out.");
  }
  await renderQueue();
}
el("activate").addEventListener("click",async()=>{
  el("activate").disabled=true;
  try {const r=await api("session",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token})});if(!r.ok){say(r.error);return;}token="";el("activate").hidden=true;await refresh();}
  catch{say("Could not open the link. Reconnect and retry; if it was already used, ask operations for a replacement.");}
  finally{el("activate").disabled=false;}
});
el("kind").addEventListener("change",()=>{const kind=el("kind").value;el("stop-field").hidden=!['arrived','collected'].includes(kind);el("temperature-fields").hidden=kind!=="reefer_check";el("temperature").required=kind==="reefer_check";el("note").required=kind==="problem";el("proof").required=kind==="completion";});
el("report").addEventListener("submit",async(event)=>{
  event.preventDefault();if(!task)return;el("save").disabled=true;el("logout").disabled=true;
  try {
    const rows=await allReports();if(rows.filter(r=>r.state!=="synced").length>=50)throw new Error("Sync or export the existing pending reports before adding more.");
    const file=el("proof").files[0];let proof=null;
    if(file){if(file.size>2097152 || !["image/jpeg","image/png","application/pdf"].includes(file.type))throw new Error("Use a JPEG, PNG or PDF under 2 MB.");
      const base64=await encodeProof(file);proof={base64,mime:file.type};}
    if(rows.reduce((sum,r)=>sum+(r.proof?.base64.length||0),0)+(proof?.base64.length||0)>28000000)throw new Error("Pending files have reached this device's 20 MB limit. Sync or export first.");
    const report={id:crypto.randomUUID(),grantId:task.grantId,kind:el("kind").value,occurredAt:new Date().toISOString(),note:el("note").value,stopId:el("stop").value,temperature:el("temperature").value===""?null:Number(el("temperature").value),unit:el("unit").value};
    await saveReport({report,proof,state:"pending",queuedAt:new Date().toISOString()});el("note").value="";el("proof").value="";say("Saved on this device. Waiting for receipt by operations.");await renderQueue();await sync();
  } catch(error){if(storageFailure(error))stopOfflineCapture();else say(error.message||"Could not save on this device. Keep your evidence and contact operations.");}
  finally{el("save").disabled=!storageReady;el("logout").disabled=false;}
});
el("sync").addEventListener("click",()=>refresh().catch(()=>say("Retry failed. Your saved reports remain on this device.")));
el("export").addEventListener("click",async()=>{const rows=(await allReports()).filter(r=>r.state!=="synced");const url=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),reports:rows},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="pending-driver-reports.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say("Export contains private reports. Share it only with operations using your agreed secure channel.");});
el("logout").addEventListener("click",async()=>{
  if(!confirm("Clear all saved tasks and reports on this device? Export unsent reports first."))return;
  localStorage.setItem("ds-driver-logout","1");await clearDevice();task=null;token="";renderTask();await renderQueue();
  try{const r=await api("session",{method:"DELETE"});if(!r.ok)throw new Error();localStorage.removeItem("ds-driver-logout");say("Logged out. Local reports and tasks cleared. Ask operations for a new link when needed.");}
  catch{say("Local data cleared. Reconnect to finish revoking this session.");}
});
window.addEventListener("online",()=>{void refresh();});window.addEventListener("offline",()=>{renderTask();say("Offline. Reports will be saved on this device.");});
window.addEventListener("storage",(event)=>{if(event.key==="ds-driver-logout" && event.newValue==="1"){task=null;token="";renderTask();say("Logged out from another tab. Local data has been cleared.");}});
window.addEventListener("beforeinstallprompt",(event)=>{event.preventDefault();installPrompt=event;el("install").hidden=false;});
el("install").addEventListener("click",async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;el("install").hidden=true;}});
if("serviceWorker" in navigator) navigator.serviceWorker.register("/driver/sw.js",{scope:"/driver/"}).catch(()=>say("Offline shell could not be installed. Keep this page open while working offline."));
try {
  localStorage.setItem("ds-driver-storage-check","1");localStorage.removeItem("ds-driver-storage-check");
  await allReports();
  if(token && /^[a-f0-9]{64}$/.test(token)) {el("access").hidden=false;el("activate").hidden=false;say("Open the assignment only if this link was sent to you.");await renderQueue();}
  else await refresh();
} catch {stopOfflineCapture();}

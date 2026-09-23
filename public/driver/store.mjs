const DB = "ds-driver-v1";
let pageEpoch;
export async function openStore() {
  return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore("reports",{keyPath:"report.id"});r.result.createObjectStore("settings");};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
}
async function transaction(store,mode,operation,clear=false) {
  const db=await openStore();
  return new Promise((resolve,reject)=>{
    // Serialize logout and writes across tabs. A stale tab cannot recreate
    // pending reports after another tab clears this device.
    const tx=db.transaction(["reports","settings"],mode);let value;
    const settings=tx.objectStore("settings");const epochRequest=settings.get("epoch");
    epochRequest.onsuccess=()=>{
      const current=epochRequest.result ?? "initial";
      if(pageEpoch===undefined)pageEpoch=current;
      if(clear){pageEpoch=crypto.randomUUID();settings.put(pageEpoch,"epoch");settings.delete("task");tx.objectStore("reports").clear();return;}
      if(mode==="readwrite" && current!==pageEpoch){tx.abort();return;}
      const request=operation(tx.objectStore(store));request.onsuccess=()=>{value=request.result;};
    };
    tx.oncomplete=()=>{db.close();resolve(value);};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(new Error("Device session changed. Reload before saving reports."));};
  });
}
export const allReports=()=>transaction("reports","readonly",(s)=>s.getAll());
export const saveReport=(r)=>transaction("reports","readwrite",(s)=>s.put(r));
export const getTask=()=>transaction("settings","readonly",(s)=>s.get("task"));
export const saveTask=(task)=>transaction("settings","readwrite",(s)=>s.put(task,"task"));
export async function clearDevice(){await transaction("reports","readwrite",()=>{},true);}

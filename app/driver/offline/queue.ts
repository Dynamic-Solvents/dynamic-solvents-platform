import { MAX_PROOF_BYTES,parseProof,type DriverKind } from "../../../lib/operations/driver-input";

export type Stop={id:string;name:string;address:string;type:string};
export type DriverTask={grantId:string;expiresAt:string;reference:string;movementStatus:string;
  assignee:string;vehicle:string;instructions:string;operationsContact:string;stops:Stop[];
  reports:{id:string;kind:DriverKind;review:string;scan:string;observedAt:string}[]};
export type SavedReport={
  id:string;grantId:string;kind:DriverKind;occurredAt:string;note:string;stopId?:string;temperature?:number;unit?:"C"|"F";
  proof?:{mime:string;bytes:ArrayBuffer};
};

const key="dynamic-solvents-driver-v1";
const getDB=(factory:IDBFactory)=>new Promise<IDBDatabase>((resolve,reject)=>{
  const req=factory.open(key,1);
  req.onupgradeneeded=()=>{const db=req.result;
    db.createObjectStore("tasks");
    db.createObjectStore("reports",{keyPath:"id"}).createIndex("grant","grantId");
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(new Error("Close other driver tabs and retry."));
});
function accessStore<T>(db:IDBDatabase,store:"reports"|"tasks",mode:IDBTransactionMode,cb:(s:IDBObjectStore)=>IDBRequest<T>){
  return new Promise<T>((resolve,reject)=>{
    const tx=db.transaction(store,mode);
    const req=cb(tx.objectStore(store));
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error??req.error??new Error("Device storage unavailable."));
  });
}
export async function openDriverQueue(factory:IDBFactory=indexedDB){
  const db=await getDB(factory);
  return {
    close:()=>db.close(),
    cacheTask:(task:DriverTask)=>accessStore(db,"tasks","readwrite",s=>s.put(task,"current")),
    readTask:()=>accessStore<DriverTask|undefined>(db,"tasks","readonly",s=>s.get("current")),
    removeTask:()=>accessStore(db,"tasks","readwrite",s=>s.delete("current")),
    add:(r:SavedReport)=>accessStore(db,"reports","readwrite",s=>s.add(r)),
    get:(grant:string)=>accessStore<SavedReport[]>(db,"reports","readonly",s=>s.index("grant").getAll(grant)),
    remove:(id:string)=>accessStore(db,"reports","readwrite",s=>s.delete(id)),
  };
}
export type DriverQueue=Awaited<ReturnType<typeof openDriverQueue>>;
export const usableTask=(t:DriverTask|undefined|null,now=Date.now()):t is DriverTask =>
  Boolean(t && Date.parse(t.expiresAt)>now);

export function encodeBytes(bytes:ArrayBuffer) {
  const source=new Uint8Array(bytes);let result="";
  for(let i=0;i<source.length;i+=8192) result+=String.fromCharCode(...source.subarray(i,i+8192));
  return btoa(result);
}
export async function validatedProof(file:File){
  if(file.size<=0||file.size>MAX_PROOF_BYTES) throw new Error("Choose one JPEG, PNG or PDF up to 2 MB.");
  const bytes=await file.arrayBuffer();
  parseProof({mime:file.type,base64:encodeBytes(bytes)});
  return {mime:file.type,bytes};
}

export type QueueAccess=Pick<DriverQueue,"get"|"remove">;
export async function syncDriverReports(queue:QueueAccess,task:DriverTask,send=fetch){
  if(!usableTask(task)) return {sent:0,blocked:true as const};
  let sent=0;
  const pending=(await queue.get(task.grantId)).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt)||a.id.localeCompare(b.id));
  for(const entry of pending){
    if(entry.grantId!==task.grantId) continue;
    const {proof,...report}=entry;
    try{
      const response=await send("/api/driver/reports",{
        method:"POST",credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(25_000),
        headers:{"content-type":"application/json"},
        body:JSON.stringify({report,proof:proof?{mime:proof.mime,base64:encodeBytes(proof.bytes)}:undefined}),
      });
      if(!response.ok) return {sent,blocked:true as const,auth:response.status===403};
      const receipt=await response.json() as {id?:string;received?:boolean};
      if(receipt.received!==true||receipt.id!==entry.id) return {sent,blocked:true as const};
      await queue.remove(entry.id);
      sent++;
    }catch{return {sent,blocked:true as const};}
  }
  return {sent,blocked:false as const};
}

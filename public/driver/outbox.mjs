// Stable report IDs and assignment IDs are persisted before any network attempt.
// Stop on denial or a temporary failure; never reroute an old report to a new task.
export async function flushReports(rows, grantId, send, save) {
  for(const row of [...rows].sort((a,b)=>a.queuedAt.localeCompare(b.queuedAt))) {
    if(row.state === "synced" || row.report.grantId !== grantId) continue;
    try {
      const result=await send({report:row.report,proof:row.proof});
      if(result.ok) { await save({...row,state:"synced",proof:null,error:null}); continue; }
      await save({...row,state:"failed",error:result.error || "Retry or contact operations."});
      if(result.status === 403 || result.status >= 500) break;
    } catch { await save({...row,state:"pending",error:"Connection unavailable. Saved on this device."}); break; }
  }
}

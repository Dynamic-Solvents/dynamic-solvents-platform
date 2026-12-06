// Trusted worker only. Browser uploads stay quarantined until this scanner runs.
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, isAbsolute } from "node:path";
import { spawnSync } from "node:child_process";

if (process.argv.includes("--help")) {
  console.log("Scan up to 3 quarantined operations documents. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and an absolute CLAMSCAN_PATH.");
} else {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,scanner=process.env.CLAMSCAN_PATH;
  if (!url || !key || !scanner || !isAbsolute(scanner)) throw new Error("Scanner configuration missing.");
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const limit=Math.min(3,Math.max(1,Number(process.env.DOCUMENT_BATCH_LIMIT)||3));
  const { data, error }=await client.from("source_documents").select("id,storage_bucket,storage_path,sha256_hex")
    .eq("source","upload").eq("scan_status","quarantined").like("idempotency_key","operations:%")
    .order("created_at").limit(limit);
  if (error) throw new Error("Could not read scan queue.");
  let scanned=0,failed=0;
  for (const document of data) {
    const directory=await mkdtemp(join(tmpdir(),"ds-operations-scan-")),file=join(directory,"document.bin"); let written=false;
    try {
      const { data: blob, error: downloadError }=await client.storage.from(document.storage_bucket).download(document.storage_path);
      if (downloadError || !blob || blob.size>5*1024*1024) throw new Error("Document unavailable.");
      const bytes=Buffer.from(await blob.arrayBuffer());
      if (createHash("sha256").update(bytes).digest("hex")!==document.sha256_hex) throw new Error("Document hash mismatch.");
      await writeFile(file,bytes,{flag:"wx",mode:0o600}); written=true;
      const scan=spawnSync(scanner,["--no-summary",file],{shell:false,timeout:60000,maxBuffer:16384,windowsHide:true,stdio:["ignore","pipe","pipe"]});
      if (scan.error || ![0,1].includes(scan.status)) throw new Error("Scanner unavailable.");
      const result=await client.rpc("record_operations_document_scan",{p_document:document.id,p_sha:document.sha256_hex,
        p_clean:scan.status===0,p_reference:`clamav:${new Date().toISOString()}`});
      if (result.error) throw new Error("Could not record scan result."); scanned++;
    } catch { failed++; }
    finally { if (written) await unlink(file); await rmdir(directory); }
  }
  console.log(JSON.stringify({scanned,failed})); if (failed) process.exitCode=1;
}

// Run on a trusted machine with ClamAV and current signatures. Never invoke from
// a public endpoint. Errors leave evidence quarantined. No shell interpolation.
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {mkdtemp,writeFile,unlink,rmdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,isAbsolute} from "node:path";
import {spawnSync} from "node:child_process";

if(process.argv.includes("--help")) {
  console.log("Scan up to 3 quarantined driver proofs with local ClamAV. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and an absolute CLAMSCAN_PATH. Run only against an approved database. A scan result is separate from staff proof verification.");
} else {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,scanner=process.env.CLAMSCAN_PATH;
  if(!url || !key || !scanner || !isAbsolute(scanner)) throw new Error("Scanner configuration missing. Use --help.");
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const limit=Math.min(3,Math.max(1,Number(process.env.DOCUMENT_BATCH_LIMIT)||3));
  const {data,error}=await client.from("driver_reports").select("id,proof_path,proof_sha256").eq("scan_status","quarantined").not("proof_path","is",null).order("received_at").limit(limit);
  if(error) throw new Error("Could not read scan queue.");
  let scanned=0,failed=0;
  for(const report of data) {
    const dir=await mkdtemp(join(tmpdir(),"ds-driver-scan-"));const file=join(dir,"proof.bin");let written=false;
    try {
      const result=await client.storage.from("driver-evidence").download(report.proof_path);
      if(result.error || !result.data || result.data.size>2097152) throw new Error("Proof unavailable.");
      const bytes=Buffer.from(await result.data.arrayBuffer());
      if(createHash("sha256").update(bytes).digest("hex")!==report.proof_sha256)throw new Error("Proof hash mismatch.");
      await writeFile(file,bytes,{flag:"wx",mode:0o600});written=true;
      const scan=spawnSync(scanner,["--no-summary",file],{shell:false,timeout:60000,maxBuffer:16384,windowsHide:true,stdio:["ignore","pipe","pipe"]});
      if(scan.error || ![0,1].includes(scan.status))throw new Error("Scanner unavailable.");
      const saved=await client.rpc("record_driver_scan",{p_report:report.id,p_sha:report.proof_sha256,p_clean:scan.status===0,p_reference:`clamav:${new Date().toISOString()}`});
      if(saved.error)throw new Error("Could not record scan.");scanned++;
    } catch {failed++;}
    finally {if(written)await unlink(file);await rmdir(dir);}
  }
  console.log(JSON.stringify({scanned,failed}));if(failed)process.exitCode=1;
}

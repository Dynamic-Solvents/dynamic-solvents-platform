// Trusted worker: consumes existing security-scanned sources; PDF text never enters logs.
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdtemp,writeFile,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname,isAbsolute,join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { INSTRUCTION_PARSER_VERSION,parseInstructionPages } from "../lib/operations/intake-parser.ts";
if(process.argv.includes("--help")){
 console.log("Stage up to 2 already clean PDF/image work orders for staff review. Requires Supabase service credentials and absolute PDF_PYTHON_PATH with pdfplumber. Run with node --import tsx. Scanning is a prerequisite; image/OCR and unrecognised layouts require manual entry.");
}else{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,python=process.env.PDF_PYTHON_PATH;
 if(!url||!key||!python||!isAbsolute(python))throw new Error("Instruction worker configuration missing.");
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const batch=await db.from("operations_instruction_drafts").select("id,source_document_id,source_documents!inner(storage_bucket,storage_path,sha256_hex,mime_type,scan_status)").eq("status","awaiting_scan").eq("source_documents.scan_status","clean").order("created_at").limit(2);
 if(batch.error)throw new Error("Instruction queue unavailable.");let staged=0,failed=0;
 for(const draft of batch.data??[]){const directory=await mkdtemp(join(tmpdir(),"ds-instruction-"));try{
  const source=draft.source_documents,download=await db.storage.from(source.storage_bucket).download(source.storage_path);
  if(download.error||!download.data||download.data.size>5*1024*1024)throw new Error("Instruction unavailable");
  const bytes=Buffer.from(await download.data.arrayBuffer());if(createHash("sha256").update(bytes).digest("hex")!==source.sha256_hex)throw new Error("Instruction fingerprint changed");
  let extraction={parserVersion:INSTRUCTION_PARSER_VERSION,supported:false,sourceReference:null,fields:{},issues:["Scanned image instructions require manual reviewed entry. OCR has not been enabled."]};
  if(source.mime_type==="application/pdf"){
   const file=join(directory,"instruction.pdf");await writeFile(file,bytes,{flag:"wx",mode:0o600});
   try{const pages=JSON.parse(execFileSync(python,[join(dirname(fileURLToPath(import.meta.url)),"extract-report-pages.py"),file],{encoding:"utf8",timeout:60000,maxBuffer:1500000,windowsHide:true}));extraction=parseInstructionPages(pages);}catch{extraction={parserVersion:INSTRUCTION_PARSER_VERSION,supported:false,sourceReference:null,fields:{},issues:["PDF text extraction failed or is outside supported bounds. Review the clean source and enter the draft manually."]};}
  }
  const result=await db.rpc("stage_instruction_draft",{p_draft:draft.id,p_sha:source.sha256_hex,p_extraction:extraction});if(result.error)throw new Error("Instruction staging failed");staged++;
 }catch{failed++;}finally{await rm(directory,{recursive:true,force:true});}}
 console.log(JSON.stringify({staged,failed}));if(failed)process.exitCode=1;
}

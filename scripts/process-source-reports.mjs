// Trusted scheduled ingestion. Requires ClamAV and Python/pdfplumber; never runs in an end-user request.
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { parseAssignedUnitsPages } from "../lib/phase4/report.ts";

if (process.argv.includes("--help")) {
  console.log("Process up to 2 quarantined source reports. Requires Supabase service credentials, absolute CLAMSCAN_PATH and PDF_PYTHON_PATH with pdfplumber. Reports remain staged for staff review.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const scanner = process.env.CLAMSCAN_PATH, python = process.env.PDF_PYTHON_PATH;
  if (!url || !key || !scanner || !python || !isAbsolute(scanner) || !isAbsolute(python)) throw new Error("Source worker configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const limit = Math.min(2, Math.max(1, Number(process.env.SOURCE_REPORT_BATCH_LIMIT) || 2));
  const { data, error } = await client.from("source_report_imports").select("id,sha256,storage_path").eq("status", "quarantined").order("created_at").limit(limit);
  if (error) throw new Error("Could not read source report queue.");
  let processed = 0, failed = 0;
  const extractor = join(dirname(fileURLToPath(import.meta.url)), "extract-report-pages.py");
  for (const report of data) {
    const dir = await mkdtemp(join(tmpdir(), "ds-source-"));
    try {
      const download = await client.storage.from("source-reports").download(report.storage_path);
      if (download.error || !download.data || download.data.size > 10 * 1024 * 1024) throw new Error("Report unavailable.");
      const bytes = Buffer.from(await download.data.arrayBuffer());
      if (createHash("sha256").update(bytes).digest("hex") !== report.sha256) throw new Error("Report hash mismatch.");
      const file = join(dir, "report.pdf"); await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
      const scan = spawnSync(scanner, ["--no-summary", file], { shell: false, timeout: 90_000, maxBuffer: 16_384, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      if (scan.error || ![0, 1].includes(scan.status)) throw new Error("Scanner unavailable.");
      let parsed = {};
      if (scan.status === 0) {
        try {
          const pages = JSON.parse(execFileSync(python, [extractor, file], { encoding: "utf8", timeout: 90_000, maxBuffer: 3_000_000, windowsHide: true }));
          parsed = parseAssignedUnitsPages(pages);
        } catch { parsed = { parserVersion: "navis-assigned-v1", complete: false, rows: [], pages: [], issues: ["Text extraction failed or report layout is unsupported."] }; }
      }
      const saved = await client.rpc("stage_source_report", { p_id: report.id, p_sha: report.sha256, p_clean: scan.status === 0,
        p_scan_reference: `clamav:${new Date().toISOString()}`, p_report: parsed });
      if (saved.error) throw new Error("Could not stage report.");
      processed++;
    } catch { failed++; }
    finally { if (!resolve(dir).startsWith(resolve(tmpdir()) + sep)) throw new Error("Invalid report workspace."); await rm(dir, { recursive: true, force: true }); }
  }
  console.log(JSON.stringify({ processed, failed }));
  if (failed) process.exitCode = 1;
}

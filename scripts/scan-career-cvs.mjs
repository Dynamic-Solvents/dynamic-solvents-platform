// Trusted local ClamAV scanner. Quarantined CVs are never served to staff.
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, isAbsolute, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";

if (process.argv.includes("--help")) {
  console.log("Scan up to 3 quarantined career CVs. Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and absolute CLAMSCAN_PATH. Run only on an approved trusted machine.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, scanner = process.env.CLAMSCAN_PATH;
  if (!url || !key || !scanner || !isAbsolute(scanner)) throw new Error("Career scanner configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const limit = Math.min(3, Math.max(1, Number(process.env.DOCUMENT_BATCH_LIMIT) || 3));
  const { data, error } = await client.from("career_applications").select("id,cv_path,cv_sha256").eq("scan_status", "quarantined").order("submitted_at").limit(limit);
  if (error) throw new Error("Could not read career scan queue.");
  let scanned = 0, failed = 0;
  for (const application of data) {
    const dir = await mkdtemp(join(tmpdir(), "ds-career-scan-"));
    try {
      const result = await client.storage.from("career-cvs").download(application.cv_path);
      if (result.error || !result.data || result.data.size > 5 * 1024 * 1024) throw new Error("CV unavailable.");
      const bytes = Buffer.from(await result.data.arrayBuffer());
      if (createHash("sha256").update(bytes).digest("hex") !== application.cv_sha256) throw new Error("CV hash mismatch.");
      const file = join(dir, "cv.pdf"); await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
      const scan = spawnSync(scanner, ["--no-summary", file], { shell: false, timeout: 60_000, maxBuffer: 16_384, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      if (scan.error || ![0, 1].includes(scan.status)) throw new Error("Scanner unavailable.");
      const saved = await client.rpc("record_career_cv_scan", { p_id: application.id, p_sha: application.cv_sha256, p_clean: scan.status === 0, p_reference: `clamav:${new Date().toISOString()}` });
      if (saved.error) throw new Error("Could not record CV scan.");
      scanned++;
    } catch { failed++; }
    finally {
      if (!resolve(dir).startsWith(resolve(tmpdir()) + sep)) throw new Error("Invalid scan workspace.");
      await rm(dir, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify({ scanned, failed }));
  if (failed) process.exitCode = 1;
}

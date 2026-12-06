// One bounded document pass per queue. Other queues continue if one fails.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const jobs = [
  { name: "driver_scans", script: "scan-driver-evidence.mjs", timeout: 240_000 },
  { name: "career_scans", script: "scan-career-cvs.mjs", timeout: 240_000 },
  { name: "operations_scans", script: "scan-operations-documents.mjs", timeout: 240_000 },
  { name: "instruction_drafts", script: "process-instructions.mjs", timeout: 240_000, tsx: true },
  { name: "source_reports", script: "process-source-reports.mjs", timeout: 420_000, tsx: true },
];

export function runWorkerCycle(spawn = spawnSync) {
  let failed = 0;
  for (const job of jobs) {
    const args = [...(job.tsx ? ["--import", "tsx"] : []), fileURLToPath(new URL(job.script, import.meta.url))];
    const result = spawn(process.execPath, args, { shell: false, stdio: "inherit", timeout: job.timeout, windowsHide: true });
    if (result.status !== 0 || result.error) {
      failed++;
      console.error(`Document worker failed: ${job.name}`);
    }
  }
  console.log(JSON.stringify({ jobs: jobs.length, failed }));
  return failed;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (runWorkerCycle()) process.exitCode = 1;
}

// One bounded pass per queue. Continue after a failed queue so healthy work is not blocked.
import { spawnSync } from "node:child_process";

const jobs = [
  "send:enquiry-notifications",
  "send:career-acknowledgements",
  "send:operations-notifications",
  "escalate:operations-alerts",
  "scan:driver",
  "scan:careers",
  "scan:operations",
  "process:source-reports",
  "monitor:worker-queues",
];

let failed = 0;
for (const job of jobs) {
  const result = spawnSync("npm", ["run", job], { shell: process.platform === "win32", stdio: "inherit", timeout: 180_000 });
  if (result.status !== 0 || result.error) {
    failed++;
    console.error(`Worker job failed: ${job}`);
  }
}
console.log(JSON.stringify({ jobs: jobs.length, failed }));
if (failed) process.exitCode = 1;

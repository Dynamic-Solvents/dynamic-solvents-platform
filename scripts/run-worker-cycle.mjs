// One bounded pass per queue. Continue after a failed queue so healthy work is not blocked.
import { spawnSync } from "node:child_process";
import { isAbsolute } from "node:path";

const jobs = [
  "send:career-acknowledgements",
  "send:operations-notifications",
  "escalate:operations-alerts",
  "scan:driver",
  "scan:careers",
  "scan:operations",
  "process:source-reports",
  "monitor:worker-queues",
];

// Use Node to invoke the npm CLI on Windows without a command shell.
const npmCli = process.env.npm_execpath;
if (process.platform === "win32" && (!npmCli || !isAbsolute(npmCli) || !/[\\/]npm-cli\.js$/i.test(npmCli))) {
  throw new Error("Run the worker cycle with npm run worker:cycle.");
}
const executable = process.platform === "win32" ? process.execPath : "npm";
const npmArgs = process.platform === "win32" ? [npmCli, "run"] : ["run"];

let failed = 0;
for (const job of jobs) {
  const result = spawnSync(executable, [...npmArgs, job], { shell: false, stdio: "inherit", timeout: 180_000 });
  if (result.status !== 0 || result.error) {
    failed++;
    console.error(`Worker job failed: ${job}`);
  }
}
console.log(JSON.stringify({ jobs: jobs.length, failed }));
if (failed) process.exitCode = 1;

import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";

const image = "postgres:17-alpine";
const container = `dynamic-submission-${randomBytes(6).toString("hex")}`;
const controller = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => controller.abort());

function run(command, args, options = {}) {
  const { quiet = false } = options;
  const signal = Object.hasOwn(options, "signal") ? options.signal : controller.signal;
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: quiet ? "ignore" : "inherit", signal });
    child.on("error", reject);
    child.on("close", code => resolve(code ?? 1));
  });
}

try {
  if (await run("docker", ["image", "inspect", image], { quiet: true }) !== 0 &&
      await run("docker", ["pull", image]) !== 0) throw new Error("Could not prepare the isolated PostgreSQL image");
  if (await run("docker", ["run", "--detach", "--rm", "--name", container, "--network", "none",
    "--tmpfs", "/var/lib/postgresql/data:rw", "--env", "POSTGRES_HOST_AUTH_METHOD=trust", image]) !== 0)
    throw new Error("Could not start isolated PostgreSQL");
  const deadline = Date.now() + 30_000;
  while (await run("docker", ["exec", container, "pg_isready", "-U", "postgres"], { quiet: true }) !== 0) {
    if (controller.signal.aborted || Date.now() >= deadline) throw new Error("Isolated PostgreSQL did not become ready");
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  process.env.SUBMISSION_POSTGRES_CONTAINER = container;
  process.exitCode = await run(process.execPath, ["--import", "tsx", "--test", "tests/submission-postgres.test.ts"]);
} catch (error) {
  console.error(error instanceof Error ? error.message : "PostgreSQL validation failed");
  process.exitCode = 1;
} finally {
  await run("docker", ["rm", "--force", container], { quiet: true, signal: undefined });
}

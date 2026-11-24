#!/usr/bin/env node
// Generate app/ds/tokens.css and app/ds/status-map.ts, and regenerate the site token block of
// app/public-site.css from planning/design/brand/tokens.json (D-011).
// Usage: node scripts/build-tokens.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_CSS_PATH, STATUS_MAP_PATH, TOKENS_PATH, WORKSPACE_CSS_PATH, applySiteBlock, buildStatusMapTs, buildWorkspaceCss } from "./design-tokens-lib.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = (path) => resolve(root, path);

export async function buildOutputs() {
  const tokens = JSON.parse(await readFile(at(TOKENS_PATH), "utf8"));
  const siteCss = await readFile(at(SITE_CSS_PATH), "utf8");
  return { tokens, workspaceCss: buildWorkspaceCss(tokens), statusMapTs: buildStatusMapTs(tokens), siteCss: applySiteBlock(siteCss, tokens), siteCssBefore: siteCss };
}

async function main() {
  const { workspaceCss, statusMapTs, siteCss, siteCssBefore } = await buildOutputs();
  await mkdir(dirname(at(WORKSPACE_CSS_PATH)), { recursive: true });
  await writeFile(at(WORKSPACE_CSS_PATH), workspaceCss);
  await writeFile(at(STATUS_MAP_PATH), statusMapTs);
  await writeFile(at(SITE_CSS_PATH), siteCss);
  console.log(`wrote ${WORKSPACE_CSS_PATH} and ${STATUS_MAP_PATH}`);
  console.log(`${SITE_CSS_PATH}: ${siteCss === siteCssBefore ? "site block unchanged" : "site block REGENERATED (values changed)"}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

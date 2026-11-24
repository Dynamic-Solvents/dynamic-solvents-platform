#!/usr/bin/env node
// Design-token checks (D-011, PLAN.md section 8).
// Usage: node scripts/check-design-tokens.mjs [fresh|site|contrast|nohex|all]
//   fresh    generated CSS matches tokens.json (app/ds/tokens.css and the site block)
//   site     every --ps-* value equals the frozen 29f7931 baseline
//   contrast every declared colour pair meets its minimum (and the PLAN figures)
//   nohex    no raw colour literals in app/ds outside the generated tokens.css
import { readFile, readdir } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildOutputs } from "./build-tokens.mjs";
import {
  SITE_BASELINE_PATH, SITE_CSS_PATH, STATUS_MAP_PATH, TOKEN_ONLY_DIRS, WORKSPACE_CSS_PATH,
  allSiteDeclarations, collectContrastPairs, findRawColours, readSiteBlock, siteDeclarations, stateCoverageProblems,
} from "./design-tokens-lib.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const at = (path) => resolve(root, path);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function diffPairs(label, actual, expected) {
  const out = [];
  const length = Math.max(actual.length, expected.length);
  for (let i = 0; i < length; i += 1) {
    if (!same(actual[i], expected[i])) out.push(`${label}[${i}]: got ${JSON.stringify(actual[i])}, baseline ${JSON.stringify(expected[i])}`);
  }
  return out;
}

export async function checkFresh() {
  const { workspaceCss, statusMapTs, siteCss, siteCssBefore } = await buildOutputs();
  const problems = [];
  for (const [path, expected] of [[WORKSPACE_CSS_PATH, workspaceCss], [STATUS_MAP_PATH, statusMapTs]]) {
    let current = null;
    try { current = await readFile(at(path), "utf8"); } catch { /* missing */ }
    if (current !== expected) problems.push(`${path} is ${current === null ? "missing" : "stale"}; run npm run tokens:build`);
  }
  if (siteCss !== siteCssBefore) problems.push(`${SITE_CSS_PATH} site block differs from tokens.json; run npm run tokens:build`);
  return { name: "fresh", problems, info: [`compared ${WORKSPACE_CSS_PATH}, ${STATUS_MAP_PATH} and the ${SITE_CSS_PATH} site block with a fresh build from tokens.json`] };
}

export async function checkSite() {
  const baseline = JSON.parse(await readFile(at(SITE_BASELINE_PATH), "utf8"));
  const { tokens, siteCssBefore: css } = await buildOutputs();
  const problems = [
    ...diffPairs("tokens.json site", siteDeclarations(tokens), baseline.root),
    ...diffPairs(`${SITE_CSS_PATH} site block`, readSiteBlock(css), baseline.root),
    ...diffPairs(`${SITE_CSS_PATH} all --ps-*`, allSiteDeclarations(css), baseline.all),
  ];
  return { name: "site", problems, info: [`compared ${baseline.root.length} site tokens and ${baseline.all.length} --ps-* declarations with baseline ${baseline.commit.slice(0, 7)}`] };
}

export async function checkContrast() {
  const { tokens } = await buildOutputs();
  const results = collectContrastPairs(tokens);
  const problems = [
    ...stateCoverageProblems(tokens),
    ...results.filter((r) => !r.ok).map((r) => `${r.id}: ${r.fgHex} on ${r.bgHex} = ${r.ratio.toFixed(2)}:1 (${r.problems.join(", ")})`),
  ];
  const info = results.map((r) => `${r.ok ? "pass" : "FAIL"}  ${r.ratio.toFixed(2).padStart(5)}:1  min ${r.min}  ${r.fgHex} on ${r.bgHex}  ${r.id}`);
  return { name: "contrast", problems, info: [...info, `${results.length} pairs checked; eight-state coverage checked for every role`] };
}

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = await Promise.all(entries.map((e) => (e.isDirectory() ? listFiles(resolve(dir, e.name)) : [resolve(dir, e.name)])));
  return files.flat();
}

export async function checkNoHex() {
  const generated = at(WORKSPACE_CSS_PATH);
  const files = [];
  for (const dir of TOKEN_ONLY_DIRS) {
    try { files.push(...(await listFiles(at(dir))).filter((file) => file !== generated)); } catch { /* folder not created yet */ }
  }
  const problems = [];
  for (const file of files) {
    for (const hit of findRawColours(await readFile(file, "utf8"))) problems.push(`${relative(root, file)}:${hit.line} raw colour ${hit.match}`);
  }
  return { name: "nohex", problems, info: [`scanned ${files.length} file(s) in ${TOKEN_ONLY_DIRS.join(" and ")}; ${WORKSPACE_CSS_PATH} is generated and covered by the fresh check`] };
}

const CHECKS = { fresh: checkFresh, site: checkSite, contrast: checkContrast, nohex: checkNoHex };

async function main() {
  const which = process.argv[2] ?? "all";
  const names = which === "all" ? Object.keys(CHECKS) : [which];
  if (!names.every((n) => n in CHECKS)) {
    console.error(`Unknown check "${which}". Use one of: ${Object.keys(CHECKS).join(", ")}, all`);
    process.exit(2);
  }
  let failed = false;
  for (const name of names) {
    const result = await CHECKS[name]();
    const ok = result.problems.length === 0;
    failed ||= !ok;
    console.log(`\n[${ok ? "PASS" : "FAIL"}] tokens:${name}`);
    for (const line of result.info) console.log(`  ${line}`);
    for (const line of result.problems) console.log(`  ✗ ${line}`);
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

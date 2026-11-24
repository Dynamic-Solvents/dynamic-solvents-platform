import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { checkContrast, checkFresh, checkNoHex, checkSite } from "../scripts/check-design-tokens.mjs";
import {
  STATES, applySiteBlock, buildWorkspaceCss, collectContrastPairs, contrastRatio, findRawColours, readSiteBlock, stateCoverageProblems,
} from "../scripts/design-tokens-lib.mjs";

const repo = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, repo), "utf8");
const loadTokens = async () => JSON.parse(await read("planning/design/brand/tokens.json"));

test("all four token checks pass on the committed files", async () => {
  for (const check of [checkFresh, checkSite, checkContrast, checkNoHex]) {
    const result = await check();
    assert.deepEqual(result.problems, [], `tokens:${result.name}`);
  }
});

test("contrast ratios match WCAG reference values and the PLAN figures", () => {
  assert.equal(contrastRatio("#FFFFFF", "#000000"), 21);
  assert.equal(contrastRatio("#777777", "#777777"), 1);
  assert.equal(contrastRatio("#2870A3", "#FFFFFF").toFixed(2), "5.33");
  assert.equal(contrastRatio("#2870A3", "#F7F9FB").toFixed(2), "5.05");
  assert.equal(contrastRatio("#2870A3", "#F4F4F5").toFixed(2), "4.85");
  assert.equal(contrastRatio("#6B6B73", "#F4F4F5").toFixed(2), "4.81");
});

test("Studio tiles are emitted, contrast-checked and never reuse status names", async () => {
  const tokens = await loadTokens();
  const css = buildWorkspaceCss(tokens);
  assert.match(css, /--ds-tile-service-reefer-fg: #0F6E56;/);
  assert.match(css, /--ds-tile-stop-delivery-bg: #FAECE7;/);
  const tilePairs = collectContrastPairs(tokens).filter((pair) => pair.source === "tile");
  assert.equal(tilePairs.length, 11);
  assert.ok(tilePairs.every((pair) => pair.ok), "every tile pair reaches 4.5:1");
  tokens.workspace.tile.stop.pickup.fg = "#9FE1CB";
  assert.deepEqual(collectContrastPairs(tokens).filter((pair) => !pair.ok).map((pair) => pair.id), ["tile-stop-pickup"]);
});

test("every domain status maps to a defined status pair", async () => {
  const { workspace } = await loadTokens();
  for (const [domain, map] of Object.entries(workspace.statusMap)) {
    if (domain.startsWith("$")) continue;
    for (const [status, pair] of Object.entries(map)) assert.ok(workspace.status[pair], `${domain}.${status} -> ${pair}`);
  }
  for (const status of ["draft", "accepted", "planned", "ready", "dispatched", "partially_completed", "completed", "closed", "cancelled"]) {
    assert.ok(workspace.statusMap.job[status], `job status ${status} is mapped`);
  }
});

test("site block regeneration is byte-identical and the block is located", async () => {
  const css = await read("app/public-site.css");
  const tokens = await loadTokens();
  assert.equal(applySiteBlock(css, tokens), css);
  assert.equal(readSiteBlock(css).length, 9);
  assert.throws(() => applySiteBlock(`:root{--ps-navy:#143650;}${css}`, tokens), /cannot be located/);
});

test("a changed site token would change the stylesheet (equality is not vacuous)", async () => {
  const css = await read("app/public-site.css");
  const tokens = await loadTokens();
  tokens.site.tokens.rule = "#E3E8ED";
  const changed = applySiteBlock(css, tokens);
  assert.notEqual(changed, css);
  assert.match(changed, /^\.public-site\{[^}]*--ps-rule:#E3E8ED;/);
});

test("a low-contrast pair and a missing state are both reported", async () => {
  const tokens = await loadTokens();
  tokens.workspace.status.ok.bg = "#FFFFFF";
  tokens.workspace.status.ok.fg = "#9AA5AE";
  const failing = collectContrastPairs(tokens).filter((pair) => !pair.ok).map((pair) => pair.id);
  assert.deepEqual(failing, ["status-ok"]);
  delete tokens.workspace.state.field.pending;
  assert.deepEqual(stateCoverageProblems(tokens), ['field: missing pending (give values or {"na": reason})']);
});

test("every role documents all eight states", async () => {
  const tokens = await loadTokens();
  assert.equal(STATES.length, 8);
  for (const [role, states] of Object.entries(tokens.workspace.state)) {
    if (role.startsWith("$")) continue;
    assert.deepEqual(Object.keys(states), STATES, role);
  }
});

test("raw colour finder flags hex and colour functions but not ids or vars", () => {
  const hits = findRawColours([".a { color: #fff; }", ".b { color: rgb(0 0 0); }", 'href="#top"', ".c { color: var(--ds-color-ink); }", ".d { border: 1px solid #12345678; }"].join("\n"));
  assert.deepEqual(hits.map((hit) => [hit.line, hit.match]), [[1, "#fff"], [2, "rgb("], [5, "#12345678"]]);
});

test("workspace tokens are scoped to .ds-workspace and use Inter Tight", async () => {
  const css = buildWorkspaceCss(await loadTokens());
  assert.doesNotMatch(css, /:root/);
  assert.match(css, /\.ds-workspace \{\n {2}\/\* Colour roles \*\//);
  assert.match(css, /--ds-font-family: "Inter Tight", Arial/);
  assert.match(css, /font-variant-numeric: var\(--ds-font-numeric\)/);
  assert.match(await read("app/body-font.css"), /font-family: 'Inter Tight';[\s\S]*@fontsource-variable\/inter-tight/);
});

test("slice 1 is inert: no route applies .ds-workspace or imports the generated tokens", async () => {
  const offenders = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, repo), { withFileTypes: true })) {
      const path = `${dir}${entry.name}`;
      if (entry.isDirectory()) { if (path !== "app/ds") await walk(`${path}/`); continue; }
      if (!/\.(tsx?|jsx?|css|mjs)$/.test(entry.name)) continue;
      const text = await read(path);
      if (/ds-workspace|ds\/tokens\.css/.test(text)) offenders.push(path);
    }
  };
  await walk("app/");
  assert.deepEqual(offenders, []);
});

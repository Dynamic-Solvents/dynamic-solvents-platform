import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const home = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

test("homepage hero identifies the Southern Africa service region", () => {
  assert.match(home, /<p className="eyebrow">Southern Africa logistics<\/p>/);
  assert.doesNotMatch(home, /South &amp; Southern Africa logistics|South & Southern Africa logistics/);
});

test("footer quote and staff links are readable against the white footer", () => {
  const footerQuoteRule = styles.match(/\.footer-quote\{([^}]*)\}/)?.[1];
  assert.ok(footerQuoteRule, "footer quote styles should be defined");
  assert.match(footerQuoteRule, /color:#343a40!important/);
  assert.doesNotMatch(footerQuoteRule, /color:#fff/i);
});

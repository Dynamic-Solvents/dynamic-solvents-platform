import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const home = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
const copy = JSON.parse(await readFile(new URL("../app/public-site/copy.json", import.meta.url), "utf8"));
const footer = await readFile(new URL("../app/public-site/PublicFooter.tsx", import.meta.url), "utf8");
const loginLink = await readFile(new URL("../app/public-site/PublicLoginLink.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../app/public-site.css", import.meta.url), "utf8");

test("homepage uses the published service-region copy", () => {
  assert.match(home, /PublicPage page=\{pageData\("home"\)\}/);
  assert.equal(copy.pages.find(page => page.key === "home").hero.eyebrow, "South Africa + sub-Saharan Africa");
});

function luminance(hex) {
  const channels = hex.match(/[a-f\d]{2}/gi).map(value => parseInt(value, 16) / 255);
  return channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
}
function contrast(a, b) { const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (high + 0.05) / (low + 0.05); }

test("active public footer quote and login links retain readable contrast", () => {
  assert.match(footer, /className="ps-footer-quote">Request a quote/);
  assert.match(footer, /PublicLoginLink>Login<\/PublicLoginLink/);
  assert.match(loginLink, /window\.location\.pathname\}\$\{window\.location\.search/);
  assert.match(loginLink, /router\.push\(`\/login\?from=\$\{encodeURIComponent\(from\)\}`\)/);
  assert.match(styles, /\.ps-footer\[data-public-footer\]\{[^}]*background:var\(--ps-navy\);color:var\(--ps-ivory\)/);
  assert.match(styles, /\.ps-footer-contact-actions>\.ps-footer-quote\{background:var\(--ps-sky\);color:var\(--ps-navy\)/);
  const colors = Object.fromEntries(["navy", "sky", "ivory"].map(name => [name, styles.match(new RegExp(`--ps-${name}:(#[a-fA-F0-9]{6})`))?.[1]]));
  assert.ok(contrast(colors.navy, colors.sky) >= 4.5, "quote control text meets normal-text AA contrast");
  assert.ok(contrast(colors.navy, colors.ivory) >= 4.5, "footer text meets normal-text AA contrast");
});

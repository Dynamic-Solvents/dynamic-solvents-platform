import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { escapedHtml, trustedMailOrigin } from "../lib/security/html";

test("values entering HTML text or quoted attributes are encoded", () => {
  const example = 'A & B <example> "quoted" and single\'';
  assert.equal(escapedHtml`<p>${example}</p>`, "<p>A &amp; B &lt;example&gt; &quot;quoted&quot; and single&#39;</p>");
  assert.equal(escapedHtml`<input value="${example}">`, '<input value="A &amp; B &lt;example&gt; &quot;quoted&quot; and single&#39;">');
});

test("email links require the configured origin, with loopback allowed for development", () => {
  assert.equal(trustedMailOrigin("https://workspace.example.invalid/", "https://other.example.invalid").origin,
    "https://workspace.example.invalid");
  const local = "http://localhost:3000";
  assert.equal(trustedMailOrigin(undefined, local, true).origin, local);
  assert.throws(() => trustedMailOrigin(undefined, local), /canonical HTTPS/);
  assert.throws(() => trustedMailOrigin("https://localhost", "https://workspace.example.invalid", true), /canonical HTTPS/);
  for (const origin of [
    undefined, "http://workspace.example.invalid", "https://user@workspace.example.invalid",
    "https://workspace.example.invalid/path", "https://workspace.example.invalid/?arg=1",
    "https://workspace.example.invalid/#fragment",
  ]) assert.throws(() => trustedMailOrigin(origin, "https://unconfigured.example.invalid"), /canonical HTTPS/);
});

test("the staff email route and confirmation form use the encoding helper", async () => {
  const [invite, confirm, worker] = await Promise.all([
    readFile(new URL("../app/api/staff/invitations/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/auth/confirm/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../scripts/run-worker-cycle.mjs", import.meta.url), "utf8"),
  ]);
  assert.match(invite, /trustedMailOrigin\(process.env.NEXT_PUBLIC_SITE_URL/);
  assert.match(invite, /html: escapedHtml/);
  assert.match(confirm, /escapedHtml`<!doctype html>/);
  assert.match(confirm, /new Response\(html,/);
  assert.match(confirm, /Referrer-Policy": "same-origin"/);
  assert.match(confirm, /action="\/auth\/confirm"/);
  assert.match(worker, /shell: false/);
});

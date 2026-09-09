import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const operationsRoot = new URL("../app/operations/", import.meta.url);

test("operations prototype is explicitly configuration-gated and non-production", async () => {
  const [page, portal] = await Promise.all([
    readFile(new URL("page.tsx", operationsRoot), "utf8"),
    readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8"),
  ]);

  assert.match(page, /NEXT_PUBLIC_SUPABASE_URL/);
  assert.match(page, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(portal, /Interface preview/);
  assert.match(portal, /No live shipment data/);
  assert.doesNotMatch(portal, /password/i);
  assert.doesNotMatch(`${page}\n${portal}`, /Microsoft 365|MICROSOFT_/i);
  assert.match(portal, /secure sign-in link/i);
  assert.match(portal, /phone \/ WhatsApp/i);
});

test("operations prototype exposes the no-miss control surfaces", async () => {
  const portal = await readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8");

  assert.match(portal, /Action required/);
  assert.match(portal, /Acknowledge/);
  assert.match(portal, /Last free/);
  assert.match(portal, /Document review/);
  assert.match(portal, /Activity timeline/);
  assert.match(portal, /Driver workspace/);
  assert.match(portal, /Upload collection evidence/);
});

test("operations prototype includes role-aware staff, client and driver views", async () => {
  const [portal, data] = await Promise.all([
    readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8"),
    readFile(new URL("operations-data.ts", operationsRoot), "utf8"),
  ]);

  for (const role of ["Director", "Operations controller", "Coordinator", "Client viewer", "Driver", "Finance"])
    assert.match(portal, new RegExp(role));

  assert.match(portal, /Client shipment tracking/i);
  assert.match(portal, /authorised documents/i);
  assert.match(portal, /read-only/i);

  const clientView = portal.match(/function ClientView[\s\S]+?\n}\n\n(?=function ShipmentTable)/)?.[0] ?? "";
  assert.doesNotMatch(clientView, /ShipmentTable|owner|backup|exposure|verified source|activity timeline/i);

  assert.match(data, /DEMO-/);
  assert.match(data, /Demo consignee/);
  assert.doesNotMatch(data, /CPT8006642|Go Chill|Ocean Network Express/i);
});

test("operations styles provide responsive and reduced-motion behavior", async () => {
  const css = await readFile(new URL("operations.module.css", operationsRoot), "utf8");

  assert.match(css, /@media \(max-width:/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});

import assert from "node:assert/strict";
import test from "node:test";
import { workspaceCapabilities } from "../lib/profile/capabilities";
import { workspaceLinkActive, workspaceNavigation } from "../lib/profile/navigation";

test("five roles have purpose-specific destinations without account administration leaks", () => {
  for (const role of ["administrator", "director", "coordinator", "driver", "client"] as const) {
    const kind = role === "client" || role === "driver" ? role : "staff";
    const links = workspaceNavigation({ kind, role, capabilities: workspaceCapabilities(kind, role, "aal2") });
    assert.equal(new Set(links.map(link => link.href)).size, links.length);
    assert.equal(links.some(link => link.href === "/operations/administration"), role === "administrator");
    assert.equal(links.some(link => link.href === "/operations/approvals"), role === "director");
    if (kind !== "staff") assert.ok(links.every(link => !link.href.startsWith("/operations")));
  }
});
test("query destinations and nested pages retain exactly the correct active navigation", () => {
  assert.equal(workspaceLinkActive("/operations", "", "/operations"), true);
  assert.equal(workspaceLinkActive("/operations", "", "/operations/shipments"), false);
  assert.equal(workspaceLinkActive("/operations/shipments", "q=DS", "/operations/shipments"), true);
  assert.equal(workspaceLinkActive("/operations/shipments", "", "/operations"), false);
  assert.equal(workspaceLinkActive("/operations/jobs/id", "", "/operations"), true);
  assert.equal(workspaceLinkActive("/operations/jobs/id", "", "/operations/shipments"), false);
  assert.equal(workspaceLinkActive("/operations/jobs/id", `returnTo=${encodeURIComponent("/operations/shipments?q=DS")}`, "/operations/shipments"), true);
  assert.equal(workspaceLinkActive("/operations/jobs/id", `returnTo=${encodeURIComponent("/operations/shipments")}`, "/operations"), false);
  assert.equal(workspaceLinkActive("/client/jobs/id", "", "/client"), true);
  assert.equal(workspaceLinkActive("/client/bookings", "", "/client"), false);
  assert.equal(workspaceLinkActive("/assignments/submissions", "", "/assignments"), false);
  assert.equal(workspaceLinkActive("/operations/director", "", "/operations/director#reports"), false);
});

test("coordinators reach the Work queue and the separate Shipments page; no query-string destinations remain", () => {
  const links = workspaceNavigation({ kind: "staff", role: "coordinator", capabilities: workspaceCapabilities("staff", "coordinator", "aal2") });
  assert.equal(links.find(link => link.text === "Work queue")?.href, "/operations");
  assert.equal(links.find(link => link.text === "Shipments")?.href, "/operations/shipments");
  for (const role of ["administrator", "director", "coordinator"] as const)
    assert.ok(workspaceNavigation({ kind: "staff", role, capabilities: workspaceCapabilities("staff", role, "aal2") }).every(link => !link.href.includes("?")), role);
});

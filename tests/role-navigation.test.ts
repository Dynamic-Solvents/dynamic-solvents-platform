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
  assert.equal(workspaceLinkActive("/operations", "view=all", "/operations"), false);
  assert.equal(workspaceLinkActive("/operations", "view=all", "/operations?view=all"), true);
  assert.equal(workspaceLinkActive("/operations/jobs/id", "", "/operations"), true);
  assert.equal(workspaceLinkActive("/client/jobs/id", "", "/client"), true);
  assert.equal(workspaceLinkActive("/client/bookings", "", "/client"), false);
  assert.equal(workspaceLinkActive("/assignments/submissions", "", "/assignments"), false);
  assert.equal(workspaceLinkActive("/operations/director", "", "/operations/director#reports"), false);
});

import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import { WorkspaceShell } from "../app/staff/WorkspaceShell";
import { CLIENT_ROLES, STAFF_ROLES } from "../lib/domain/roles";
import { STAFF_SCREENS, canOpenStaffWorkspace } from "../lib/operations/staff-workspace";

test("D-034 and MFA produce exactly four staff links and no other navigation", () => {
  for (const role of [...STAFF_ROLES,...CLIENT_ROLES]) {
    for (const level of ["aal1","aal2"]) {
      const allowed = (role === "staff" || role === "ops_controller") ||
        ((role === "admin" || role === "director") && level === "aal2");
      assert.equal(canOpenStaffWorkspace(role,level),allowed,`${role}/${level}`);
      const html=renderToStaticMarkup(createElement(WorkspaceShell,{role,level,name:"Synthetic staff"},"Staff content"));
      const routes=[...html.matchAll(/href="(\/staff\/[^"]+)"/g)].map(m=>m[1]);
      assert.deepEqual(routes,allowed ? STAFF_SCREENS.map(s=>s.path):[]);
      assert.doesNotMatch(html,/href="[^"]*(dispatch|driver|people|client|enquiries)/i);
    }
  }
  assert.equal(canOpenStaffWorkspace(null,"aal2"),false);
});

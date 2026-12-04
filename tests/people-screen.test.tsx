import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PeopleScreen } from "../app/operations/people/PeopleScreen";
import { actionLabel, memberStatus, type PeopleSnapshot } from "../app/operations/people/model";

const row = (id: string, name: string, role: PeopleSnapshot["members"][number]["role"], status: PeopleSnapshot["members"][number]["status"]) =>
  ({ id, name, email: "", role, status });
const router = { bfcacheId: "wp2-fixture", back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} };

test("People & access renders one named row, keyboard controls, and the selected member details", () => {
  const members = [row("a","A. Jacobs","admin","Active"),row("b","M. Petersen","staff","Active")];
  const lastAction = { kind: "staff_role_changed", at: "2026-12-04T08:00:00+02:00", memberId: "a" };
  const html = renderToStaticMarkup(<AppRouterContext.Provider value={router}>
    <PeopleScreen members={[{ ...members[0], lastAction },members[1]]} recent={[lastAction]} />
  </AppRouterContext.Provider>);
  assert.equal((html.match(/scope="row"/g) ?? []).length, 2);
  assert.match(html, /People &amp; access/);
  assert.match(html, /<caption[^>]*>Staff members<\/caption>/);
  assert.match(html, /aria-pressed="true"[^>]*>A\. Jacobs/);
  assert.match(html, /Last recorded action/);
  assert.match(html, /Role changed/);
  assert.match(html, /Save role/);
  assert.match(html, /type="email"/);
  assert.match(html, /Send invitation/);
  assert.doesNotMatch(html, /finance_read_only|portal_admin|<option[^>]*value="viewer"/);
});

test("staff status and audit labels are stable and derived from recorded state", () => {
  const now = Date.parse("2026-12-04T08:00:00Z");
  assert.equal(memberStatus(true), "Active");
  assert.equal(memberStatus(false), "Revoked");
  assert.equal(memberStatus(false, { status: "pending", expires_at: null }, now), "Invited");
  assert.equal(memberStatus(false, { status: "pending", expires_at: "2026-12-04T08:00:00Z" }, now), "Expired");
  assert.equal(actionLabel("staff_access_revoked"), "Access revoked");
  assert.equal(actionLabel("future_action"), "Access updated");
});

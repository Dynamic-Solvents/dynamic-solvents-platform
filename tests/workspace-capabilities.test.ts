import assert from "node:assert/strict";
import test from "node:test";
import { workspaceCapabilities } from "../lib/profile/capabilities";

test("operations controllers get baseline staff navigation without administration controls", () => {
  const capabilities = workspaceCapabilities("staff", "operations_controller", "aal1");
  assert.equal(capabilities.canAccessStaffWorkspace, true);
  assert.equal(capabilities.canViewExternalAccounts, false);
  assert.equal(capabilities.canViewDirectorOverview, false);
  assert.equal(capabilities.canManageStaffAccounts, false);
  assert.equal(capabilities.canManageFleet, false);
  assert.equal(capabilities.canManageDutySchedule, false);
});

test("director managers can review leadership and external access but cannot use portal-admin controls", () => {
  const capabilities = workspaceCapabilities("staff", "director_manager", "aal2");
  assert.equal(capabilities.canViewExternalAccounts, true);
  assert.equal(capabilities.canViewDirectorOverview, true);
  assert.equal(capabilities.canTriageEnquiries, true);
  assert.equal(capabilities.canManageStaffAccounts, false);
  assert.equal(capabilities.canManageClientAccounts, false);
  assert.equal(capabilities.canManageFleet, false);
  assert.equal(capabilities.canManageDutySchedule, false);
});

test("privileged navigation stays hidden before the required aal2 verification", () => {
  const capabilities = workspaceCapabilities("staff", "director_manager", "aal1");
  assert.equal(capabilities.canViewExternalAccounts, false);
  assert.equal(capabilities.canViewDirectorOverview, false);
  assert.equal(capabilities.canTriageEnquiries, false);
});

test("administrator controls remain hidden until verified at aal2", () => {
  const unverified = workspaceCapabilities("staff", "administrator", "aal1");
  assert.equal(unverified.canManageStaffAccounts, false);
  assert.equal(unverified.canManageClientAccounts, false);
  assert.equal(unverified.canManageFleet, false);
  assert.equal(unverified.canManageCareers, false);
  assert.equal(unverified.canManageDutySchedule, false);

  const verified = workspaceCapabilities("staff", "administrator", "aal2");
  assert.equal(verified.canManageStaffAccounts, true);
  assert.equal(verified.canManageClientAccounts, true);
  assert.equal(verified.canManageFleet, true);
  assert.equal(verified.canManageCareers, true);
  assert.equal(verified.canManageDutySchedule, true);
});

test("client and driver identities never receive internal administration capabilities", () => {
  for (const identity of [workspaceCapabilities("client", "client_admin", "aal2"), workspaceCapabilities("driver", "subcontractor", "aal2")]) {
    assert.equal(identity.canAccessStaffWorkspace, false);
    assert.equal(identity.canManageStaffAccounts, false);
    assert.equal(identity.canManageClientAccounts, false);
    assert.equal(identity.canManageFleet, false);
    assert.equal(identity.canManageCareers, false);
    assert.equal(identity.canManageDutySchedule, false);
    assert.equal(identity.canViewExternalAccounts, false);
    assert.equal(identity.canViewDirectorOverview, false);
  }
});

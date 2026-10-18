import assert from "node:assert/strict";
import test from "node:test";
import { workspaceCapabilities } from "../lib/profile/capabilities";

test("coordinators get baseline staff navigation without administration controls", () => {
  const capabilities = workspaceCapabilities("staff", "coordinator", "aal1");
  assert.equal(capabilities.canAccessStaffWorkspace, true);
  assert.equal(capabilities.canViewExternalAccounts, false);
  assert.equal(capabilities.canViewDirectorOverview, false);
  assert.equal(capabilities.canManageStaffAccounts, false);
  assert.equal(capabilities.canManageFleet, false);
  assert.equal(capabilities.canManageDutySchedule, false);
});

test("directors can review leadership without administering user accounts", () => {
  const capabilities = workspaceCapabilities("staff", "director", "aal2");
  assert.equal(capabilities.canViewExternalAccounts, false);
  assert.equal(capabilities.canViewDirectorOverview, true);
  assert.equal(capabilities.canTriageEnquiries, true);
  assert.equal(capabilities.canManageStaffAccounts, false);
  assert.equal(capabilities.canManageClientAccounts, false);
  assert.equal(capabilities.canManageFleet, false);
  assert.equal(capabilities.canManageDutySchedule, false);
});

test("privileged navigation stays hidden before the required aal2 verification", () => {
  const capabilities = workspaceCapabilities("staff", "director", "aal1");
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


test("legacy or unknown staff roles never receive a workspace capability", () => {
  for (const role of ["portal_admin", "staff", "director_manager", "operations_controller", "finance_read_only", "unknown"]) {
    assert.ok(Object.values(workspaceCapabilities("staff", role, "aal2")).every(value => value === false));
  }
});


test("only verified Directors receive the outsourcing decision capability", () => {
  assert.equal(workspaceCapabilities("staff", "director", "aal2").canApproveOutsourcing, true);
  for (const role of ["administrator", "coordinator", "driver", "client", "portal_admin"]) {
    assert.equal(workspaceCapabilities("staff", role, "aal2").canApproveOutsourcing, false);
  }
  assert.equal(workspaceCapabilities("staff", "director", "aal1").canApproveOutsourcing, false);
});

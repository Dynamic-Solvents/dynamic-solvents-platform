import assert from "node:assert/strict";
import test from "node:test";
import { canReadEnquiryInbox } from "../lib/enquiries/access";

test("only active staff role names can open the private enquiry inbox", () => {
  for (const role of ["administrator", "director", "coordinator"]) assert.equal(canReadEnquiryInbox(role), true);
  for (const role of ["staff", "portal_admin", "client", "driver", "director_manager", "operations_controller", null, undefined]) {
    assert.equal(canReadEnquiryInbox(role), false);
  }
});

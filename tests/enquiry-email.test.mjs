import assert from "node:assert/strict";
import test from "node:test";
import { buildEnquiryEmail, enquiryEmailIdempotencyKey } from "../lib/enquiries/email.mjs";

test("enquiry notice contains a protected link and no submitted content", () => {
  const item = { enquiry_id: "588d2c3d-584a-4fca-b5fd-1b91efce2110", kind: "quote", recipient: "info@dynamicsolvents.co.za", subject: "Private cargo details", message: "Confidential route" };
  const email = buildEnquiryEmail(item, "https://portal.example.test/operations");
  assert.deepEqual(email.to, ["info@dynamicsolvents.co.za"]);
  assert.match(email.text, /https:\/\/portal\.example\.test\/operations\/enquiries/);
  assert.doesNotMatch(JSON.stringify(email), /Private cargo details|Confidential route/);
  assert.equal(enquiryEmailIdempotencyKey(item.enquiry_id), enquiryEmailIdempotencyKey(item.enquiry_id));
  assert.notEqual(enquiryEmailIdempotencyKey(item.enquiry_id), enquiryEmailIdempotencyKey("588d2c3d-584a-4fca-b5fd-1b91efce2111"));
  assert.throws(() => buildEnquiryEmail(item, "http://portal.example.test"), /HTTPS/);
});

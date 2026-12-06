import assert from "node:assert/strict";
import test from "node:test";
import { parseExternalInvitation } from "../lib/external-access/input";

const requestId = "11111111-1111-4111-8111-111111111111";

test("external invitations require a retry-stable request ID and named account", () => {
  assert.deepEqual(parseExternalInvitation({ email: " PERSON@example.test ", name: " A   Person ", role: "driver", requestId }),
    { email: "person@example.test", name: "A Person", role: "driver", requestId });
  assert.equal(parseExternalInvitation({ email: "person@example.test", name: "A Person", role: "driver" }), null);
  assert.equal(parseExternalInvitation({ email: "person@example.test", name: "A Person", role: "manager", requestId }), null);
  assert.equal(parseExternalInvitation({ email: "person@example.test", name: "A Person", role: "subcontractor", requestId }), null);
  assert.equal(parseExternalInvitation({ email: "person@example.test", name: "A Person", role: "driver", requestId, isActive: true }), null);
});

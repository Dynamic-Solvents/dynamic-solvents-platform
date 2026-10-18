import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { parseClientListQuery, ClientListQueryError, clientListRange, clientListPages, clientListHref,
  clientShipmentListQuery, clientBookingListQuery, clientDocumentListQuery } from "../lib/operations/client-list-query";

test("client lists have bounded pages and preserve encoded searches without interpreting them as routes", () => {
  assert.deepEqual(parseClientListQuery(new URLSearchParams()), { search: "", page: 1, pageSize: 25 });
  const query = parseClientListQuery(new URLSearchParams("q=O%27Brien+%26+Co%2F2026&page=5&pageSize=25"));
  assert.deepEqual(clientListRange(query), [100, 124]);
  assert.equal(clientListPages(126, query), 6);
  assert.equal(clientListPages(0, query), 1);
  const href = clientListHref("/client", query, 6);
  assert.equal(new URL(href, "https://workspace.test").pathname, "/client");
  assert.deepEqual(parseClientListQuery(new URL(href, "https://workspace.test").searchParams), { ...query, page: 6 });
  assert.equal(parseClientListQuery({ q: "  Port Elizabeth  ", pageSize: "100", page: "2" }).search, "Port Elizabeth");
});

test("malformed, duplicate or filter-injection queries fail before data access", () => {
  for (const value of ["q=client%2Cstatus.eq.draft", "q=foo(bar)", "q=foo%25", "q=foo_bar", "q=%252C", "q=x&q=y",
    "page=0", "page=-1", "page=2.5", "page=1000001", "page=1&page=2", "pageSize=1000", "pageSize=25.0", "pageSize=25&pageSize=50", `q=${"x".repeat(81)}`]) {
    assert.throws(() => parseClientListQuery(new URLSearchParams(value)), ClientListQueryError, value);
  }
  assert.throws(() => parseClientListQuery({ q: ["one", "two"] }), ClientListQueryError);
});

function clientFixture() {
  const requests: URL[] = [];
  const client = createClient("https://isolated.test", "test-only-key", { auth: { persistSession: false }, global: {
    fetch: async (input) => {
      requests.push(new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url));
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json", "Content-Range": "*/125" } });
    },
  } });
  return { client, requests };
}
const scope = { operatorId: "11111111-1111-4111-8111-111111111111", clientId: "22222222-2222-4222-8222-222222222222" };
const query = parseClientListQuery(new URLSearchParams("q=PO-2026&page=5&pageSize=25"));

test("shipment and booking query requests reach records beyond 100 while retaining server company scope and stable ordering", async () => {
  const { client, requests } = clientFixture();
  const [shipments, bookings] = await Promise.all([clientShipmentListQuery(client, scope, query), clientBookingListQuery(client, scope, query)]);
  assert.equal(shipments.count, 125); assert.equal(bookings.count, 125);
  const jobs = requests.find(url => url.pathname.endsWith("/operations_jobs"))!.searchParams;
  const history = requests.find(url => url.pathname.endsWith("/client_requests"))!.searchParams;
  for (const params of [jobs, history]) {
    assert.equal(params.get("client_organization_id"), `eq.${scope.clientId}`);
    assert.equal(params.get("order"), "created_at.desc,id.desc");
    assert.equal(params.get("offset"), "100"); assert.equal(params.get("limit"), "25");
  }
  assert.equal(jobs.get("organization_id"), `eq.${scope.operatorId}`);
  assert.equal(jobs.get("status"), "neq.draft");
  assert.equal(jobs.get("or"), "(job_number.ilike.%PO-2026%,customer_reference.ilike.%PO-2026%)");
  assert.equal(history.get("operator_organization_id"), `eq.${scope.operatorId}`);
  assert.equal(history.get("reference"), "ilike.%PO-2026%");
});

test("document pages query shares directly with inner current company/job/document gates instead of a newest-job cap", async () => {
  const { client, requests } = clientFixture();
  await clientDocumentListQuery(client, scope, query);
  assert.equal(requests.length, 1);
  const url = requests[0], params = url.searchParams;
  assert.equal(url.pathname, "/rest/v1/client_document_shares");
  assert.equal(params.get("operator_organization_id"), `eq.${scope.operatorId}`);
  assert.equal(params.get("client_organization_id"), `eq.${scope.clientId}`);
  assert.equal(params.get("revoked_at"), "is.null");
  assert.match(params.get("select")!, /operations_jobs!inner/);
  assert.match(params.get("select")!, /source_documents!inner/);
  assert.equal(params.get("operations_jobs.organization_id"), `eq.${scope.operatorId}`);
  assert.equal(params.get("operations_jobs.client_organization_id"), `eq.${scope.clientId}`);
  assert.equal(params.get("operations_jobs.status"), "neq.draft");
  assert.equal(params.get("source_documents.organization_id"), `eq.${scope.operatorId}`);
  assert.equal(params.get("source_documents.status"), "eq.verified");
  assert.equal(params.get("source_documents.scan_status"), "eq.clean");
  assert.equal(params.get("display_name"), "ilike.%PO-2026%");
  assert.equal(params.get("order"), "shared_at.desc,id.desc");
  assert.equal(params.get("offset"), "100"); assert.equal(params.get("limit"), "25");
  assert.equal(params.has("job_id"), false);
});

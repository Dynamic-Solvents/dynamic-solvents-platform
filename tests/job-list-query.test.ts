import assert from "node:assert/strict";
import test from "node:test";
import { JobListQueryError, nextJobAction, parseJobListQuery } from "../lib/operations/job-list-query";

const owner = "a84bc821-79c9-4e31-8922-3fcb7b1c2e71";

test("job listing defaults to the open queue and a bounded page", () => {
  assert.deepEqual(parseJobListQuery(new URLSearchParams()), {
    view: "open", status: null, owner: null, search: null, page: 1, pageSize: 25, sort: "updated",
  });
  for (const sort of ["updated", "created", "job", "client"]) assert.equal(parseJobListQuery(new URLSearchParams({ sort })).sort, sort);
});

test("job filters accept supported statuses, owners, search and pagination", () => {
  const parsed = parseJobListQuery(new URLSearchParams(`view=all&status=partially_completed&owner=${owner}&q=North%20%26%20Co&page=4&pageSize=100`));
  assert.equal(parsed.view, "all");
  assert.equal(parsed.status, "partially_completed");
  assert.equal(parsed.owner, owner);
  assert.equal(parsed.search, "North & Co");
  assert.equal(parsed.page, 4);
  assert.equal(parsed.pageSize, 100);
});

test("invalid filters fail closed instead of becoming database filter syntax", () => {
  for (const query of ["status=unknown", "owner=not-a-uuid", "q=a%2Cb", "q=%25", "page=0", "page=1.5", "page=1000001", "pageSize=201", "view=closed", "sort=updated_at", "sort=job_number.desc"]) {
    assert.throws(() => parseJobListQuery(new URLSearchParams(query)), JobListQueryError, query);
  }
});

test("next action is based only on job and movement workflow states", () => {
  assert.equal(nextJobAction({ status: "draft" }), "Accept job");
  assert.equal(nextJobAction({ status: "accepted" }), "Confirm plan");
  assert.equal(nextJobAction({ status: "ready", operations_movements: [{ status: "ready" }] }), "Review and dispatch movement");
  assert.equal(nextJobAction({ status: "dispatched", operations_movements: [{ status: "dispatched" }] }), "Review movement progress");
  assert.equal(nextJobAction({ status: "completed" }), "Review evidence and close");
});

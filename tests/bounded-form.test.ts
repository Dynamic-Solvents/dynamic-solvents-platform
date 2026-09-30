import assert from "node:assert/strict";
import test from "node:test";
import { readBoundedFormData } from "../lib/operations/bounded-form";

test("multipart upload is parsed within the byte limit", async () => {
  const form = new FormData();
  form.set("jobId", "job-1");
  form.set("document", new File(["%PDF-test"], "source.pdf", { type: "application/pdf" }));
  const request = new Request("https://example.test/upload", { method: "POST", body: form });
  const parsed = await readBoundedFormData(request, 2048);
  assert.equal(parsed.get("jobId"), "job-1");
  assert.equal((parsed.get("document") as File).name, "source.pdf");
});

test("multipart upload stops an oversized stream without Content-Length", async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new Uint8Array(64)); controller.enqueue(new Uint8Array(64)); controller.close(); },
  });
  const request = new Request("https://example.test/upload", { method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=test" }, body, duplex: "half" } as RequestInit);
  await assert.rejects(readBoundedFormData(request, 100), /size limit/);
});

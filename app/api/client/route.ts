import { NextResponse } from "next/server";
import { portalContext, requests, shipments, submitRequest } from "../../../lib/client/data";
import { parseRequest } from "../../../lib/client/request";

export async function GET() {
  const context = await portalContext();
  if (!context) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  const [requestRows, jobs] = await Promise.all([requests(context), shipments(context).order("created_at", { ascending: false }).limit(100)]);
  if (requestRows.error || jobs.error) return NextResponse.json({ error: "Client data is temporarily unavailable." }, { status: 503 });
  return NextResponse.json({ requests: requestRows.data, jobs: jobs.data?.map((job) => ({ id: job.id, reference: job.reference, customerReference: job.customer_reference,
    service: job.service, direction: job.direction, status: job.status, createdAt: job.created_at })) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const context = await portalContext();
  if (!context || context.scope.role !== "client_admin") return NextResponse.json({ error: "Client admin access is required." }, { status: 403 });
  // Bound the actual byte stream, not a caller-supplied Content-Length.
  const reader = request.body?.getReader();
  let input = ""; let size = 0;
  const decoder = new TextDecoder();
  if (reader) for (;;) {
    const chunk = await reader.read();
    if (chunk.done) { input += decoder.decode(); break; }
    size += chunk.value.byteLength;
    if (size > 8192) { await reader.cancel(); return NextResponse.json({ error: "Request too large." }, { status: 413 }); }
    input += decoder.decode(chunk.value, { stream: true });
  }
  let body: Record<string, unknown>;
  try { body = JSON.parse(input); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = parseRequest((key) => body?.[key]);
  if (!parsed) return NextResponse.json({ error: "Complete the structured request fields." }, { status: 400 });
  const result = await submitRequest(context, parsed);
  if (result.error) return NextResponse.json({ error: "Request could not be submitted." }, { status: 422 });
  return NextResponse.json({ request: result.data }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}

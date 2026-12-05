import { NextResponse } from "next/server";
import { portalContext, shipmentDetails } from "../../../../../lib/client/data";
import { validUuid } from "../../../../../lib/operations/client-portal";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await portalContext();
  if (!context) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  const { id } = await params;
  if (!validUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { job, updates, documents } = await shipmentDetails(context, id);
  if (job.error || updates?.error || documents?.error) return NextResponse.json({ error: "Job data is unavailable." }, { status: 503 });
  if (!job.data) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const result = job.data;
  return NextResponse.json({ job: { id: result.id, reference: result.reference, customerReference: result.customer_reference,
    service: result.service, direction: result.direction, status: result.status, createdAt: result.created_at },
    updates: updates?.data ?? [], documents: documents?.data ?? [] },
    { headers: { "Cache-Control": "private, no-store" } });
}

import { notFound, redirect } from "next/navigation";
import { validUuid } from "../../../../lib/operations/client-portal";

export default async function ClientJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validUuid(id)) notFound();
  redirect(`/portal/shipments/${id}`);
}

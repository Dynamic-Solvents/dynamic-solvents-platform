import { notFound, redirect } from "next/navigation";
import { portalContext, shipmentDetails } from "../../../../lib/client/data";
import { validUuid } from "../../../../lib/operations/client-portal";
import { ShipmentScreen } from "../../surfaces";

export default async function PortalShipment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validUuid(id)) notFound();
  const context = await portalContext();
  if (!context) redirect("/portal/invitation");
  const { job, updates, documents } = await shipmentDetails(context, id);
  if (job.error) throw new Error("Shipment projection unavailable.");
  if (!job.data) notFound();
  return <ShipmentScreen identity={context.scope} job={job.data} updates={updates?.data ?? []} documents={documents?.data ?? []}
    updatesUnavailable={Boolean(updates?.error)} documentsUnavailable={Boolean(documents?.error)} />;
}

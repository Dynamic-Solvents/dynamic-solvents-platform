import { redirect } from "next/navigation";
import { portalContext, shipments } from "../../../lib/client/data";
import { saveRequest } from "../actions";
import { RequestScreen } from "../surfaces";

export default async function PortalRequest({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const context = await portalContext();
  if (!context) redirect("/portal/invitation");
  if (context.scope.role !== "client_admin") redirect("/portal");
  const [jobs, query] = await Promise.all([shipments(context).order("created_at", { ascending: false }).limit(100), searchParams]);
  const options = (jobs.data ?? []).map(({ id, reference }) => ({ id: String(id), reference: String(reference) }));
  return <RequestScreen identity={context.scope} action={saveRequest} jobs={options} submissionKey={crypto.randomUUID()}
    selectedJob={options.find((option) => option.id === query.job)?.id} />;
}

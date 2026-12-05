import { redirect } from "next/navigation";
import { portalContext, requests, shipments } from "../../lib/client/data";
import { HomeScreen } from "./surfaces";

export default async function PortalHome() {
  const context = await portalContext();
  if (!context) redirect("/portal/invitation");
  const [jobs, recent] = await Promise.all([shipments(context).order("created_at", { ascending: false }).limit(100), requests(context)]);
  return <HomeScreen identity={context.scope} jobs={jobs.data ?? []} requests={recent.data ?? []} unavailable={Boolean(jobs.error || recent.error)} />;
}

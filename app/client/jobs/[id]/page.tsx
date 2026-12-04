import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { getClientScope, validUuid } from "../../../../lib/operations/client-portal";

export const dynamic = "force-dynamic";
export default async function ClientJobPage({ params }: { params: Promise<{ id: string }> }) {
  const scope = await getClientScope();
  if (!scope) redirect("/login?next=/client");
  const { id } = await params;
  if (!validUuid(id)) notFound();
  const admin = createSupabaseAdminClient();
  const client = await createSupabaseServerClient();
  const { data: job } = await admin.from("operations_jobs").select("id,job_number,status,direction,service_type,customer_reference")
    .eq("id", id).eq("organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).neq("status", "draft").maybeSingle();
  if (!job) notFound();
  const [updates, shares] = await Promise.all([
    admin.from("client_job_updates").select("id,label,occurred_at,confirmed_eta_at,created_at")
      .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).eq("job_id", id).order("created_at"),
    client.from("client_document_share_projection").select("id,display_name").eq("operator_organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).eq("job_id", id),
  ]);
  return <main style={{ maxWidth: 900, margin: "4rem auto", padding: "1.5rem", fontFamily: "sans-serif" }}><Link href="/client">← Client portal</Link>
    <h1>{job.job_number}</h1><p>{job.direction} · {job.service_type} · {job.status}</p>
    {job.customer_reference && <p>Customer reference: {job.customer_reference}</p>}
    <h2>Milestones</h2>{updates.error ? <p>Updates are temporarily unavailable.</p> : updates.data?.length ? <ol>{updates.data.map((update) =>
      <li key={update.id}>{update.label}{update.occurred_at && ` · ${new Date(update.occurred_at).toLocaleString()}`}
        {update.confirmed_eta_at && ` · Staff confirmed ETA ${new Date(update.confirmed_eta_at).toLocaleString()} (updated ${new Date(update.created_at).toLocaleString()})`}</li>)}</ol> : <p>No approved updates yet. An ETA is unavailable until staff confirms one.</p>}
    <h2>Shared documents</h2>{shares.error ? <p>Documents are temporarily unavailable.</p> : shares.data?.length ?
      <ul>{shares.data.map((share) => <li key={share.id}><a href={`/api/client/documents/${share.id}`}>{share.display_name}</a></li>)}</ul> : <p>No documents shared yet.</p>}
  </main>;
}

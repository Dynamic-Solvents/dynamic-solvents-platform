import { notFound, redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getClientScope, validUuid } from "../../../../lib/operations/client-portal";
import Link from "next/link";
import styles from "../../client.module.css";

export const dynamic = "force-dynamic";
export default async function ClientJobPage({ params }: { params: Promise<{ id: string }> }) {
  const scope = await getClientScope();
  if (!scope) redirect("/login?next=/client");
  const { id } = await params;
  if (!validUuid(id)) notFound();
  const admin = createSupabaseAdminClient();
  const { data: job } = await admin.from("operations_jobs").select("id,job_number,status,direction,service_type,customer_reference")
    .eq("id", id).eq("organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).neq("status", "draft").maybeSingle();
  if (!job) notFound();
  const [updates, shares] = await Promise.all([
    admin.from("client_job_updates").select("id,label,occurred_at,confirmed_eta_at,created_at")
      .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).eq("job_id", id).order("created_at"),
    admin.from("client_document_shares").select("id,display_name").eq("operator_organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).eq("job_id", id).is("revoked_at", null),
  ]);
  return <main className={styles.page}>
    <Link className={styles.back} href="/client">← Your work</Link>
    <header className={styles.header}><p className={styles.eyebrow}>Job detail</p><h1>{job.job_number}</h1><p>{job.direction.replaceAll("_", " ")} · {job.service_type.replaceAll("_", " ")} · {job.status.replaceAll("_", " ")}</p>
      {job.customer_reference && <p>Customer reference: {job.customer_reference}</p>}</header>
    <div className={styles.records}>
      <section className={styles.card}><h2>Milestones</h2>{updates.error ? <p role="alert">Updates are temporarily unavailable. Reload this page to try again.</p> : updates.data?.length ? <ol className={styles.timeline}>{updates.data.map((update) =>
        <li key={update.id}><strong>{update.label}</strong>{update.occurred_at && <time dateTime={update.occurred_at}>{new Date(update.occurred_at).toLocaleString("en-ZA")}</time>}
          {update.confirmed_eta_at && <p>Staff confirmed ETA {new Date(update.confirmed_eta_at).toLocaleString("en-ZA")} · updated {new Date(update.created_at).toLocaleString("en-ZA")}</p>}</li>)}</ol> : <p className={styles.empty}>No approved updates yet. An ETA will appear only after staff confirms one.</p>}</section>
      <section className={styles.card}><h2>Shared documents</h2>{shares.error ? <p role="alert">Documents are temporarily unavailable. Reload this page to try again.</p> : shares.data?.length ?
        <ul>{shares.data.map((share) => <li key={share.id}><a href={`/api/client/documents/${share.id}`}>{share.display_name}</a></li>)}</ul> : <p className={styles.empty}>No documents have been shared for this job.</p>}</section>
    </div>
  </main>;
}

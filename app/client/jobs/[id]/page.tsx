import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, DownloadSimple, FileText } from "@phosphor-icons/react/ssr";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getClientScope, validUuid } from "../../../../lib/operations/client-portal";
import { clientStatusLabel } from "../../../../lib/operations/client-workflow";
import { ContactOperations } from "../../ContactOperations";
import { PublishedProgress } from "../../PublishedProgress";
import { ClientRetry } from "../../ClientRetry";
import styles from "../../client.module.css";
import finish from "../../client-finish.module.css";

export const metadata = { title: "Your job | Dynamic Solvents", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const formatDate = (value: string) => new Date(value).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" });
export default async function ClientJobPage({ params }: { params: Promise<{ id: string }> }) {
  const scope = await getClientScope();
  if (!scope) redirect("/login?next=/client");
  const { id } = await params;
  if (!validUuid(id)) notFound();
  const admin = createSupabaseAdminClient();
  const { data: job, error: jobError } = await admin.from("operations_jobs").select("id,job_number,status,direction,service_type,customer_reference")
    .eq("id", id).eq("organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).neq("status", "draft").maybeSingle();
  if (jobError) return <main className={styles.page}><Link className={styles.back} href="/client"><ArrowLeft size={18} aria-hidden="true" /> Your work</Link><div role="alert"><h1>Job temporarily unavailable</h1><p>We could not load this job. Retry shortly.</p><ClientRetry /></div></main>;
  if (!job) notFound();
  const [updates, shares] = await Promise.all([
    admin.from("client_job_updates").select("id,label,occurred_at,confirmed_eta_at,created_at,progress_snapshot", { count: "exact" })
      .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).eq("job_id", id).order("created_at", { ascending: false }).limit(100),
    admin.from("client_document_shares").select("id,display_name,shared_at", { count: "exact" }).eq("operator_organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).eq("job_id", id).is("revoked_at", null).order("shared_at", { ascending: false }).limit(100),
  ]);
  const eta = updates.error ? null : updates.data?.find(update => update.confirmed_eta_at);
  return <main className={styles.page}>
    <Link className={styles.back + " " + finish.recordLink} href="/client"><ArrowLeft aria-hidden="true" /> Your work</Link>
    <header className={styles.header}><p className={styles.eyebrow}>Accepted job</p><h1>{job.job_number}</h1><div className={finish.summary}><div><p>{job.service_type.replaceAll("_", " ")} · {job.direction.replaceAll("_", " ")}</p>{job.customer_reference && <p>Your reference: {job.customer_reference}</p>}</div><span className={finish.status}>{clientStatusLabel(job.status)}</span></div>
      {eta?.confirmed_eta_at && <div className={finish.eta}><strong>Staff confirmed ETA</strong><p>{formatDate(eta.confirmed_eta_at)} SAST</p><small>Confirmed update: {formatDate(eta.created_at)} SAST</small></div>}
    </header>
    <div className={styles.records} style={{ paddingTop: 22 }}>
      {updates.data?.find(u=>u.progress_snapshot)&&<section className={styles.card}><PublishedProgress snapshot={updates.data.find(u=>u.progress_snapshot)!.progress_snapshot} publishedAt={updates.data.find(u=>u.progress_snapshot)!.created_at}/></section>}
      <section className={styles.card} aria-labelledby="approved-updates-title"><h2 id="approved-updates-title">Approved updates</h2>{updates.error ? <div role="alert"><p>Updates are temporarily unavailable.</p><ClientRetry /></div> : updates.data?.length ? <ol className={styles.timeline}>{updates.data.map(update =>
        <li key={update.id}><strong>{update.label}</strong><time dateTime={update.occurred_at || update.created_at}>{formatDate(update.occurred_at || update.created_at)} SAST</time>
          {update.confirmed_eta_at && <p>Staff confirmed ETA: {formatDate(update.confirmed_eta_at)} SAST</p>}</li>)}</ol> : <p className={styles.empty}>No approved updates yet. An ETA appears here when operations confirms one.</p>}
        {!updates.error && (updates.count ?? 0) > (updates.data?.length ?? 0) && <p className={finish.limitNote}>Showing the latest {updates.data?.length} of {updates.count} updates.</p>}
      </section>
      <section className={styles.card} aria-labelledby="shared-documents-title"><h2 id="shared-documents-title">Shared documents</h2><p>Files operations has shared with your organization for this job.</p>{shares.error ? <div role="alert"><p>Documents are temporarily unavailable.</p><ClientRetry /></div> : shares.data?.length ?
        <ul>{shares.data.map(share => <li key={share.id}><div className={finish.shareRow}><a href={"/api/client/documents/" + share.id}><FileText aria-hidden="true" />{share.display_name}<DownloadSimple aria-hidden="true" /></a><time dateTime={share.shared_at}>{new Date(share.shared_at).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg" })}</time></div></li>)}</ul> : <p className={styles.empty}>No documents have been shared for this job.</p>}
        {!shares.error && (shares.count ?? 0) > (shares.data?.length ?? 0) && <p className={finish.limitNote}>Showing the latest {shares.data?.length} of {shares.count} documents.</p>}
      </section>
      <section className={styles.card}><ContactOperations reference={job.job_number}/></section>
    </div>
  </main>;
}

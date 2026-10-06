import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { getClientScope } from "../../lib/operations/client-portal";
import { clientStatusLabel } from "../../lib/operations/client-workflow";
import { ClientRequestForm } from "./request-form";
import { ClientRetry } from "./ClientRetry";
import styles from "./client.module.css";
import finish from "./client-finish.module.css";

export const metadata = { title: "Client portal | Dynamic Solvents", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ClientPage() {
  const scope = await getClientScope();
  if (!scope) redirect("/login?next=/client");
  const admin = createSupabaseAdminClient();
  const [requests, jobs] = await Promise.all([
    admin.from("client_requests").select("id,reference,status,job_id,created_at", { count: "exact" }).eq("operator_organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).order("created_at", { ascending: false }).limit(100),
    admin.from("operations_jobs").select("id,job_number,status,direction,service_type,customer_reference", { count: "exact" }).eq("organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).neq("status", "draft").order("created_at", { ascending: false }).limit(100),
  ]);
  const linkedIds = [...new Set((requests.data ?? []).filter(request => request.status === "accepted" && request.job_id).map(request => request.job_id))] as string[];
  const linkedJobs = linkedIds.length ? await admin.from("operations_jobs").select("id").eq("organization_id", scope.operatorId)
    .eq("client_organization_id", scope.clientId).neq("status", "draft").in("id", linkedIds) : { data: [], error: null };
  const acceptedIds = new Set((linkedJobs.data ?? []).map(job => job.id));
  return <main className={styles.page}>
    <header className={styles.header}><div className={finish.headerRow}><div><p className={styles.eyebrow}>Client workspace</p><h1>Your work</h1><p>Follow accepted jobs, approved updates and shared documents.</p></div><Link className={finish.primary} href="#new-request">New request<ArrowRight aria-hidden="true" /></Link></div></header>
    <div className={finish.portalColumns}>
      <div className={styles.records + " " + finish.workRecords}>
        <section className={styles.card} aria-labelledby="accepted-work-title"><div className={styles.sectionHead}><h2 id="accepted-work-title">Accepted work</h2>{!jobs.error && <span>{jobs.count ?? 0}</span>}</div>
          {jobs.error ? <div role="alert"><p>Accepted work is temporarily unavailable.</p><ClientRetry /></div> : jobs.data?.length ?
            <ul>{jobs.data.map(job => <li key={job.id}><div className={finish.recordDetail}><Link className={finish.recordLink} href={"/client/jobs/" + job.id}><strong>{job.job_number}</strong><ArrowRight aria-hidden="true" /></Link><small>{job.service_type.replaceAll("_", " ")} · {job.direction.replaceAll("_", " ")}{job.customer_reference ? " · " + job.customer_reference : ""}</small></div><span className={finish.status}>{clientStatusLabel(job.status)}</span></li>)}</ul> :
            <p className={styles.empty}>Your accepted jobs will appear here. Send a request when you are ready to begin.</p>}
          {!jobs.error && (jobs.count ?? 0) > (jobs.data?.length ?? 0) && <p className={finish.limitNote}>Showing the latest {jobs.data?.length} of {jobs.count} jobs.</p>}
        </section>
        <section className={styles.card} aria-labelledby="client-requests-title"><div className={styles.sectionHead}><h2 id="client-requests-title">Your requests</h2>{!requests.error && <span>{requests.count ?? 0}</span>}</div>
          {requests.error ? <div role="alert"><p>Requests are temporarily unavailable.</p><ClientRetry /></div> : requests.data?.length ?
            <ul>{requests.data.map(item => <li key={item.id}><div className={finish.recordDetail}><strong>{item.reference}</strong><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg" })}</time>{item.status === "accepted" && item.job_id && acceptedIds.has(item.job_id) && <Link className={finish.recordLink} href={"/client/jobs/" + item.job_id}>Open accepted job<ArrowRight aria-hidden="true" /></Link>}</div><span className={finish.status}>{clientStatusLabel(item.status)}</span></li>)}</ul> :
            <p className={styles.empty}>No requests yet. Operations reviews every request before accepting work.</p>}
          {linkedJobs.error && <div role="alert"><p>Accepted request links are temporarily unavailable.</p><ClientRetry /></div>}
          {!requests.error && (requests.count ?? 0) > (requests.data?.length ?? 0) && <p className={finish.limitNote}>Showing the latest {requests.data?.length} of {requests.count} requests.</p>}
        </section>
      </div>
      <section className={styles.request + " " + finish.requestPanel}><ClientRequestForm key={scope.userId + ":" + scope.clientId} userId={scope.userId} clientId={scope.clientId} /></section>
    </div>
  </main>;
}

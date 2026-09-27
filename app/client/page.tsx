import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { getClientScope } from "../../lib/operations/client-portal";
import { ClientRequestForm } from "./request-form";
import styles from "./client.module.css";

export const metadata = { title: "Client portal | Dynamic Solvents", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ClientPage() {
  const scope = await getClientScope();
  if (!scope) redirect("/login?next=/client");
  const admin = createSupabaseAdminClient();
  const [requests, jobs] = await Promise.all([
    admin.from("client_requests").select("id,reference,status,created_at").eq("operator_organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).order("created_at", { ascending: false }).limit(100),
    admin.from("operations_jobs").select("id,job_number,status,direction,service_type").eq("organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).neq("status", "draft").order("created_at", { ascending: false }).limit(100),
  ]);
  return <main className={styles.page}>
    <header className={styles.header}><p className={styles.eyebrow}>Client workspace</p><h1>Your work</h1><p>Send a confirmed request and follow accepted jobs and shared updates.</p></header>
    <div className={styles.columns}>
      <section className={styles.request}><p>Requests are reviewed by our operations team before work is accepted.</p><ClientRequestForm /></section>
      <div className={styles.records}>
        <section className={styles.card}><div className={styles.sectionHead}><h2>Your requests</h2><span>{requests.data?.length ?? 0}</span></div>
          {requests.error ? <p role="alert">Requests are temporarily unavailable. Reload this page to try again.</p> : requests.data?.length ?
            <ul>{requests.data.map((item) => <li key={item.id}><strong>{item.reference}</strong><span>{item.status.replaceAll("_", " ")}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("en-ZA")}</time></li>)}</ul> :
            <p className={styles.empty}>No requests yet. Submit a new request when you are ready to begin.</p>}</section>
        <section className={styles.card}><div className={styles.sectionHead}><h2>Accepted work</h2><span>{jobs.data?.length ?? 0}</span></div>
          {jobs.error ? <p role="alert">Work is temporarily unavailable. Reload this page to try again.</p> : jobs.data?.length ?
            <ul>{jobs.data.map((job) => <li key={job.id}><div><Link href={`/client/jobs/${job.id}`}><strong>{job.job_number}</strong></Link><small>{job.direction.replaceAll("_", " ")} · {job.service_type.replaceAll("_", " ")}</small></div><span>{job.status.replaceAll("_", " ")}</span></li>)}</ul> :
            <p className={styles.empty}>No accepted work yet. Accepted jobs will appear here with updates and documents.</p>}</section>
      </div>
    </div>
  </main>;
}

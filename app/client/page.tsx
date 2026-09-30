import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { getClientScope } from "../../lib/operations/client-portal";
import { ClientRequestForm } from "./request-form";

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
  return <main style={{ maxWidth: 900, margin: "4rem auto", padding: "1.5rem", fontFamily: "sans-serif" }}>
    <header><Link href="/">Dynamic Solvents</Link><h1>Client portal</h1><p>Requests are reviewed by our operations team before work is accepted.</p></header>
    <ClientRequestForm />
    <section><h2>Your requests</h2>{requests.error ? <p>Requests are temporarily unavailable.</p> :
      requests.data?.length ? <ul>{requests.data.map((item) => <li key={item.id}>{item.reference} · {item.status} · {new Date(item.created_at).toLocaleDateString()}</li>)}</ul> : <p>No requests yet.</p>}</section>
    <section><h2>Accepted work</h2>{jobs.error ? <p>Work is temporarily unavailable.</p> : jobs.data?.length ?
      <ul>{jobs.data.map((job) => <li key={job.id}><Link href={`/client/jobs/${job.id}`}>{job.job_number}</Link> · {job.direction} · {job.service_type} · {job.status}</li>)}</ul> : <p>No accepted work yet.</p>}</section>
    <form action="/api/auth/logout" method="post"><button type="submit">Log out</button></form>
  </main>;
}

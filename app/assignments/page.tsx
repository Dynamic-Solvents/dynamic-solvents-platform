import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { AssignmentList } from "./AssignmentList";

export const metadata = { title: "My assigned movements", robots: { index: false, follow: false } };

export default async function AssignmentsPage() {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) redirect("/login");
  const admin = createSupabaseAdminClient();
  const memberships = await admin.from("organization_memberships").select("id")
    .eq("user_id", user.id).eq("is_active", true).in("role", ["driver", "subcontractor"]).limit(1);
  if (memberships.error || !memberships.data?.length) redirect("/login/continue");
  const result = await admin.rpc("list_external_assignments", { p_user: user.id });
  if (result.error) throw new Error("Assignments are temporarily unavailable.");
  return <main style={{ maxWidth: 760, margin: "4rem auto", padding: "0 1.5rem" }}>
    <h1>My assigned movements</h1>
    <p>Signed in as {user.email}. Select a movement to report progress and upload proof.</p>
    <AssignmentList assignments={Array.isArray(result.data) ? result.data : []} />
    <p><Link href="/settings">Account settings</Link></p>
    <form action="/api/auth/logout" method="post"><button type="submit">Sign out</button></form>
  </main>;
}

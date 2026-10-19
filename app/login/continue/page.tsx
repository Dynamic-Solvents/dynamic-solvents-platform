import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getClientScope } from "../../../lib/operations/client-portal";
import { getPreMfaStaffMembership } from "../../../lib/supabase/auth";
import { requiresStaffMfa } from "../../../lib/account-security/policy";
import { workspaceDestination } from "../../../lib/profile/destination";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { AuthPageShell } from "../AuthPageShell";
import styles from "../login.module.css";

export const metadata: Metadata = { title: "Workspace access", robots: { index: false, follow: false } };

export default async function ContinuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  const requested = params.next;
  const preferClient = typeof requested === "string" && (requested.startsWith("/client") || requested === "/notifications/client");
  if (preferClient && await getClientScope()) redirect(workspaceDestination("client", "client", requested));
  const staff = await getPreMfaStaffMembership();
  if (staff) {
    const next = workspaceDestination("staff", staff.membership.role, requested);
    if (requiresStaffMfa(staff.membership.role)) {
      const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error || data?.currentLevel !== "aal2") redirect(`/account-security?next=${encodeURIComponent(next)}&intent=signin`);
    }
    redirect(next);
  }
  if (await getClientScope()) redirect(workspaceDestination("client", "client", requested));
  const external = await createSupabaseAdminClient().from("organization_memberships").select("id")
    .eq("user_id", user.id).eq("is_active", true).eq("role", "driver").limit(1);
  if (!external.error && external.data?.length) redirect(workspaceDestination("driver", "driver", requested));

  return <AuthPageShell title="Access is being checked." intro="Your account is ready, but there is no active workspace assignment for this email yet.">
    <div className={styles.accountEmail}><span>Signed in as</span><strong>{user.email}</strong></div>
    <p className={styles.accessNote}>Ask your Dynamic Solvents contact to confirm your invitation or membership, then check again.</p>
    <div className={styles.pendingActions}><Link className={styles.supportLink} href="/login/continue">Check access again</Link><form action="/api/auth/logout" method="post"><button className={styles.recoveryButton} type="submit">Sign out</button></form></div>
  </AuthPageShell>;
}

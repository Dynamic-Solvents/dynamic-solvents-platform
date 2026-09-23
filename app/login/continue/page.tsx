import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getClientScope } from "../../../lib/operations/client-portal";
import { getStaffMembership } from "../../../lib/supabase/auth";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { AuthPageShell } from "../AuthPageShell";
import styles from "../login.module.css";

export const metadata: Metadata = { title: "Workspace access", robots: { index: false, follow: false } };

export default async function ContinuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  const preferClient = params.next === "/client";
  if (preferClient && await getClientScope()) redirect("/client");
  if (await getStaffMembership()) redirect("/operations");
  if (await getClientScope()) redirect("/client");

  return <AuthPageShell title="Access is being checked." intro="Your account is ready, but there is no active workspace assignment for this email yet.">
    <div className={styles.accountEmail}><span>Signed in as</span><strong>{user.email}</strong></div>
    <p className={styles.accessNote}>Ask your Dynamic Solvents contact to confirm your invitation or membership, then check again.</p>
    <div className={styles.pendingActions}><Link className={styles.supportLink} href="/login/continue">Check access again</Link><form action="/api/auth/logout" method="post"><button className={styles.recoveryButton} type="submit">Sign out</button></form></div>
  </AuthPageShell>;
}

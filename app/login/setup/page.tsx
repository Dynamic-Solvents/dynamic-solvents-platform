import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { AccountPasswordForm } from "../AccountPasswordForm";
import { AuthPageShell } from "../AuthPageShell";
import styles from "../login.module.css";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false, follow: false } };

export default async function AccountSetupPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) redirect("/login?error=invite");
  return <AuthPageShell title="Set up your account." intro="Your email is verified. Add your name and create a password to enter your workspace.">
    <AccountPasswordForm mode="setup" email={user.email} />
    <p className={styles.accessNote}>Your workspace access is linked to this invitation.</p>
  </AuthPageShell>;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { parseAccountName } from "../../../lib/supabase/auth-input";
import { AccountPasswordForm } from "../AccountPasswordForm";
import { AuthPageShell } from "../AuthPageShell";
import styles from "../login.module.css";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) redirect("/login?error=recovery");
  const needsName = !parseAccountName(user.user_metadata?.full_name);
  if (needsName) return <AuthPageShell title="Finish setting up your account." intro="Your email is verified. Add your name and create a password to enter your workspace.">
    <AccountPasswordForm mode="setup" email={user.email} />
    <p className={styles.accessNote}>Your workspace access is linked to an active invitation or membership.</p>
  </AuthPageShell>;
  return <AuthPageShell title="Choose a new password." intro="Your email is verified. Save a new password to continue to your workspace.">
    <AccountPasswordForm mode="reset" email={user.email} />
    <p className={styles.accessNote}>This password will replace the one you used before.</p>
  </AuthPageShell>;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { AccountPasswordForm } from "../AccountPasswordForm";
import { AuthPageShell } from "../AuthPageShell";
import styles from "../login.module.css";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) redirect("/login?error=recovery");
  return <AuthPageShell title="Choose a new password." intro="Your email is verified. Save a new password to continue to your workspace.">
    <AccountPasswordForm mode="reset" email={user.email} />
    <p className={styles.accessNote}>This password will replace the one you used before.</p>
  </AuthPageShell>;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { parseAccountName } from "../../../lib/supabase/auth-input";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  // Only a verified session from a recovery or invitation link can use this form.
  if (!user?.email || !user.email_confirmed_at) redirect("/login?error=recovery");
  // An invited account without a name still needs setting up; anyone else is replacing a password.
  return <ResetForm mode={parseAccountName(user.user_metadata?.full_name) ? "reset" : "setup"} email={user.email} />;
}

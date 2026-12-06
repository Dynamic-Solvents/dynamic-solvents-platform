import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { ResetForm } from "../reset/ResetForm";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false, follow: false } };

export default async function AccountSetupPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) redirect("/login?error=invite");
  return <ResetForm mode="setup" email={user.email} />;
}

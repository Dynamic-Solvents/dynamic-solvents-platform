import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pendingStaffInvitation } from "../../../lib/supabase/reset-context";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email) redirect("/login/forgot?expired=1");
  const invite = await pendingStaffInvitation(user.id);
  return <ResetForm email={user.email}
    invite={invite && { roleLabel: invite.roleLabel, invitedBy: invite.invitedBy, needsTwoStep: invite.needsTwoStep }} />;
}

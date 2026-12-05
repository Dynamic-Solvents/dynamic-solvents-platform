import type { Metadata } from "next";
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
  // Only a session created from a reset or invitation link can use this form. Without one the form sends the
  // visitor to the expired-link page; that happens in the browser so the "Password updated" state survives the
  // server re-render that follows the global sign-out.
  const invite = user ? await pendingStaffInvitation(user.id) : null;
  return <ResetForm email={user?.email ?? null}
    invite={invite && { roleLabel: invite.roleLabel, invitedBy: invite.invitedBy, needsTwoStep: invite.needsTwoStep }} />;
}

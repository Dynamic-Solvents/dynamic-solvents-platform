import type { Metadata } from "next";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { getClientScope } from "../../../lib/operations/client-portal";
import { AcceptInvitation, NoInvitation, OpenInvitation } from "./InvitationScreens";

export const metadata: Metadata = { title: "Client portal invitation", robots: { index: false, follow: false } };

export default async function PortalInvitation() {
  const db = await createSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  // Not signed in yet: the one-time token is in the URL fragment, read in the browser only.
  if (!user) return <OpenInvitation />;
  const [scope, invitations] = await Promise.all([getClientScope(db),
    db.from("wp8_my_client_invites").select("id,display_name,role").order("display_name").limit(100)]);
  const invite = invitations.error ? undefined : invitations.data?.[0];
  if (invite && user.email) return <AcceptInvitation invite={invite} email={user.email} />;
  return <NoInvitation signedIn hasPortal={Boolean(scope)} />;
}

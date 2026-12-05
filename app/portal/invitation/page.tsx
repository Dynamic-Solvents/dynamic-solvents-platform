import Link from "next/link";
import { Block } from "../../ds";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { getClientScope } from "../../../lib/operations/client-portal";
import { acceptInvite, verifyInviteLink } from "../actions";
import { InvitationButton } from "../forms";
import { clientRole, PortalFrame } from "../surfaces";

export default async function PortalInvitation() {
  const db = await createSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  const [scope, invitations] = user ? await Promise.all([getClientScope(db),
    db.from("wp8_my_client_invites").select("id,display_name,role").order("display_name").limit(100)]) : [null, null];
  return <PortalFrame><h1>Client portal access</h1><Block title="Open a company invitation">
    <InvitationButton action={verifyInviteLink} label="Verify this email invitation" />
    {!user ? <p><Link className="wp8-link" href="/login?next=/portal/invitation">Sign in with the invited email</Link> if you already have an account.</p> : null}
    {invitations?.error ? <p>Invitations are temporarily unavailable.</p> : invitations?.data?.map((invite) =>
      <section key={invite.id}><h3>{invite.display_name}</h3><p>{clientRole(invite.role)}</p>
        <InvitationButton action={acceptInvite} id={invite.id} label="Accept invitation" /></section>)}
    {scope ? <p><Link className="wp8-link" href="/portal">Go to My shipments</Link></p> :
      <p>If your invitation expired or is missing, contact your company administrator.</p>}
    {user && <form action="/api/auth/logout" method="post"><button className="ds-button" data-variant="secondary">Sign out</button></form>}
  </Block></PortalFrame>;
}

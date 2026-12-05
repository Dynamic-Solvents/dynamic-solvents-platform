import { redirect } from "next/navigation";
import { portalContext } from "../../../lib/client/data";
import { inviteTeamMember } from "../actions";
import { TeamScreen } from "../surfaces";

export default async function PortalTeam() {
  const context = await portalContext();
  if (!context) redirect("/portal/invitation");
  if (context.scope.role !== "client_admin") redirect("/portal");
  const { db, scope } = context;
  const [members, invites] = await Promise.all([
    db.from("wp8_client_team").select("id,email,role").eq("client_organization_id", scope.clientId).order("email").limit(100),
    db.from("wp8_client_team_invites").select("id,email,role,status,delivery_state").eq("client_organization_id", scope.clientId).order("email").limit(100),
  ]);
  return <TeamScreen identity={scope} action={inviteTeamMember} members={members.data ?? []} invites={invites.data ?? []}
    unavailable={Boolean(members.error || invites.error)} />;
}

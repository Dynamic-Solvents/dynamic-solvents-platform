import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import type { StaffIdentity } from "../../../lib/supabase/auth";
import { isStaffRole } from "../../../lib/domain/roles";
import { ACCESS_ACTIONS, memberStatus, type AccessEvent, type PeopleSnapshot } from "./model";

export async function loadPeople(identity: StaffIdentity): Promise<PeopleSnapshot> {
  const org = identity.membership.organization_id;
  const client = await createSupabaseServerClient();
  // The caller has already proved Admin+AAL2. Only invites use service role;
  // they contain email addresses and are not readable by authenticated directly.
  const admin = createSupabaseAdminClient();
  const [members, invites, latest, lastActions] = await Promise.all([
    client.from("organization_memberships").select("id,user_id,display_name,role,is_active")
      .eq("organization_id", org).order("display_name").order("id").range(0, 999),
    admin.from("staff_invitations").select("invited_user_id,canonical_email,status,expires_at")
      .eq("organization_id", org).range(0, 999),
    client.from("audit_events").select("event_type,entity_id,occurred_at").eq("organization_id", org)
      .eq("entity_type", "organization_membership").in("event_type", Object.keys(ACCESS_ACTIONS))
      .order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(12),
    client.rpc("read_staff_last_actions", { p_organization: org }),
  ]);
  if (members.error || invites.error || latest.error || lastActions.error) throw new Error("People query failed");
  if (members.data.length >= 1000 || invites.data.length >= 1000) throw new Error("People roster exceeds the current page limit");
  const byUser = new Map(invites.data.map(row => [row.invited_user_id, row]));
  const asEvent = (row: { event_type: string; entity_id: string; occurred_at: string }): AccessEvent =>
    ({ kind: row.event_type, memberId: row.entity_id, at: row.occurred_at });
  const byMember = new Map((lastActions.data as Parameters<typeof asEvent>[0][]).map(row => [row.entity_id, asEvent(row)]));
  const rows = members.data.map(row => {
    if (!isStaffRole(row.role)) throw new Error("Unexpected membership role");
    const invite = byUser.get(row.user_id);
    return { id: row.id, name: row.display_name, email: invite?.canonical_email ?? "",
      role: row.role, status: memberStatus(row.is_active, invite), lastAction: byMember.get(row.id) };
  });
  return { members: rows, recent: latest.data.map(asEvent) };
}

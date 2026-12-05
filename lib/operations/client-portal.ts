import { createSupabaseServerClient } from "../supabase/server";
import { uuid } from "../client/request";

export type ClientScope = { userId: string; operatorId: string; clientId: string; role: string; displayName: string };

export async function getClientScope(client?: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<ClientScope | null> {
  const session = client ?? await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return null;
  const { data: member } = await session.from("wp8_client_identity")
    .select("operator_organization_id,client_organization_id,role,display_name")
    .order("client_organization_id").limit(1).maybeSingle();
  return member ? { userId: user.id, operatorId: member.operator_organization_id, clientId: member.client_organization_id,
    role: member.role, displayName: member.display_name } : null;
}

export function validUuid(value: unknown): value is string {
  return typeof value === "string" && uuid.test(value);
}

import { cookies } from "next/headers";
import { createSupabaseServerClient } from "../supabase/server";
import { getStaffMembership } from "../supabase/auth";
import { validAccessId } from "./input";

export const EXTERNAL_SELECTION_COOKIE = "ds_external_assignment";

export async function getExternalManager() {
  const actor = await getStaffMembership();
  return actor && ["administrator", "director_manager", "portal_admin"].includes(actor.membership.role) ? actor : null;
}

export async function selectedExternalAccountHash(): Promise<string | null> {
  const selection = (await cookies()).get(EXTERNAL_SELECTION_COOKIE)?.value;
  if (!validAccessId(selection)) return null;
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  return user ? `account:${user.id}:${selection}` : null;
}

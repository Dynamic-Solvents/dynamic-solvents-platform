import { redirect } from "next/navigation";
import { requireStaffMembership } from "../supabase/auth";
import { getWorkspaceIdentity } from "./server";

export async function staffWorkspace(path: string, roles?: readonly string[]) {
  const actor = await requireStaffMembership(path);
  if (roles && !roles.includes(actor.membership.role)) redirect("/operations");
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) redirect("/login?error=unauthorised");
  return { actor, identity };
}

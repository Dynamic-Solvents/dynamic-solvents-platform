"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { portalContext, submitRequest } from "../../lib/client/data";
import { parseRequest, uuid } from "../../lib/client/request";
import { deliverTeamInvite } from "../../lib/client/team-delivery";
import { createSupabaseServerClient } from "../../lib/supabase/server";

export type FormResult = { message: string; success?: boolean };
export async function saveRequest(_previous: FormResult, form: FormData): Promise<FormResult> {
  const context = await portalContext();
  if (context?.scope.role !== "client_admin") return { message: "Only a client admin can send requests." };
  const parsed = parseRequest((key) => form.get(key));
  if (!parsed) return { message: "Check the required fields and make sure the deadline matches the dates entered." };
  const { data, error } = await submitRequest(context, parsed);
  if (error || !data) return { message: "The request was not saved. Check the shipment and request details before retrying." };
  revalidatePath("/portal");
  return { success: true, message: `Request ${data.reference} saved. Our operations team will review it. No shipment has been booked yet.` };
}

export async function inviteTeamMember(_previous: FormResult, form: FormData): Promise<FormResult> {
  const context = await portalContext();
  if (context?.scope.role !== "client_admin") return { message: "Only a client admin can invite team members." };
  const email = String(form.get("email") ?? "").trim().toLowerCase(), role = form.get("role");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (role !== "client_admin" && role !== "client_viewer"))
    return { message: "Enter a work email and choose a client role." };
  const { data: id, error } = await context.db.rpc("reserve_client_team_invite", { p_client: context.scope.clientId, p_email: email, p_role: role });
  if (error || !id) return { message: "This invitation could not be saved. Check for an existing membership or pending invitation." };
  const status = await deliverTeamInvite(id).catch(() => "queued");
  revalidatePath("/portal/team");
  return { success: true, message: status === "sent" ? "Invitation sent." : "Invitation saved. Email delivery is not confirmed. Check its status below." };
}

export async function verifyInviteLink(_previous: FormResult, form: FormData): Promise<FormResult> {
  const token = form.get("token");
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{32,256}$/.test(token)) return { message: "Open the invitation link again." };
  const db = await createSupabaseServerClient();
  const { error } = await db.auth.verifyOtp({ token_hash: token, type: "magiclink" });
  if (error) return { message: "This link is no longer valid. Sign in with the invited email or contact your company admin." };
  redirect("/portal/invitation");
}

export async function acceptInvite(_previous: FormResult, form: FormData): Promise<FormResult> {
  const id = form.get("invite");
  if (typeof id !== "string" || !uuid.test(id)) return { message: "This invitation is unavailable." };
  const db = await createSupabaseServerClient();
  const password = form.get("password"), confirmation = form.get("confirmation");
  if (password || confirmation) {
    if (typeof password !== "string" || password.length < 12 || password.length > 128 || password !== confirmation)
      return { message: "Use matching passwords of at least 12 characters, or leave both blank." };
    // Only the authenticated, email-verified invitee may set their own password.
    const pending = await db.from("wp8_my_client_invites").select("id").eq("id", id).maybeSingle();
    if (pending.error || !pending.data) return { message: "This invitation is unavailable." };
    const updated = await db.auth.updateUser({ password });
    if (updated.error) return { message: "Your password was not saved. Try another password or leave both fields blank." };
  }
  const { error } = await db.rpc("accept_client_team_invite", { p_id: id });
  if (error) return { message: password ? "Your password was saved, but team access was not activated. Contact your company admin." :
    "This invitation is unavailable. Check that you signed in with the invited email." };
  redirect("/portal");
}

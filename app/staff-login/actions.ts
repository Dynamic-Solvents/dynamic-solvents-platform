"use server";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { isPortalAdminRole, PRIVILEGED_PORTAL_ROLES } from "../../lib/supabase/admin-access";
import { pendingStaffInvitation } from "../../lib/supabase/reset-context";
import { safePostAuthRedirect, staffHomePath } from "../../lib/supabase/safe-redirect";
import { createSupabaseServerClient } from "../../lib/supabase/server";

export type AuthActionState = { message?: string; title?: string };
export type ResetRequestState = { message?: string; sent?: boolean; email?: string; sentAt?: number };
export type UpdatePasswordState = { message?: string; done?: boolean; email?: string };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function emailFrom(formData: FormData) {
  const value = formData.get("email");
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function login(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailFrom(formData);
  const password = formData.get("password");
  if (!EMAIL.test(email) || email.length > 254 || typeof password !== "string" || password.length < 8 || password.length > 128)
    return { title: "That email and password don’t match.", message: "Check both and try again. Too many tries will pause sign-in for a few minutes." };

  const client = await createSupabaseServerClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error?.status === 429)
    return { title: "Sign-in is paused for a few minutes.", message: "There were too many attempts. Wait a little, then try again, or reset your password." };
  if (error)
    return { title: "That email and password don’t match.", message: "Check both and try again. Too many tries will pause sign-in for a few minutes." };

  const { data: { user } } = await client.auth.getUser();
  if (user) {
    const { data: membership } = await client.from("organization_memberships").select("role")
      .eq("user_id", user.id).eq("is_active", true)
      .in("role", PRIVILEGED_PORTAL_ROLES).limit(1).maybeSingle();
    if (membership && isPortalAdminRole(membership.role)) {
      const { data: assurance } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance?.currentLevel !== "aal2") redirect("/login/mfa");
    }
  }

  const requested = formData.get("next");
  redirect(safePostAuthRedirect(requested, process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"));
}

/** Always answers the same way for a well-formed address, so the page never reveals whether an account exists. */
export async function requestPasswordReset(_state: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const email = emailFrom(formData);
  if (!EMAIL.test(email) || email.length > 254) return { message: "Enter the email address on your account." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { message: "Password recovery is temporarily unavailable. Contact your administrator." };
  const client = await createSupabaseServerClient();
  // Errors (unknown address, rate limit) are deliberately not shown.
  await client.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl}/auth/callback?next=/login/reset` });
  return { sent: true, email, sentAt: Date.now() };
}

export async function updatePassword(_state: UpdatePasswordState, formData: FormData): Promise<UpdatePasswordState> {
  const password = formData.get("password");
  const confirmation = formData.get("confirmation");
  if (typeof password !== "string" || password.length < 12 || password.length > 128)
    return { message: "Use a password of at least 12 characters." };
  if (password !== confirmation) return { message: "The two passwords don’t match." };

  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email) redirect("/login/forgot?expired=1");
  const invitation = await pendingStaffInvitation(user.id);

  const { error } = await client.auth.updateUser({ password });
  if (error?.code === "same_password") return { message: "Choose a password you haven’t used for this account before." };
  if (error?.code === "weak_password") return { message: "That password is too easy to guess. Try a longer phrase." };
  if (error) redirect("/login/forgot?expired=1");

  if (invitation) {
    const { error: activationError } = await createSupabaseAdminClient().rpc("accept_staff_invitation", {
      p_user: user.id, p_email: user.email,
    });
    if (activationError) return { message: "Your password was saved, but access setup needs administrator review." };
    redirect(invitation.needsTwoStep ? "/login/mfa" : staffHomePath());
  }

  // Recovery: end every session, including this one, so the new password is used everywhere.
  await client.auth.signOut({ scope: "global" });
  return { done: true, email: user.email };
}

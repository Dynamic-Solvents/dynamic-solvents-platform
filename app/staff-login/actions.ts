"use server";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { isPortalAdminRole } from "../../lib/supabase/admin-access";
import { safePostAuthRedirect } from "../../lib/supabase/safe-redirect";
import { createSupabaseServerClient } from "../../lib/supabase/server";

export type AuthActionState = { message?: string };

function emailFrom(formData: FormData) {
  const value = formData.get("email");
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function login(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailFrom(formData);
  const password = formData.get("password");
  if (!email || typeof password !== "string" || password.length < 8 || password.length > 128)
    return { message: "Enter a valid email and password." };

  const client = await createSupabaseServerClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { message: "The email or password is incorrect, or the account is unavailable." };

  const { data: { user } } = await client.auth.getUser();
  if (user) {
    const { data: membership } = await client.from("organization_memberships").select("role")
      .eq("user_id", user.id).eq("is_active", true)
      .in("role", ["portal_admin", "administrator", "director_manager"]).limit(1).maybeSingle();
    if (membership && isPortalAdminRole(membership.role)) {
      const { data: assurance } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance?.currentLevel !== "aal2") redirect("/login/mfa");
    }
  }

  const requested = formData.get("next");
  redirect(safePostAuthRedirect(requested, process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"));
}

export async function requestPasswordReset(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailFrom(formData);
  if (email) {
    const client = await createSupabaseServerClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (!siteUrl) return { message: "Password recovery is temporarily unavailable. Please contact a portal administrator." };
    await client.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl}/auth/callback?next=/login/reset` });
  }
  return { message: "If that address is eligible, password recovery instructions will arrive by email." };
}

export async function updatePassword(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const password = formData.get("password");
  const confirmation = formData.get("confirmation");
  if (typeof password !== "string" || password.length < 12 || password.length > 128 || password !== confirmation)
    return { message: "Use a matching password of at least 12 characters." };
  const client = await createSupabaseServerClient();
  const { error } = await client.auth.updateUser({ password });
  if (error) return { message: "The recovery session is invalid or expired. Request a new recovery email." };
  const { data: { user } } = await client.auth.getUser();
  if (user?.email) {
    const { error: activationError } = await createSupabaseAdminClient().rpc("accept_staff_invitation", {
      p_user: user.id, p_email: user.email,
    });
    if (activationError) return { message: "Your password was saved, but access setup needs administrator review." };
  }
  redirect("/operations");
}

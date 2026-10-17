"use server";

import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { parseAccountName, parseNewPassword } from "../../lib/supabase/auth-input";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { getSupabasePublicConfig } from "../../lib/supabase/env";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { safePublicReturnPath, safeWorkspaceReturnPath } from "../../lib/account-security/policy";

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

  const next = safeWorkspaceReturnPath(formData.get("next"));
  const returnTo = safePublicReturnPath(formData.get("from"));
  redirect(`/login/continue?next=${encodeURIComponent(next)}&from=${encodeURIComponent(returnTo)}`);
}

export async function requestPasswordReset(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailFrom(formData);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { message: "Enter a valid account email address." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { message: "Password recovery is temporarily unavailable. Please contact a portal administrator." };
  try {
    const { url, publishableKey } = getSupabasePublicConfig();
    // Implicit recovery links work when the email opens on a different browser or device.
    const client = createClient(url, publishableKey, {
      auth: { flowType: "implicit", autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: new URL("/login", siteUrl).toString() });
    if (error) return { message: "We could not send the recovery email right now. Please try again shortly." };
  } catch {
    return { message: "Password recovery is temporarily unavailable. Please try again shortly." };
  }
  return { message: "If that address is eligible, password recovery instructions will arrive by email." };
}

export async function updatePassword(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const password = parseNewPassword(formData.get("password"), formData.get("confirmation"));
  if (!password)
    return { message: "Use a matching password of at least 12 characters." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at)
    return { message: "This recovery session is invalid or expired. Request a new recovery email." };
  const { error } = await client.auth.updateUser({ password });
  if (error) return { message: "We could not save that password. Try a stronger password or request a new recovery email." };
  redirect("/login/continue");
}

export async function setupAccount(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const name = parseAccountName(formData.get("name"));
  const password = parseNewPassword(formData.get("password"), formData.get("confirmation"));
  if (!name) return { message: "Enter your full name (2–160 characters)." };
  if (!password) return { message: "Use a matching password of at least 12 characters." };

  let passwordSaved = false;
  try {
    const client = await createSupabaseServerClient({ requireCookieWrites: true });
    const { data: { user } } = await client.auth.getUser();
    if (!user?.email || !user.email_confirmed_at)
      return { message: "This email session is invalid or expired. Request a new email link." };

    const { error } = await client.auth.updateUser({ password, data: { full_name: name } });
    if (error) return { message: "We could not save your password. Please try again or request a new invitation." };

    passwordSaved = true;
    const admin = createSupabaseAdminClient();
    const { error: externalError } = await admin.rpc("accept_external_invitation", { p_user: user.id, p_email: user.email });
    if (externalError) return { message: "Your password was saved, but assignment access could not be activated. Please try again or contact an administrator." };
    const { error: invitationError } = await admin.rpc("accept_staff_invitation", { p_user: user.id, p_email: user.email });
    if (invitationError) return { message: "Your password was saved, but workspace access could not be activated. Please try again or contact an administrator." };
    const { error: clientInvitationError } = await client.rpc("accept_client_invitation");
    if (clientInvitationError) return { message: "Your password was saved, but client access could not be confirmed. Try again or contact an administrator." };
    const { error: nameError } = await admin.from("organization_memberships")
      .update({ display_name: name }).eq("user_id", user.id).eq("is_active", true);
    if (nameError) return { message: "Workspace access was activated, but your name could not be saved. Please try again." };
  } catch {
    return { message: passwordSaved ? "Your password was saved. We could not confirm workspace access; try again or contact an administrator." : "The connection failed. Your entries are still here; try again." };
  }
  redirect("/login/continue");
}

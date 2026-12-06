"use server";

import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { parseAccountName, parseNewPassword } from "../../lib/supabase/auth-input";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { getSupabasePublicConfig } from "../../lib/supabase/env";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { safeWorkspaceReturnPath } from "../../lib/account-security/policy";

export type AuthActionState = { message?: string; title?: string };
export type ResetRequestState = { message?: string; sent?: boolean; email?: string; sentAt?: number };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIGN_IN_FAILED = { title: "That email and password don’t match.", message: "Check both and try again. Too many tries will pause sign-in for a few minutes." };

function emailFrom(formData: FormData) {
  const value = formData.get("email");
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function login(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const email = emailFrom(formData);
  const password = formData.get("password");
  if (!email || typeof password !== "string" || password.length < 8 || password.length > 128)
    return SIGN_IN_FAILED;

  const client = await createSupabaseServerClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error?.status === 429)
    return { title: "Sign-in is paused for a few minutes.", message: "There were too many attempts. Wait a little, then try again, or reset your password." };
  if (error) return SIGN_IN_FAILED;

  // /login/continue picks the workspace for the account and asks privileged roles for their authenticator code.
  const requested = formData.get("next");
  const next = typeof requested === "string" && requested ? safeWorkspaceReturnPath(requested) : null;
  redirect(next ? `/login/continue?next=${encodeURIComponent(next)}` : "/login/continue");
}

export async function requestPasswordReset(_state: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const email = emailFrom(formData);
  if (!email || email.length > 254 || !EMAIL.test(email))
    return { message: "Enter the email address on your account." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { message: "Password recovery is temporarily unavailable. Contact your administrator." };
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
  return { sent: true, email, sentAt: Date.now() };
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
  if (error?.code === "same_password") return { message: "Choose a password you haven’t used for this account before." };
  if (error?.code === "weak_password") return { message: "That password is too easy to guess. Try a longer phrase." };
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

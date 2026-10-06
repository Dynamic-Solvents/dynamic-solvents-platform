"use server";

import { createSupabaseServerClient } from "../../lib/supabase/server";
import { getPreMfaStaffMembership } from "../../lib/supabase/auth";
import { parseNewEmail, parseTotpCode, requiresStaffMfa } from "../../lib/account-security/policy";

export type SecurityActionState = { message?: string; success?: boolean; enrollment?: { id: string; qr: string; secret: string } };

function factorId(value: FormDataEntryValue | null): string | null {
  return typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value) ? value : null;
}

export async function beginTotpEnrollment(): Promise<SecurityActionState> {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { message: "Sign in again to manage account security." };
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError || !factors) return { message: "Authenticator status is unavailable. Please try again." };
  if (factors.totp.length) {
    const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || data?.currentLevel !== "aal2") return { message: "Confirm your existing authenticator before adding another." };
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp" });
  if (error || !data || data.type !== "totp") return { message: "Could not start authenticator setup. Please try again." };
  return { enrollment: { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
}

export async function verifyTotpEnrollment(_state: SecurityActionState, formData: FormData): Promise<SecurityActionState> {
  const id = factorId(formData.get("factorId"));
  const code = parseTotpCode(formData.get("code"));
  if (!id || !code) return { message: "Enter the six digit code from your authenticator." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { message: "Sign in again to manage account security." };
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError || !factors?.all.some(factor => factor.id === id && factor.factor_type === "totp" && factor.status === "unverified"))
    return { message: "This setup has expired. Start again." };
  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId: id });
  if (challengeError || !challenge) return { message: "Could not check the code. Please try again." };
  const { error } = await client.auth.mfa.verify({ factorId: id, challengeId: challenge.id, code });
  return error ? { message: "That code was not accepted. Check your authenticator clock and try again." } : { success: true, message: "Authenticator enabled." };
}

export async function verifyTotpChallenge(_state: SecurityActionState, formData: FormData): Promise<SecurityActionState> {
  const id = factorId(formData.get("factorId"));
  const code = parseTotpCode(formData.get("code"));
  if (!id || !code) return { message: "Enter the six digit code from your authenticator." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { message: "Sign in again to continue." };
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError || !factors?.totp.some(factor => factor.id === id)) return { message: "Authenticator unavailable. Please try again." };
  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId: id });
  if (challengeError || !challenge) return { message: "Could not start verification. Please try again." };
  const { error } = await client.auth.mfa.verify({ factorId: id, challengeId: challenge.id, code });
  return error ? { message: "That code was not accepted. Try the latest code." } : { success: true, message: "Authenticator confirmed." };
}

export async function removeTotpFactor(_state: SecurityActionState, formData: FormData): Promise<SecurityActionState> {
  const id = factorId(formData.get("factorId"));
  if (!id) return { message: "Select an authenticator to remove." };
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { message: "Sign in again to manage account security." };
  const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || assurance?.currentLevel !== "aal2") return { message: "Confirm your authenticator before removing one." };
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError || !factors?.totp.some(factor => factor.id === id)) return { message: "Authenticator unavailable. Please try again." };
  const staff = await getPreMfaStaffMembership();
  if (staff && requiresStaffMfa(staff.membership.role) && factors.totp.length <= 1)
    return { message: "This role requires an authenticator. Add and confirm a replacement before removing this one." };
  const { error } = await client.auth.mfa.unenroll({ factorId: id });
  if (error) return { message: "Could not remove the authenticator. Please try again." };
  await client.auth.refreshSession();
  return { success: true, message: "Authenticator removed." };
}

export async function requestEmailChange(_state: SecurityActionState, formData: FormData): Promise<SecurityActionState> {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email || !user.email_confirmed_at) return { message: "Sign in with a verified email to change it." };
  const email = parseNewEmail(formData.get("email"), user.email);
  if (!email) return { message: "Enter a different, valid email address." };
  const staff = await getPreMfaStaffMembership();
  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (listError || assuranceError || !factors || !assurance) return { message: "Account security status is unavailable. Please try again." };
  if ((factors.totp.length > 0 || (staff && requiresStaffMfa(staff.membership.role))) && assurance.currentLevel !== "aal2")
    return { message: "Confirm your authenticator before changing your email." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { message: "Email changes are temporarily unavailable. Contact an administrator." };
  let emailRedirectTo: string;
  try { emailRedirectTo = new URL("/auth/callback?next=/account-security", siteUrl).toString(); }
  catch { return { message: "Email changes are temporarily unavailable. Contact an administrator." }; }
  const { error } = await client.auth.updateUser({ email }, { emailRedirectTo });
  return error
    ? { message: "Could not request the email change. Check the address or try again later." }
    : { success: true, message: "Check your current and new inboxes for confirmation links. Your email stays unchanged until the required confirmations are complete." };
}

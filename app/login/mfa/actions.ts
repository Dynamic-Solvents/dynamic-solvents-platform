"use server";

import { redirect } from "next/navigation";
import { isPortalAdminRole } from "../../../lib/supabase/admin-access";
import { getStaffMembership } from "../../../lib/supabase/auth";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { staffHomePath } from "../../../lib/supabase/safe-redirect";

export type MfaState = { message?: string; factorId?: string; qrCode?: string; secret?: string };

export async function beginMfa(_state: MfaState): Promise<MfaState> {
  void _state;
  const identity = await getStaffMembership();
  if (!identity || !isPortalAdminRole(identity.membership.role)) return { message: "Two-step sign-in is only needed for admins and directors." };
  const client = await createSupabaseServerClient();
  const factors = await client.auth.mfa.listFactors();
  if (factors.error || factors.data.totp.length > 0) return { message: "Use the code from your existing authenticator." };
  // A setup that was started but never confirmed blocks a fresh one, so clear it first.
  for (const factor of factors.data.all) {
    if (factor.factor_type === "totp" && factor.status === "unverified") await client.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "Dynamic Solvents" });
  if (error || !data) return { message: "Authenticator setup is unavailable right now. Refresh the page to try again." };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyMfa(_state: MfaState, formData: FormData): Promise<MfaState> {
  const identity = await getStaffMembership();
  if (!identity || !isPortalAdminRole(identity.membership.role)) return { message: "Two-step sign-in is only needed for admins and directors." };
  const factorId = formData.get("factorId");
  const code = formData.get("code");
  if (typeof factorId !== "string" || typeof code !== "string" || !/^\d{6}$/.test(code))
    return { message: "Enter all 6 digits from your authenticator app." };
  const client = await createSupabaseServerClient();
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { message: "That code didn’t work. Codes change every 30 seconds, so enter the newest one." };
  redirect(staffHomePath());
}

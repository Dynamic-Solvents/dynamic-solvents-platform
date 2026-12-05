import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isPortalAdminRole } from "../../../lib/supabase/admin-access";
import { getStaffMembership } from "../../../lib/supabase/auth";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { staffHomePath } from "../../../lib/supabase/safe-redirect";
import { MfaForm } from "./MfaForm";

export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false, follow: false } };

export default async function MfaPage() {
  const identity = await getStaffMembership();
  if (!identity || !isPortalAdminRole(identity.membership.role)) redirect("/login");
  const client = await createSupabaseServerClient();
  const { data: assurance } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance?.currentLevel === "aal2") redirect(staffHomePath());
  const { data } = await client.auth.mfa.listFactors();
  return <MfaForm existingFactorId={data?.totp[0]?.id} />;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { getPreMfaStaffMembership } from "../../lib/supabase/auth";
import { requiresStaffMfa, safeSecurityReturnPath } from "../../lib/account-security/policy";
import { AuthPageShell } from "../login/AuthPageShell";
import { SecurityForms } from "./SecurityForms";
import styles from "./security.module.css";

export const metadata: Metadata = { title: "Account security", robots: { index: false, follow: false } };

export default async function AccountSecurityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=/account-security");
  const [{ data: factors, error: factorError }, { data: assurance, error: assuranceError }, staff, params] = await Promise.all([
    client.auth.mfa.listFactors(), client.auth.mfa.getAuthenticatorAssuranceLevel(), getPreMfaStaffMembership(), searchParams,
  ]);
  const privileged = Boolean(staff && requiresStaffMfa(staff.membership.role));
  return <AuthPageShell title="Account security" intro="Manage your verified email and authenticator app.">
    {factorError || assuranceError || !factors || !assurance ? <p className={styles.alert} role="alert">Account security is unavailable right now. Please reload or try again later.</p> :
      <SecurityForms
        email={user.email ?? ""}
        factors={factors.totp.map((factor, index) => ({ id: factor.id, name: factor.friendly_name || `Authenticator ${index + 1}` }))}
        level={assurance.currentLevel}
        privileged={privileged}
        returnPath={safeSecurityReturnPath(params.next)}
      />}
  </AuthPageShell>;
}

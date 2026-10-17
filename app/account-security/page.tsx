import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { getPreMfaStaffMembership } from "../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { requiresStaffMfa, safePublicReturnPath, safeSecurityReturnPath } from "../../lib/account-security/policy";
import { AuthPageShell } from "../login/AuthPageShell";
import { WorkspaceShell } from "../workspace/WorkspaceShell";
import { SecurityForms } from "./SecurityForms";
import styles from "./security.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Account security", robots: { index: false, follow: false } };

export default async function AccountSecurityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=/account-security");
  const [{ data: factors, error: factorError }, { data: assurance, error: assuranceError }, staff, params] = await Promise.all([
    client.auth.mfa.listFactors(), client.auth.mfa.getAuthenticatorAssuranceLevel(), getPreMfaStaffMembership(), searchParams,
  ]);
  const privileged = Boolean(staff && requiresStaffMfa(staff.membership.role));
  const returnPath = safeSecurityReturnPath(params.next);
  const returnTo = safePublicReturnPath(params.from);
  const signInMode = params.intent === "signin" || returnPath.startsWith("/operations") || returnPath.startsWith("/client") || returnPath.startsWith("/assignments") || returnPath === "/driver";
  if (signInMode && !assuranceError && assurance?.currentLevel === "aal2")
    redirect(`/login/continue?next=${encodeURIComponent(returnPath)}`);
  const content = factorError || assuranceError || !factors || !assurance ? <p className={styles.alert} role="alert">Account security is unavailable right now. Please reload or try again later.</p> :
    <SecurityForms email={user.email ?? ""} factors={factors.totp.map((factor, index) => ({ id: factor.id, name: factor.friendly_name || `Authenticator ${index + 1}` }))}
      level={assurance.currentLevel} privileged={privileged} returnPath={returnPath} signInMode={signInMode} />;
  if (signInMode) {
    const hasFactor = Boolean(factors?.totp.length);
    return <AuthPageShell title={hasFactor ? "Verify your sign-in" : "Set up your authenticator"}
      intro={hasFactor ? "Enter the 6-digit code from your authenticator app." : "Secure your account before continuing to the workspace."}
      returnTo={returnTo}>{content}</AuthPageShell>;
  }
  const identity = await getWorkspaceIdentity();
  if (!identity) redirect("/login/continue");
  return <WorkspaceShell identity={identity}><main className={styles.workspacePage}>
    <header className={styles.workspaceHeader}><p className={styles.eyebrow}>Account</p><h1>Account security</h1><p>Manage your verified email and authenticator app.</p></header>
    {content}
  </main></WorkspaceShell>;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeWorkspaceReturnPath } from "../../lib/account-security/policy";
import { AuthShell, SIGN_IN_SIDE } from "./AuthShell";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the private Dynamic Solvents workspace for staff and invited clients.",
  robots: { index: false, follow: false },
};

const NOTICES: Record<string, { title: string; message: string }> = {
  unauthorised: { title: "This account doesn’t have workspace access.", message: "Ask your administrator to check your invitation." },
  "signed-out": { title: "You’re signed out.", message: "Sign in again to continue." },
  invite: { title: "This email link is invalid or expired.", message: "Sign in if your account is set up, request a new password reset link, or ask your administrator for a new invitation." },
  link: { title: "This email link is invalid or expired.", message: "Sign in if your account is set up, request a new password reset link, or ask your administrator for a new invitation." },
  session: { title: "Your browser could not keep the sign-in session.", message: "Use a normal browser window with cookies allowed, then request a fresh recovery link." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  if (params.error === "recovery") redirect("/login/forgot?expired=1");
  const notice = typeof params.error === "string" ? NOTICES[params.error] : undefined;
  // Empty: /login/continue picks the home for the account (staff workspace, client workspace or driver).
  const next = typeof params.next === "string" ? safeWorkspaceReturnPath(params.next) : "";

  return <AuthShell side={SIGN_IN_SIDE}>
    <h1>Sign in</h1>
    <p className="au-sub">Use the email address your invitation was sent to.</p>
    <SignInForm next={next} notice={notice} />
    <p className="au-fine" style={{ marginTop: 22 }}>No public registration. Accounts are created by invitation from an administrator.</p>
  </AuthShell>;
}

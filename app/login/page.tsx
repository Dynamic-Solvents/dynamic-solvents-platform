import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, SIGN_IN_SIDE } from "./AuthShell";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the Dynamic Solvents portal.",
  robots: { index: false, follow: false },
};

const NOTICES: Record<string, { title: string; message: string }> = {
  unauthorised: { title: "This account doesn’t have workspace access.", message: "Ask your administrator to check your invitation." },
  "signed-out": { title: "You’re signed out.", message: "Sign in again to continue." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  if (params.error === "recovery") redirect("/login/forgot?expired=1");
  const notice = typeof params.error === "string" ? NOTICES[params.error] : undefined;
  const next = typeof params.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
    ? params.next
    : ""; // Empty: the sign-in action picks the home for the account (staff workspace or client portal).

  return <AuthShell side={SIGN_IN_SIDE}>
    <h1>Sign in</h1>
    <p className="au-sub">Use the email address your invitation was sent to.</p>
    <SignInForm next={next} notice={notice} />
    <p className="au-fine" style={{ marginTop: 22 }}>No public registration. Accounts are created by invitation from an administrator.</p>
  </AuthShell>;
}

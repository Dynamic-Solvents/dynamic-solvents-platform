import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "../site-components";
import { LoginForm } from "../staff-login/LoginForm";

export const metadata: Metadata = {
  title: "Login",
  description: "Secure login for authorised Dynamic Solvents staff.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const denied = params.error === "unauthorised";
  const inviteError = params.error === "invite";
  const recoveryError = params.error === "recovery";
  const next = typeof params.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
    ? params.next
    : "/operations";

  return <><SiteHeader /><main><section className="shell section-pad empty-state">
    <p className="eyebrow">Private operations portal</p>
    <h1>Login</h1>
    <p>Authorised staff and invited clients can sign in with their email and password.</p>
    {denied && <p role="alert">Your account does not have active staff access. Contact a portal administrator.</p>}
    {inviteError && <p role="alert">The invitation link is invalid or expired. Sign in if your account is already set up, or ask an administrator for a new invitation.</p>}
    {recoveryError && <p role="alert">The recovery link is invalid or expired. Request a new password recovery email.</p>}
    <LoginForm next={next} />
  </section></main><SiteFooter /></>;
}

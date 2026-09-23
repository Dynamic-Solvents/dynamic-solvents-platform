import type { Metadata } from "next";
import { LoginForm } from "../staff-login/LoginForm";
import { AuthPageShell } from "./AuthPageShell";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the private Dynamic Solvents workspace for staff and invited clients.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const denied = params.error === "unauthorised";
  const inviteError = params.error === "invite" || params.error === "link";
  const recoveryError = params.error === "recovery";
  const sessionError = params.error === "session";
  const next = typeof params.next === "string" && params.next.startsWith("/") && !params.next.startsWith("//")
    ? params.next
    : "/operations";

  return <AuthPageShell title="Welcome back." intro="Sign in with the email and password linked to your invitation.">
        {denied && <p className={styles.pageAlert} role="alert">Your account does not have access to this workspace. Contact your Dynamic Solvents administrator.</p>}
        {inviteError && <p className={styles.pageAlert} role="alert">This email link is invalid or expired. Sign in if your account is set up, request a new password reset link, or ask your administrator for a new invitation.</p>}
        {recoveryError && <p className={styles.pageAlert} role="alert">This recovery link is invalid or expired. Request a new password reset link below.</p>}
        {sessionError && <p className={styles.pageAlert} role="alert">Your browser could not keep the sign-in session. Use a normal browser window with cookies allowed, then request a fresh email recovery link below.</p>}
        <LoginForm next={next} />
        <p className={styles.accessNote}>New to the workspace? Ask your Dynamic Solvents contact for an invitation.</p>
  </AuthPageShell>;
}

import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "../site-components";
import { LoginForm } from "../staff-login/LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the private Dynamic Solvents workspace for staff and invited clients.",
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

  return <><SiteHeader /><main className={styles.page}><div className={styles.layout}>
    <section className={styles.formPanel} aria-labelledby="login-title">
      <div className={styles.formContent}>
        <p className={styles.eyebrow}>Dynamic Solvents workspace</p>
        <h1 id="login-title">Welcome back.</h1>
        <p className={styles.intro}>Sign in with the email and password linked to your invitation.</p>
        {denied && <p className={styles.pageAlert} role="alert">Your account does not have access to this workspace. Contact your Dynamic Solvents administrator.</p>}
        {inviteError && <p className={styles.pageAlert} role="alert">This invitation link is invalid or expired. Sign in if your account is set up, or ask your administrator for a new invitation.</p>}
        {recoveryError && <p className={styles.pageAlert} role="alert">This recovery link is invalid or expired. Request a new password reset link below.</p>}
        <LoginForm next={next} />
        <p className={styles.accessNote}>New to the workspace? Ask your Dynamic Solvents contact for an invitation.</p>
      </div>
    </section>
    <aside className={styles.brandPanel} aria-label="Dynamic Solvents private workspace">
      <picture className={styles.brandImage}>
        <source srcSet="/media/hero-regional-road-branded-v4.avif" type="image/avif" />
        <img src="/media/hero-regional-road-branded-v4.webp" alt="" />
      </picture>
      <div className={styles.brandCopy}>
        <span className={styles.brandLine} />
        <p className={styles.brandKicker}>Dynamic Solvents</p>
        <h2>Connected to the work ahead.</h2>
        <p>A private place for staff and invited clients to stay close to each movement.</p>
      </div>
      <small className={styles.imageNote}>Illustrative image</small>
    </aside>
  </div></main><SiteFooter /></>;
}

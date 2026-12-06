/* eslint-disable @next/next/no-img-element -- Brand logo and photo are prebuilt public assets; this Site has no image loader. */
import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./login.module.css";

export function AuthPageShell({ title, intro, children, variant }: { title: string; intro: string; children: ReactNode; variant?: "login" | "signinMfa" }) {
  const variantClass = variant === "login" ? styles.loginPage : variant === "signinMfa" ? styles.signinMfaPage : "";
  return <main className={variantClass ? `${styles.page} ${variantClass}` : styles.page}>
    <Link href="/" className={styles.logoLink} aria-label="Dynamic Solvents home">
      <img src="/dynamic-solvents-logo.webp" width={424} height={299} alt="Dynamic Solvents" fetchPriority="high" />
    </Link>
    <section className={styles.formPanel} aria-labelledby="auth-title">
      <div className={styles.authColumn}>
        <div className={styles.formContent}>
          <h1 id="auth-title">{title}</h1>
          <p className={styles.intro}>{intro}</p>
          {children}
        </div>
      </div>
    </section>
    <aside className={styles.brandPanel} aria-label="Dynamic Solvents transport">
      <picture className={styles.brandImage}>
        <source srcSet="/media/story-truck-branded-v3.avif" type="image/avif" />
        <img src="/media/story-truck-branded-v3.webp" alt="Dynamic Solvents truck and container at a port" />
      </picture>
    </aside>
  </main>;
}

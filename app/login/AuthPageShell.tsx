/* eslint-disable @next/next/no-img-element -- Brand logo and photo are prebuilt public assets; this Site has no image loader. */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { safePublicReturnPath } from "../../lib/account-security/policy";
import styles from "./login.module.css";

export function AuthPageShell({ title, intro, children, returnTo = "/" }: { title: string; intro: string; children: ReactNode; returnTo?: string }) {
  const backPath = safePublicReturnPath(returnTo);
  return <main className={styles.page}>
    <section className={styles.formPanel} aria-labelledby="auth-title">
      <div className={styles.authColumn}>
        <header className={styles.authHeader}>
          <Link href="/" className={styles.logoLink} aria-label="Dynamic Solvents home">
            <img src="/dynamic-solvents-logo.webp" width={424} height={299} alt="Dynamic Solvents" fetchPriority="high" />
          </Link>
          <Link href={backPath} className={styles.backButton} aria-label="Return to the previous page" title="Return to the previous page">
            <ArrowLeft aria-hidden="true" weight="regular" />
          </Link>
        </header>
        <div className={styles.formContent}>
          <p className={styles.eyebrow}>Private operations portal</p>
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

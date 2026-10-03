import type { ReactNode } from "react";
import { PublicFrame } from "../public-site/PublicPage";
import styles from "./login.module.css";

export function AuthPageShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return <PublicFrame includeMotion={false}><div id="public-opening" className={styles.page}><div className={styles.layout}>
    <section className={styles.formPanel} aria-labelledby="auth-title"><div className={styles.formContent}>
      <p className={styles.eyebrow}>Dynamic Solvents workspace</p>
      <h1 id="auth-title">{title}</h1>
      <p className={styles.intro}>{intro}</p>
      {children}
    </div></section>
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
  </div></div></PublicFrame>;
}

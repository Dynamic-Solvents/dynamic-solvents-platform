/* eslint-disable @next/next/no-img-element -- Dimensioned static logo; no image transformation binding is configured. */
import Link from "next/link";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <div className={styles.page}>
      <main className={styles.content}>
        <p className={styles.number} aria-hidden="true">404</p>
        <p className={styles.eyebrow}>Page not found</p>
        <h1 className={styles.heading}>The page you are looking for is not here.</h1>
        <p className={styles.description}>
          The address may be mistyped, or the page may have moved.
        </p>
        <Link className={styles.action} href="/">Back to home</Link>
      </main>

      <footer className={styles.footer}>
        <Link className={styles.brand} href="/" aria-label="Dynamic Solvents home">
          <img
            src="/dynamic-solvents-logo.png"
            width={424}
            height={299}
            alt="Dynamic Solvents"
          />
        </Link>
        <span>© 2026 Dynamic Solvents (Pty) Ltd.</span>
        <span>Cape Town, South Africa</span>
      </footer>
    </div>
  );
}

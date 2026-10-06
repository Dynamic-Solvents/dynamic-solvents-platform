"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { WarningCircle } from "@phosphor-icons/react";
import styles from "./workspace-recovery.module.css";

export function WorkspaceRecovery({ title, reset }: { title: string; reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <main className={styles.page}>
    <section className={styles.card} aria-labelledby="workspace-recovery-title">
      <WarningCircle size={32} weight="duotone" aria-hidden="true" />
      <h1 id="workspace-recovery-title" ref={heading} tabIndex={-1}>{title}</h1>
      <p>We could not load this workspace right now. Retry to check the latest information.</p>
      <div className={styles.actions}><button type="button" onClick={reset}>Try again</button><Link href="/login/continue">Return to workspace</Link></div>
      <p className={styles.note}>If the issue continues, contact your Dynamic Solvents administrator.</p>
    </section>
  </main>;
}

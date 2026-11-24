import type { ReactNode } from "react";
import styles from "./state-block.module.css";

export type StateKind = "loading" | "empty" | "error";

/** Loading, empty, no-match and load-failure states. Error uses role="alert"; loading uses role="status". */
export function StateBlock({ kind, title, children, action }: { kind: StateKind; title: string; children?: ReactNode; action?: ReactNode }) {
  const role = kind === "error" ? "alert" : kind === "loading" ? "status" : undefined;
  return (
    <div className={styles.block} data-kind={kind} role={role} aria-live={kind === "loading" ? "polite" : undefined}>
      {kind === "loading" && <span className={styles.spinner} aria-hidden="true" />}
      <p className={styles.title}>{title}</p>
      {children && <div className={styles.body}>{children}</div>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}

import { CheckCircle, Info, Warning, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import styles from "./alert.module.css";

export type AlertTone = "info" | "ok" | "warn" | "err";

const ICONS = { info: Info, ok: CheckCircle, warn: Warning, err: WarningCircle };

/**
 * Inline message. err uses role="alert" (announced immediately); others use role="status".
 * Copy comes from the screen, for example the create-job failed-save and unconfirmed-save messages.
 */
export function Alert({ tone = "info", title, children, action }: { tone?: AlertTone; title?: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = ICONS[tone];
  return (
    <div className={styles.alert} data-tone={tone} role={tone === "err" ? "alert" : "status"}>
      <Icon className={styles.icon} size={18} weight="bold" aria-hidden="true" />
      <div className={styles.content}>
        {title && <p className={styles.title}>{title}</p>}
        {children && <div className={styles.body}>{children}</div>}
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}

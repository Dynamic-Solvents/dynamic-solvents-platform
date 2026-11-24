import type { ReactNode } from "react";
import styles from "./page-header.module.css";

/** Page title row: optional breadcrumb, title (h1), meta and right-aligned actions. Stacks at 760 px or narrower. */
export function PageHeader({ title, titleId, breadcrumb, meta, actions }: { title: ReactNode; titleId?: string; breadcrumb?: ReactNode; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div className={styles.text}>
        {breadcrumb && <div className={styles.breadcrumb}>{breadcrumb}</div>}
        <div className={styles.titleLine}>
          <h1 id={titleId} className={styles.title} tabIndex={titleId ? -1 : undefined}>{title}</h1>
          {meta && <div className={styles.meta}>{meta}</div>}
        </div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}

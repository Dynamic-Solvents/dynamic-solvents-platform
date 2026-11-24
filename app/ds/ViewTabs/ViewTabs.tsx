import Link from "next/link";
import styles from "./view-tabs.module.css";

export type ViewTab = { href: string; label: string; current?: boolean; count?: number };

/** Segmented view links (Open work / All jobs). Navigation, not ARIA tabs: each view is a URL. */
export function ViewTabs({ label, items }: { label: string; items: ViewTab[] }) {
  return (
    <nav className={styles.tabs} aria-label={label}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={styles.tab} aria-current={item.current ? "page" : undefined}>
          {item.label}
          {item.count !== undefined && <span className={styles.count}>{item.count.toLocaleString()}</span>}
        </Link>
      ))}
    </nav>
  );
}

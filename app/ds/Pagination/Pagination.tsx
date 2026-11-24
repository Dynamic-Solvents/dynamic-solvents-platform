import { TextLink } from "../TextLink/TextLink";
import styles from "./pagination.module.css";

/** Previous / Page X of Y / Next. Ends use aria-disabled and leave the tab order (existing behaviour). */
export function Pagination({ label, page, lastPage, hrefFor }: { label: string; page: number; lastPage: number; hrefFor: (page: number) => string }) {
  const atStart = page <= 1;
  const atEnd = page >= lastPage;
  return (
    <nav className={styles.pagination} aria-label={label}>
      <TextLink standalone href={hrefFor(Math.max(1, page - 1))} disabled={atStart} className={styles.prev}>Previous</TextLink>
      <span className={styles.position} aria-current="page">Page {page} of {lastPage}</span>
      <TextLink standalone href={hrefFor(Math.min(lastPage, page + 1))} disabled={atEnd} className={styles.next}>Next</TextLink>
    </nav>
  );
}

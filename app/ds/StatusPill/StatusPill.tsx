import { statusTone, type StatusDomain, type StatusTone } from "../status-map";
import styles from "./status-pill.module.css";

export type StatusPillProps = {
  /** Which status family the value belongs to (job, movement, stop, enquiry, document, alert). */
  domain: StatusDomain;
  /** The raw status value from the database, for example "partially_completed". */
  status: string;
  /** The label the app already uses (STATUS_LABELS and friends). Defaults to the raw value with underscores as spaces. */
  label?: string;
  /** Override the mapped tone only when a screen has a documented reason. */
  tone?: StatusTone;
};

/** Text status pill (D-021). Colour comes from tokens.json statusMap; the label always shows. */
export function StatusPill({ domain, status, label, tone }: StatusPillProps) {
  const resolved = tone ?? statusTone(domain, status);
  return (
    <span className={styles.pill} data-tone={resolved} data-status={status}>
      <span className={styles.dot} aria-hidden="true" />
      {label ?? status.replaceAll("_", " ")}
    </span>
  );
}

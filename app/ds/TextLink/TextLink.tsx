import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./text-link.module.css";

export type TextLinkProps = ComponentProps<typeof Link> & {
  /** Standalone actions such as "Open job" drop the underline at rest. */
  standalone?: boolean;
  /** Pagination ends only: aria-disabled and removed from the tab order. */
  disabled?: boolean;
};

/** Studio link: the action accent, never a button. See README.md. */
export function TextLink({ standalone = false, disabled = false, className, ...rest }: TextLinkProps) {
  return (
    <Link
      {...rest}
      className={[styles.link, standalone && styles.standalone, className].filter(Boolean).join(" ")}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : rest.tabIndex}
    />
  );
}

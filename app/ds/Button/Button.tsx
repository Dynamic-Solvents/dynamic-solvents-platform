import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./button.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  /** Shows pendingLabel, sets aria-busy and blocks repeat activation. Colours stay as rest. */
  pending?: boolean;
  /** Label while pending, for example "Creating…". Defaults to the normal label. */
  pendingLabel?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
};

/** Studio button (D-019). One primary per view. See README.md. */
export function Button({ variant = "secondary", size = "md", pending = false, pendingLabel, icon, children, className, onClick, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={[styles.button, styles[variant], styles[size], className].filter(Boolean).join(" ")}
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      onClick={(event) => {
        if (pending) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    >
      {icon && <span className={styles.icon} aria-hidden="true">{icon}</span>}
      <span>{pending && pendingLabel ? pendingLabel : children}</span>
    </button>
  );
}

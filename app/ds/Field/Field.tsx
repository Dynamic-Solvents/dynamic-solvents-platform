"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import styles from "./field.module.css";

type Common = {
  label: ReactNode;
  /** Help text under the control, linked with aria-describedby. */
  hint?: ReactNode;
  /** Invalid message. Sets aria-invalid and is announced with the field. */
  error?: ReactNode;
  /** Wide fields span both columns of a two-column form. */
  wide?: boolean;
};

function useDescribedBy(hint: ReactNode, error: ReactNode) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return { hintId, errorId, describedBy: [hintId, errorId].filter(Boolean).join(" ") || undefined };
}

function Messages({ hint, error, hintId, errorId }: { hint?: ReactNode; error?: ReactNode; hintId?: string; errorId?: string }) {
  return (
    <>
      {hint && <span id={hintId} className={styles.hint}>{hint}</span>}
      {error && <span id={errorId} className={styles.error}>{error}</span>}
    </>
  );
}

export function TextField({ label, hint, error, wide, className, ...input }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const { hintId, errorId, describedBy } = useDescribedBy(hint, error);
  return (
    <label className={[styles.field, wide && styles.wide, className].filter(Boolean).join(" ")}>
      <span className={styles.label}>{label}</span>
      <input {...input} className={styles.control} aria-invalid={error ? true : undefined} aria-describedby={describedBy} />
      <Messages hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </label>
  );
}

export function SelectField({ label, hint, error, wide, className, children, ...select }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const { hintId, errorId, describedBy } = useDescribedBy(hint, error);
  return (
    <label className={[styles.field, wide && styles.wide, className].filter(Boolean).join(" ")}>
      <span className={styles.label}>{label}</span>
      <span className={styles.selectWrap}>
        <select {...select} className={styles.control} aria-invalid={error ? true : undefined} aria-describedby={describedBy}>{children}</select>
      </span>
      <Messages hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </label>
  );
}

export function TextAreaField({ label, hint, error, wide = true, className, ...area }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { hintId, errorId, describedBy } = useDescribedBy(hint, error);
  return (
    <label className={[styles.field, wide && styles.wide, className].filter(Boolean).join(" ")}>
      <span className={styles.label}>{label}</span>
      <textarea {...area} className={[styles.control, styles.area].join(" ")} aria-invalid={error ? true : undefined} aria-describedby={describedBy} />
      <Messages hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </label>
  );
}

export function CheckboxGroup({ legend, name, options, defaultValues = [], hint }: { legend: ReactNode; name: string; options: { value: string; label: ReactNode }[]; defaultValues?: string[]; hint?: ReactNode }) {
  const id = useId();
  return (
    <fieldset className={[styles.field, styles.wide, styles.group].join(" ")} aria-describedby={hint ? `${id}-hint` : undefined}>
      <legend className={styles.label}>{legend}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input type="checkbox" name={name} value={option.value} defaultChecked={defaultValues.includes(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {hint && <span id={`${id}-hint`} className={styles.hint}>{hint}</span>}
    </fieldset>
  );
}

/** Two-column form grid that collapses to one column at 760 px or narrower. */
export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

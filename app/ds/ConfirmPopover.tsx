"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type ConfirmPopoverProps = {
  /** Visible label of the trigger button, e.g. "Sign out". */
  trigger: ReactNode;
  /** Accessible name when the trigger shows an icon only. */
  triggerLabel?: string;
  triggerClassName?: string;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Which way the panel opens from the trigger. */
  placement?: "top-start" | "top-end" | "bottom-start" | "bottom-end";
  tone?: "default" | "danger";
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
};

/**
 * A small confirm panel anchored to its trigger. It grows out of the trigger's corner
 * (transform-origin) and closes on Escape, Cancel or an outside click, returning focus.
 */
export function ConfirmPopover({ trigger, triggerLabel, triggerClassName, title, description, confirmLabel, cancelLabel = "Cancel", placement = "top-start", tone = "default", busy = false, onConfirm }: ConfirmPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const close = (refocus: boolean) => { setOpen(false); if (refocus) triggerRef.current?.focus(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); close(true); } };
    const onPointer = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) close(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [open]);

  return <span className="ds-popover-wrap" ref={wrap}>
    <button ref={triggerRef} type="button" className={triggerClassName} aria-label={triggerLabel} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen((value) => !value)}>{trigger}</button>
    {open && <div id={panelId} className="ds-popover" role="dialog" aria-modal="false" aria-labelledby={titleId} data-placement={placement} data-tone={tone}>
      <p id={titleId} className="ds-popover-title">{title}</p>
      {description && <p className="ds-popover-text">{description}</p>}
      <div className="ds-popover-actions">
        <button type="button" className="ds-button" data-variant="secondary" onClick={() => { setOpen(false); triggerRef.current?.focus(); }}>{cancelLabel}</button>
        <button ref={confirmRef} type="button" className="ds-button" data-variant={tone === "danger" ? "ink" : "primary"} aria-busy={busy || undefined} disabled={busy} onClick={() => void onConfirm()}>{confirmLabel}</button>
      </div>
    </div>}
  </span>;
}

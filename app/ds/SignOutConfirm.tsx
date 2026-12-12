"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./components";

/**
 * Sign out with a small confirm panel that opens from the button.
 * Confirming posts to the existing /api/auth/logout clean-up; nothing signs out on GET.
 * Focus moves to Confirm on open; Escape, Cancel or a click outside close it and return focus to the button.
 */
export function SignOutConfirm({ className, label = "Sign out", placement = "above" }: {
  className?: string; label?: string; placement?: "above" | "below";
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirm.current?.focus();
    const close = (returnFocus: boolean) => { setOpen(false); if (returnFocus) trigger.current?.focus(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); close(true); } };
    const onPointer = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) close(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [open]);

  return <div ref={wrap} className={["ds-signout", className].filter(Boolean).join(" ")} data-placement={placement}>
    <Button ref={trigger} variant="secondary" aria-expanded={open} aria-controls={`${id}-panel`}
      onClick={() => setOpen(value => !value)}>{label}</Button>
    <div id={`${id}-panel`} role="dialog" aria-labelledby={`${id}-title`} className="ds-signout-panel" hidden={!open}>
      <p id={`${id}-title`} className="ds-signout-title">Sign out of Dynamic Solvents?</p>
      <p className="ds-signout-note">You’ll need your password, and your 6-digit code if your role uses one, to sign in again.</p>
      <form action="/api/auth/logout" method="post" className="ds-signout-actions">
        <Button ref={confirm} type="submit">Sign out</Button>
        <Button variant="secondary" onClick={() => { setOpen(false); trigger.current?.focus(); }}>Cancel</Button>
      </form>
    </div>
  </div>;
}

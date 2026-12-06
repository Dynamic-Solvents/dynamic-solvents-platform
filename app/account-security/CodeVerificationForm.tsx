"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";
import type { SecurityActionState } from "./actions";
import styles from "./security.module.css";
import authStyles from "../login/login.module.css";

type Props = {
  id: string;
  action: (state: SecurityActionState, formData: FormData) => Promise<SecurityActionState>;
  onVerified: () => void;
  factors: { id: string; name: string }[];
  enrollment?: boolean;
  onRestart?: () => void;
  restarting?: boolean;
  mode?: "signin" | "manage";
};

/** Six visual slots share one native input, preserving paste, autofill and screen-reader navigation. */
export function CodeVerificationForm({ id, action, onVerified, factors, enrollment = false, onRestart, restarting = false, mode = "manage" }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as SecurityActionState);
  const [entry, setEntry] = useState({ state, code: "" });
  const code = entry.state === state ? entry.code : "";
  const setCode = (code: string) => setEntry({ state, code });
  const [factor, setFactor] = useState(factors[0]?.id ?? "");
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const previousState = useRef(state);
  const isSignIn = mode === "signin";

  useEffect(() => {
    if (previousState.current === state) return;
    previousState.current = state;
    if (state.success) { onVerified(); } else {
      submitting.current = false;
      input.current?.focus();
    }
  }, [state, onVerified]);

  return <form ref={form} action={formAction} className={isSignIn ? authStyles.mfaForm : styles.form} onSubmit={event => {
    if (submitting.current || pending || state.success) { event.preventDefault(); return; }
    submitting.current = true;
  }}>
    {enrollment || factors.length === 1 ? <input type="hidden" name="factorId" value={factor} /> : <>
      <label htmlFor={`${id}-factor`}>Authenticator</label>
      <select id={`${id}-factor`} name="factorId" value={factor} disabled={pending || state.success || restarting} onChange={event => {
        setFactor(event.target.value); setCode(""); submitting.current = false; input.current?.focus();
      }}>{factors.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select>
    </>}
    <label className={isSignIn ? authStyles.visuallyHidden : undefined} htmlFor={`${id}-code`}>Six digit code</label>
    <OTPInput ref={input} id={`${id}-code`} name="code" value={code} onChange={setCode}
      maxLength={6} minLength={6} required inputMode="numeric" autoComplete="one-time-code" pattern={REGEXP_ONLY_DIGITS}
      disabled={pending || state.success || restarting} autoFocus={!enrollment} containerClassName={isSignIn ? authStyles.otpContainer : styles.otpContainer}
      aria-describedby={`${id}-hint${state.message ? ` ${id}-result` : ""}`} aria-invalid={Boolean(state.message && !state.success)}
      pasteTransformer={text => text.replace(/[\s-]/g, "")}
      onComplete={() => { if (!submitting.current && !pending && !state.success && !restarting) form.current?.requestSubmit(); }}
      render={({ slots }) => <div className={isSignIn ? authStyles.otpSlots : styles.otpSlots} aria-hidden="true">{slots.map((slot, index) => <span key={index}
        className={isSignIn ? `${authStyles.otpSlot} ${slot.isActive ? authStyles.otpActive : ""}` : `${styles.otpSlot} ${slot.isActive ? styles.otpActive : ""}`}>
        {slot.char}{slot.hasFakeCaret && <span className={isSignIn ? authStyles.otpCaret : styles.otpCaret} />}
      </span>)}</div>} />
    <p id={`${id}-hint`} className={isSignIn ? authStyles.otpHint : styles.otpHint}>{isSignIn ? "Paste your code or enter one digit in each space." : "Paste or enter your code. Verification starts automatically after the sixth digit."}</p>
    {state.message && <p id={`${id}-result`} className={isSignIn ? authStyles.mfaMessage : undefined} data-success={state.success || undefined} role={state.success ? "status" : "alert"}>{state.message}</p>}
    <button type="submit" disabled={pending || state.success || restarting}>{pending || state.success ? (isSignIn ? "Verifying…" : "Checking…") : enrollment ? "Enable authenticator" : isSignIn ? <>Verify and continue<ArrowRight aria-hidden="true" /></> : "Confirm code"}</button>
    {onRestart && <button className={styles.restartButton} type="button" disabled={pending || state.success || restarting} onClick={onRestart}>{restarting ? "Restarting…" : "Start setup again"}</button>}
  </form>;
}

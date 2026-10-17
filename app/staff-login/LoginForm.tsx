"use client";

import { useActionState, useState } from "react";
import { ArrowRight, EnvelopeSimple, Eye, EyeSlash, LockKey } from "@phosphor-icons/react";
import { login, requestPasswordReset, type AuthActionState } from "./actions";
import styles from "../login/login.module.css";

const initialState: AuthActionState = {};

export function LoginForm({ next, returnTo }: { next: string; returnTo: string }) {
  const [loginState, loginAction, loginPending] = useActionState(login, initialState);
  const [resetState, resetAction, resetPending] = useActionState(requestPasswordReset, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);

  return <div className={styles.formArea}>
    <form action={loginAction} className={styles.loginForm}>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="from" value={returnTo} />
      <label className={styles.field} htmlFor="login-email"><span>Email address</span><span className={styles.inputWithIcon}><EnvelopeSimple className={styles.fieldIcon} aria-hidden="true" /><input id="login-email" name="email" type="email" autoComplete="email" placeholder="name@company.com" required maxLength={254} /></span></label>
      <div className={styles.passwordHeading}><label htmlFor="login-password">Password</label><button type="button" className={styles.textButton} onClick={() => setShowRecovery(value => !value)} aria-expanded={showRecovery} aria-controls="password-recovery">Forgot password?</button></div>
      <div className={styles.passwordField}><LockKey className={styles.fieldIcon} aria-hidden="true" /><input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required minLength={8} maxLength={128} /><button type="button" className={styles.visibilityButton} onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeSlash aria-hidden="true" /> : <Eye aria-hidden="true" />}</button></div>
      {loginState.message && <p className={styles.formAlert} role="alert">{loginState.message}</p>}
      <button className={styles.submitButton} type="submit" disabled={loginPending}>{loginPending ? "Signing in…" : "Sign in"}<ArrowRight aria-hidden="true" /></button>
    </form>
    {showRecovery && <section id="password-recovery" className={styles.recovery} aria-label="Password recovery">
      <h2>Reset your password</h2>
      <p>Enter your account email and we’ll send a recovery link if it’s eligible.</p>
      <form action={resetAction} className={styles.recoveryForm}>
        <label className={styles.field} htmlFor="recovery-email"><span>Account email</span><input id="recovery-email" name="email" type="email" autoComplete="email" placeholder="you@company.com" required maxLength={254} /></label>
        {resetState.message && <p className={styles.recoveryStatus} role="status">{resetState.message}</p>}
        <button className={styles.recoveryButton} type="submit" disabled={resetPending}>{resetPending ? "Sending link…" : "Send recovery link"}</button>
      </form>
    </section>}
  </div>;
}

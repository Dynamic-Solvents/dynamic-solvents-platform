"use client";

import { ArrowRight, Eye, EyeSlash } from "@phosphor-icons/react";
import { useActionState, useState } from "react";
import { setupAccount, updatePassword, type AuthActionState } from "../staff-login/actions";
import styles from "./login.module.css";

export function AccountPasswordForm({ mode, email }: { mode: "setup" | "reset"; email: string }) {
  const [state, action, pending] = useActionState(mode === "setup" ? setupAccount : updatePassword, {} as AuthActionState);
  const [visible, setVisible] = useState(false);
  return <form action={action} className={styles.loginForm}>
    <div className={styles.accountEmail}><span>Verified email</span><strong>{email}</strong></div>
    {mode === "setup" && <label className={styles.field} htmlFor="account-name"><span>Full name</span><input id="account-name" name="name" type="text" autoComplete="name" minLength={2} maxLength={160} required /></label>}
    <label className={styles.field} htmlFor="account-password"><span>{mode === "setup" ? "Create password" : "New password"}</span></label>
    <div className={styles.passwordField}><input id="account-password" name="password" type={visible ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={128} required aria-describedby="password-hint" /><button type="button" className={styles.visibilityButton} onClick={() => setVisible(value => !value)} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}>{visible ? <EyeSlash aria-hidden="true" /> : <Eye aria-hidden="true" />}</button></div>
    <p id="password-hint" className={styles.fieldHint}>Use at least 12 characters.</p>
    <label className={styles.field} htmlFor="account-confirmation"><span>Confirm password</span><input id="account-confirmation" name="confirmation" type={visible ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={128} required /></label>
    {state.message && <p className={styles.formAlert} role="alert">{state.message}</p>}
    <button className={styles.submitButton} type="submit" disabled={pending}>{pending ? "Saving…" : mode === "setup" ? "Set up account" : "Save new password"}<ArrowRight aria-hidden="true" /></button>
  </form>;
}

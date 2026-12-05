"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, type AuthActionState } from "../staff-login/actions";
import { Icons } from "./AuthShell";
import { PasswordField } from "./fields";

const initialState: AuthActionState = {};
export const RECOVERY_EMAIL_KEY = "ds-recovery-email";

export function SignInForm({ next, notice }: { next: string; notice?: { title: string; message: string } }) {
  const [state, action, pending] = useActionState(login, initialState);
  const [email, setEmail] = useState("");
  const alert = state?.title ? { title: state.title, message: state.message ?? "" } : notice;
  function rememberEmail() {
    try { if (email.trim()) sessionStorage.setItem(RECOVERY_EMAIL_KEY, email.trim()); } catch { /* storage unavailable */ }
  }
  return <form action={action} className="au-form">
    <input type="hidden" name="next" value={next} />
    {alert && <div className="au-alert" data-tone="critical" role="alert">{Icons.warn}<span><b>{alert.title}</b>{alert.message}</span></div>}
    <label htmlFor="signin-email">Email address
      <input id="signin-email" value={email} onChange={event => setEmail(event.target.value)} className="au-input" name="email" type="email" autoComplete="username" required maxLength={254} />
    </label>
    <PasswordField id="signin-password" label="Password" name="password" autoComplete="current-password" required minLength={8} maxLength={128}
      invalid={Boolean(state?.title)}
      aside={<Link className="au-ghost" href="/login/forgot" onClick={rememberEmail}>Forgot your password?</Link>} />
    <button className="au-btn" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
  </form>;
}

"use client";

import { useActionState } from "react";
import { login, requestPasswordReset, type AuthActionState } from "./actions";

const initialState: AuthActionState = {};

export function LoginForm({ next }: { next: string }) {
  const [loginState, loginAction, loginPending] = useActionState(login, initialState);
  const [resetState, resetAction, resetPending] = useActionState(requestPasswordReset, initialState);

  return <div className="portal-login-form">
    <form action={loginAction}>
      <input type="hidden" name="next" value={next} />
      <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
      {loginState.message && <p role="alert">{loginState.message}</p>}
      <button className="button button-primary" type="submit" disabled={loginPending}>{loginPending ? "Signing in…" : "Login"}</button>
    </form>
    <form action={resetAction} aria-labelledby="password-recovery-heading">
      <h2 id="password-recovery-heading">Forgot your password?</h2>
      <label>Password recovery email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      {resetState.message && <p role="status">{resetState.message}</p>}
      <button className="button button-secondary" type="submit" disabled={resetPending}>{resetPending ? "Requesting…" : "Reset password"}</button>
    </form>
  </div>;
}

"use client";

import { useActionState } from "react";
import { updatePassword, type AuthActionState } from "../actions";
import { PageTemplate } from "../../ds/marketing/PageTemplate";

const initialState: AuthActionState = {};

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(updatePassword, initialState);
  return <PageTemplate><main className="shell section-pad empty-state"><p className="eyebrow">Account recovery</p><h1>Choose a new password</h1>
    <form action={action} className="portal-login-form">
      <label>New password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      <label>Confirm password<input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      {state.message && <p role="alert">{state.message}</p>}
      <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save password"}</button>
    </form>
  </main></PageTemplate>;
}

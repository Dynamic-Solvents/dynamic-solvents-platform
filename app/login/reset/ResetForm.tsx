"use client";

import { useActionState, useState } from "react";
import { setupAccount, updatePassword, type AuthActionState } from "../../staff-login/actions";
import { AuthShell, Icons, recoverySide, type AuthSide } from "../AuthShell";
import { MatchHint, PasswordChecks, PasswordField, passwordChecks } from "../fields";

const initial: AuthActionState = {};

const setupSide: AuthSide = {
  eyebrow: "Welcome",
  hero: <>Welcome to the <em>workspace.</em></>,
  lede: "Your email is verified. Add your name and set a password to finish your account.",
};

/** One form for both email links: "setup" finishes an invited account, "reset" replaces a forgotten password. */
export function ResetForm({ mode, email }: { mode: "setup" | "reset"; email: string }) {
  const [state, action, pending] = useActionState(mode === "setup" ? setupAccount : updatePassword, initial);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const allMet = passwordChecks(password, email).every(check => check.met);
  const mismatch = confirmation.length > 0 && password !== confirmation;
  const error = state?.message && <p className="au-alert" data-tone="critical" role="alert">{Icons.warn}<span>{state.message}</span></p>;

  if (mode === "setup") return <AuthShell side={setupSide}>
    <h1>Set up your account</h1>
    <p className="au-sub">For <b>{email}</b>. Your workspace access is linked to this invitation.</p>
    <form action={action} className="au-form">{error}
      <label htmlFor="invite-email">Email address<input id="invite-email" className="au-input" type="email" value={email} readOnly autoComplete="username" /></label>
      <label htmlFor="account-name">Full name<input id="account-name" className="au-input" name="name" type="text" autoComplete="name" required minLength={2} maxLength={160} /></label>
      <PasswordField id="new-password" label="Password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}
        value={password} onChange={event => setPassword(event.target.value)} ok={allMet} />
      <PasswordChecks password={password} email={email} meter={false} />
      <PasswordField id="confirm-password" label="Confirm password" name="confirmation" autoComplete="new-password" required minLength={12} maxLength={128}
        value={confirmation} onChange={event => setConfirmation(event.target.value)} ok={confirmation.length > 0 && !mismatch} invalid={mismatch}
        hint={<MatchHint password={password} confirmation={confirmation} />} />
      <button className="au-btn" type="submit" disabled={pending || !allMet || password !== confirmation}>
        {pending ? "Saving…" : "Set up account"}</button>
    </form>
  </AuthShell>;

  return <AuthShell side={recoverySide(2)}>
    <h1>Choose a new password</h1>
    <p className="au-sub">For <b>{email}</b>. This password replaces the one you used before.</p>
    <form action={action} className="au-form">{error}
      <input type="email" value={email} readOnly autoComplete="username" hidden />
      <PasswordField id="new-password" label="New password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}
        value={password} onChange={event => setPassword(event.target.value)} autoFocus />
      <PasswordChecks password={password} email={email} />
      <PasswordField id="confirm-password" label="Confirm new password" name="confirmation" autoComplete="new-password" required minLength={12} maxLength={128}
        value={confirmation} onChange={event => setConfirmation(event.target.value)} ok={confirmation.length > 0 && !mismatch} invalid={mismatch}
        hint={<MatchHint password={password} confirmation={confirmation} />} />
      <button className="au-btn" type="submit" disabled={pending || !allMet || password !== confirmation}>{pending ? "Saving…" : "Update password"}</button>
    </form>
    <p className="au-fine" style={{ marginTop: 20 }}>A long phrase you can remember beats a short complex one. A password manager is fine.</p>
  </AuthShell>;
}

"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { updatePassword, type UpdatePasswordState } from "../../staff-login/actions";
import { AuthShell, Icons, recoverySide, SETUP_STEPS, type AuthSide } from "../AuthShell";
import { MatchHint, PasswordChecks, PasswordField, passwordChecks } from "../fields";

const initial: UpdatePasswordState = {};

export type ResetInvite = { roleLabel: string; invitedBy: string | null; needsTwoStep: boolean };

const inviteSide = (needsTwoStep: boolean): AuthSide => ({
  eyebrow: "Welcome",
  hero: <>Welcome to the <em>workspace.</em></>,
  lede: "An administrator invited you. Set a password to finish your account.",
  steps: needsTwoStep ? SETUP_STEPS : undefined,
  at: needsTwoStep ? 0 : undefined,
});

export function ResetForm({ email: sessionEmail, invite }: { email: string | null; invite: ResetInvite | null }) {
  const [state, action, pending] = useActionState(updatePassword, initial);
  const email = sessionEmail ?? state?.email ?? "";
  const done = Boolean(state?.done);
  useEffect(() => { if (!sessionEmail && !done) location.replace("/login/forgot?expired=1"); }, [sessionEmail, done]);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const allMet = passwordChecks(password, email).every(check => check.met);
  const mismatch = confirmation.length > 0 && password !== confirmation;

  if (done) return <AuthShell side={recoverySide(3)}>
    <div className="au-ico" data-tone="green">{Icons.ok}</div>
    <h1>Password updated</h1>
    <p className="au-sub" role="status">Your new password is saved. For safety we’ve signed you out everywhere, so sign in again to continue.</p>
    <div className="au-form"><Link className="au-btn" href="/login">Sign in</Link></div>
    <p className="au-alert" data-tone="info" style={{ marginTop: 22 }}>{Icons.info}
      <span>If you didn’t make this change, contact your administrator straight away.</span></p>
  </AuthShell>;

  const error = state?.message && <p className="au-alert" data-tone="critical" role="alert">{Icons.warn}<span>{state.message}</span></p>;

  if (!sessionEmail) return null;

  if (invite) return <AuthShell side={inviteSide(invite.needsTwoStep)}>
    {invite.needsTwoStep && <p className="au-step">Step 1 of 2</p>}
    <h1>Set your password</h1>
    <p className="au-sub">Invited as <span className="au-role">{invite.roleLabel}</span>{invite.invitedBy && <> by {invite.invitedBy}</>}.</p>
    <form action={action} className="au-form">{error}
      <label htmlFor="invite-email">Email address<input id="invite-email" className="au-input" type="email" value={email} readOnly autoComplete="username" /></label>
      <PasswordField id="new-password" label="Password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}
        value={password} onChange={event => setPassword(event.target.value)} ok={allMet} />
      <PasswordChecks password={password} email={email} meter={false} />
      <PasswordField id="confirm-password" label="Confirm password" name="confirmation" autoComplete="new-password" required minLength={12} maxLength={128}
        value={confirmation} onChange={event => setConfirmation(event.target.value)} ok={confirmation.length > 0 && !mismatch} invalid={mismatch}
        hint={<MatchHint password={password} confirmation={confirmation} />} />
      <button className="au-btn" type="submit" disabled={pending || !allMet || password !== confirmation}>
        {pending ? "Saving…" : invite.needsTwoStep ? "Continue to two-step sign-in" : "Continue to the workspace"}</button>
    </form>
  </AuthShell>;

  return <AuthShell side={recoverySide(2)}>
    <h1>Choose a new password</h1>
    <p className="au-sub">For <b>{email}</b>. You’ll sign in with it straight after.</p>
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

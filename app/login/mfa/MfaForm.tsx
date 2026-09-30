"use client";

import { useActionState } from "react";
import { beginMfa, verifyMfa, type MfaState } from "./actions";

const initial: MfaState = {};

export function MfaForm({ existingFactorId }: { existingFactorId?: string }) {
  const [setup, setupAction, setupPending] = useActionState(beginMfa, initial);
  const [verification, verifyAction, verifyPending] = useActionState(verifyMfa, initial);
  const factorId = existingFactorId ?? setup.factorId;
  return <div className="portal-login-form">
    {!factorId && <form action={setupAction}><p>Set up an authenticator app to manage staff access.</p>
      <button className="button button-primary" disabled={setupPending}>{setupPending ? "Setting up…" : "Set up authenticator"}</button>
      {setup.message && <p role="alert">{setup.message}</p>}
    </form>}
    {setup.qrCode && <div><p>Scan this code in your authenticator app, or enter the key manually.</p>
      {/* Supabase creates this QR code for the authenticated account. */}
      {/* The authenticator QR is an account-specific data URL and cannot use the image optimizer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qrCode} alt="Authenticator setup QR code" width={200} height={200} />
      <p>Setup key: <code>{setup.secret}</code></p></div>}
    {factorId && <form action={verifyAction}>
      <input type="hidden" name="factorId" value={factorId} />
      <label>Authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>
      {verification.message && <p role="alert">{verification.message}</p>}
      <button className="button button-primary" disabled={verifyPending}>{verifyPending ? "Verifying…" : "Verify and continue"}</button>
    </form>}
  </div>;
}

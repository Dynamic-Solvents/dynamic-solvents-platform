"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { AuthShell, Icons, SETUP_STEPS, type AuthSide } from "../AuthShell";
import { OtpInput } from "../fields";
import { beginMfa, verifyMfa, type MfaState } from "./actions";

const initial: MfaState = {};

const VERIFY_SIDE: AuthSide = {
  eyebrow: "Two-step sign-in",
  hero: <>One more <em>check.</em></>,
  lede: "Admins and directors confirm sign-in with an authenticator app.",
};
const SETUP_SIDE: AuthSide = {
  eyebrow: "Account setup",
  hero: <>Set up two-step <em>sign-in.</em></>,
  lede: "Your role can manage people and access, so the account needs a second check.",
  steps: SETUP_STEPS,
  at: 1,
};

function SignOut() {
  return <form action="/api/auth/logout" method="post" style={{ marginTop: 22 }}>
    <button type="submit" className="au-linkbtn" style={{ color: "#5B6776", fontWeight: 500, textDecoration: "none", fontSize: 14 }}>Not you? Sign out</button>
  </form>;
}

export function MfaForm({ existingFactorId }: { existingFactorId?: string }) {
  const [setup, setupAction, setupPending] = useActionState(beginMfa, initial);
  const [verification, verifyAction, verifyPending] = useActionState(verifyMfa, initial);
  const [code, setCode] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const started = useRef(false);
  const factorId = existingFactorId ?? setup.factorId;

  useEffect(() => {
    if (existingFactorId || started.current) return;
    started.current = true;
    startTransition(() => setupAction());
  }, [existingFactorId, setupAction]);
  // Clear the code after a failed check (state adjusted during render, not in an effect).
  const [seen, setSeen] = useState(verification);
  if (seen !== verification) { setSeen(verification); if (verification.message) setCode(""); }

  const error = (verification.message || setup.message) &&
    <p className="au-alert" data-tone="critical" role="alert">{Icons.warn}<span>{verification.message || setup.message}</span></p>;

  if (existingFactorId) return <AuthShell side={VERIFY_SIDE}>
    <div className="au-ico" data-tone="blue">{Icons.shield}</div>
    <h1>Enter your 6-digit code</h1>
    <p className="au-sub">Open your authenticator app and enter the code for <b>Dynamic Solvents</b>.</p>
    <form ref={form} action={verifyAction} className="au-form">{error}
      <input type="hidden" name="factorId" value={existingFactorId} />
      <OtpInput name="code" value={code} onChange={setCode} autoFocus onComplete={() => setTimeout(() => form.current?.requestSubmit(), 0)} />
      <button className="au-btn" type="submit" disabled={verifyPending || code.length !== 6}>{verifyPending ? "Checking…" : "Verify and continue"}</button>
    </form>
    <p className="au-fine" style={{ marginTop: 20 }}>The code changes every 30 seconds. Lost your device? Ask an administrator to reset two-step sign-in.</p>
    <SignOut />
  </AuthShell>;

  return <AuthShell side={SETUP_SIDE}>
    <p className="au-step">Step 2 of 2</p>
    <h1>Link your authenticator</h1>
    <p className="au-sub">Use Google Authenticator, Microsoft Authenticator, 1Password or similar.</p>
    <div className="au-qr" aria-busy={setupPending || !setup.qrCode}>
      {setup.qrCode
        // Supabase returns an account-specific data URL; it cannot go through the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={setup.qrCode} alt="QR code to add Dynamic Solvents to your authenticator app" width={150} height={150} />
        : <span style={{ width: "100%", aspectRatio: "1", background: "#F4F7FA", borderRadius: 8 }} />}
      <div style={{ display: "grid", gap: 8, fontSize: 14 }}><b>1 · Scan this code</b>
        <span style={{ color: "#3E4A58" }}>Can’t scan? Enter this key instead:</span>
        <span className="au-key">{setup.secret ? setup.secret.replace(/(.{4})/g, "$1 ").trim() : "Preparing…"}</span></div>
    </div>
    <form ref={form} action={verifyAction} className="au-form" style={{ marginTop: 20 }}>{error}
      {factorId && <input type="hidden" name="factorId" value={factorId} />}
      <label htmlFor="setup-code">2 · Enter the 6-digit code it shows
        <input id="setup-code" className="au-input" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
          value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} style={{ fontSize: 20, letterSpacing: ".2em" }} />
      </label>
      <button className="au-btn" type="submit" disabled={verifyPending || !factorId || code.length !== 6}>{verifyPending ? "Checking…" : "Verify and finish"}</button>
    </form>
    <SignOut />
  </AuthShell>;
}

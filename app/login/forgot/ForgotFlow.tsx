"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { requestPasswordReset, type ResetRequestState } from "../../staff-login/actions";
import { AuthShell, Icons, recoverySide } from "../AuthShell";
import { RECOVERY_EMAIL_KEY } from "../SignInForm";

const RESEND_SECONDS = 60;
const initial: ResetRequestState = {};

/** Counts down from each new send, using the browser's clock only. */
function useCountdown(sendId?: number) {
  const [elapsed, setElapsed] = useState<{ id?: number; seconds: number }>({ seconds: 0 });
  useEffect(() => {
    if (!sendId) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - started) / 1000);
      setElapsed({ id: sendId, seconds });
      if (seconds >= RESEND_SECONDS) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [sendId]);
  if (!sendId) return 0;
  return Math.max(0, RESEND_SECONDS - (elapsed.id === sendId ? elapsed.seconds : 0));
}

export function ForgotFlow({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  const [email, setEmail] = useState("");
  // The send the person chose to edit away from; a new send shows the confirmation again.
  const [editedSend, setEditedSend] = useState<number>();
  const left = useCountdown(state?.sentAt);

  useEffect(() => {
    // The email typed on the sign-in page lives in sessionStorage, which only the browser can read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { const saved = sessionStorage.getItem(RECOVERY_EMAIL_KEY); if (saved) setEmail(saved); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    if (state?.email) try { sessionStorage.setItem(RECOVERY_EMAIL_KEY, state.email); } catch { /* storage unavailable */ }
  }, [state?.email]);

  const sent = state?.sent && editedSend !== state.sentAt;
  const field = <label htmlFor="forgot-email">Email address
    <input id="forgot-email" className="au-input" name="email" type="email" autoComplete="email" required maxLength={254}
      value={email} onChange={event => setEmail(event.target.value)} autoFocus={!expired}
      aria-invalid={state?.message ? "true" : undefined} aria-describedby={state?.message ? "forgot-error" : undefined} />
  </label>;
  const error = state?.message && <p id="forgot-error" className="au-alert" data-tone="critical" role="alert">{Icons.warn}<span>{state?.message}</span></p>;

  if (sent) {
    const timer = `0:${String(left).padStart(2, "0")}`;
    return <AuthShell side={recoverySide(1)}>
      <div className="au-ico" data-tone="blue">{Icons.mail}</div>
      <h1>Check your email</h1>
      <p className="au-sub" role="status">If an account exists for <b>{state?.email}</b>, a reset link is on its way. Open it on this device to choose a new password.</p>
      <div className="au-mail"><small>Look for</small><b>“Reset your Dynamic Solvents password”</b>
        <span>the link works once, for 1 hour</span></div>
      <form action={action} className="au-form" style={{ marginTop: 22 }}>
        <input type="hidden" name="email" value={state?.email} />
        <button className="au-btn" data-variant="secondary" type="submit" disabled={left > 0 || pending}>
          {pending ? "Sending…" : <>Resend email{left > 0 && <span className="au-muted"> · available in {timer}</span>}</>}
        </button>
      </form>
      <p className="au-fine" style={{ marginTop: 18 }}>Nothing after a few minutes? Check spam or junk, or{" "}
        <button type="button" className="au-linkbtn" onClick={() => { setEmail(""); setEditedSend(state?.sentAt); }}>try a different email</button>.</p>
      <Link className="au-back" style={{ marginTop: 26 }} href="/login">← Back to sign in</Link>
    </AuthShell>;
  }

  if (expired && !state?.sent) {
    return <AuthShell side={recoverySide(1)}>
      <div className="au-ico" data-tone="amber">{Icons.clock}</div>
      <h1>This link has expired</h1>
      <p className="au-sub">Reset links work once and only for 1 hour. Request a fresh one and use the newest email.</p>
      <form action={action} className="au-form">{error}{field}
        <button className="au-btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Send a new link"}</button>
      </form>
      <Link className="au-back" style={{ marginTop: 26 }} href="/login">← Back to sign in</Link>
    </AuthShell>;
  }

  return <AuthShell side={recoverySide(0)}>
    <Link className="au-back" href="/login">← Back to sign in</Link>
    <h1 style={{ marginTop: 22 }}>Forgot your password?</h1>
    <p className="au-sub">Enter the email address on your account. We’ll send you a link to choose a new password.</p>
    <form action={action} className="au-form">{error}{field}
      <button className="au-btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
    </form>
    <p className="au-fine" style={{ marginTop: 22 }}>Can’t reach that inbox any more? Ask your administrator to update your email address.</p>
  </AuthShell>;
}

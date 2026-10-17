"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { beginTotpEnrollment, removeTotpFactor, requestEmailChange, verifyTotpChallenge, verifyTotpEnrollment, type SecurityActionState } from "./actions";
import { CodeVerificationForm } from "./CodeVerificationForm";
import styles from "./security.module.css";
import authStyles from "../login/login.module.css";

type Factor = { id: string; name: string };

export function SecurityForms({ factors, level, email, privileged, returnPath, signInMode }: { factors: Factor[]; level: string | null; email: string; privileged: boolean; returnPath: string; signInMode: boolean }) {
  const router = useRouter();
  const [enrollment, setEnrollment] = useState<SecurityActionState>({});
  const [enrolling, setEnrolling] = useState(false);
  const [removeState, removeAction, removing] = useActionState(removeTotpFactor, {} as SecurityActionState);
  const [emailState, emailAction, emailing] = useActionState(requestEmailChange, {} as SecurityActionState);

  useEffect(() => {
    if (removeState.success) router.refresh();
  }, [removeState.success, router]);

  const onVerified = useCallback(() => {
    if (signInMode) {
      // A fresh request reads verified cookies and rechecks current membership centrally.
      window.location.replace(`/login/continue?next=${encodeURIComponent(returnPath)}`);
    } else {
      setEnrollment({});
      router.refresh();
    }
  }, [router, returnPath, signInMode]);

  async function startEnrollment(restart = false) {
    setEnrolling(true);
    try { setEnrollment(await beginTotpEnrollment(restart ? enrollment.enrollment?.id : undefined)); }
    catch { setEnrollment({ message: "Could not start authenticator setup. Please try again." }); }
    finally { setEnrolling(false); }
  }

  const needsChallenge = factors.length > 0 && level !== "aal2";
  const canAdd = factors.length === 0 || level === "aal2";

  if (signInMode && needsChallenge) return <div className={authStyles.mfaFlow}>
    <CodeVerificationForm id="challenge" action={verifyTotpChallenge} onVerified={onVerified} factors={factors} mode="signin" />
    <p className={authStyles.mfaReassurance}>You’ll go straight to your workspace after verification.</p>
    <p className={authStyles.mfaSupport}><a href="/contact">Having trouble? Contact support</a></p>
    <p className={authStyles.mfaRecoveryNote}>Lost your authenticator? Contact your administrator for identity-checked recovery. Password recovery does not reset MFA.</p>
  </div>;

  return <div className={styles.stack}>
    {needsChallenge && <section className={styles.card} aria-labelledby="security-challenge-title">
      <h2 id="security-challenge-title">Confirm your authenticator</h2>
      <p>{signInMode ? "Enter the current six digit code to finish signing in and access your workspace." : "Confirm your current authenticator to manage account security."}</p>
      <CodeVerificationForm id="challenge" action={verifyTotpChallenge} onVerified={onVerified} factors={factors} />
      <p className={styles.note}>Lost your authenticator? Contact an administrator for an identity checked recovery process. Email or password recovery does not reset MFA.</p>
    </section>}

    {(!signInMode || !needsChallenge) && <section className={styles.card} aria-labelledby="security-mfa-title">
      <h2 id="security-mfa-title">Authenticator app</h2>
      {factors.length ? <p>{factors.length} confirmed authenticator{factors.length === 1 ? "" : "s"} on this account.</p> : <p>{signInMode ? "Your workspace requires an authenticator. Set one up to continue." : privileged ? "Your staff role requires an authenticator before workspace access." : "Add an authenticator for stronger account protection."}</p>}
      {canAdd && !enrollment.enrollment && <button type="button" onClick={() => void startEnrollment()} disabled={enrolling}>{enrolling ? "Starting…" : "Add authenticator"}</button>}
      {enrollment.message && <p role="alert">{enrollment.message}</p>}
      {enrollment.enrollment && <div className={styles.setup}>
        <p>Scan this code with your authenticator app, then enter the six digit code it shows.</p>
        <img src={enrollment.enrollment.qr} alt="Authenticator setup QR code" width={200} height={200} />
        <p>If you cannot scan it, enter this key manually:</p>
        <code className={styles.secret}>{enrollment.enrollment.secret}</code>
        <CodeVerificationForm id="enroll" action={verifyTotpEnrollment} onVerified={onVerified}
          factors={[{ id: enrollment.enrollment.id, name: "New authenticator" }]} enrollment
          onRestart={() => void startEnrollment(true)} restarting={enrolling} />
      </div>}
      {!signInMode && level === "aal2" && factors.length > 0 && <form action={removeAction} className={styles.form}>
        <label htmlFor="remove-factor">Remove an authenticator</label>
        <select id="remove-factor" name="factorId" required>{factors.map(factor => <option value={factor.id} key={factor.id}>{factor.name}</option>)}</select>
        {privileged && factors.length === 1 && <p className={styles.note}>Add and confirm a replacement before removing your last authenticator.</p>}
        {removeState.message && <p role={removeState.success ? "status" : "alert"}>{removeState.message}</p>}
        <button type="submit" disabled={removing || (privileged && factors.length === 1)}>{removing ? "Removing…" : "Remove selected authenticator"}</button>
      </form>}
    </section>}

    {!signInMode && <section className={styles.card} aria-labelledby="security-email-title">
      <h2 id="security-email-title">Email address</h2>
      <p>Current verified email: <strong>{email}</strong></p>
      <p>Supabase will send confirmation links. Your current email remains active until confirmation is complete.</p>
      <form action={emailAction} className={styles.form}>
        <label htmlFor="new-email">New email address</label>
        <input id="new-email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={needsChallenge || (privileged && level !== "aal2")} />
        {emailState.message && <p role={emailState.success ? "status" : "alert"}>{emailState.message}</p>}
        <button type="submit" disabled={emailing || needsChallenge || (privileged && level !== "aal2")}>{emailing ? "Requesting…" : "Request email change"}</button>
      </form>
    </section>}
    {!signInMode && level === "aal2" && <a className={styles.returnLink} href={returnPath}>Continue to workspace →</a>}
  </div>;
}

"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";

type PasswordProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  id: string; label: string; aside?: ReactNode; ok?: boolean; invalid?: boolean; hint?: ReactNode;
};

export function PasswordField({ label, aside, ok, invalid, hint, id, ...input }: PasswordProps) {
  const [shown, setShown] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  return <div className="au-label">
    {aside ? <span className="au-lrow"><label htmlFor={id}>{label}</label>{aside}</span> : <label htmlFor={id}>{label}</label>}
    <span className="au-pw">
      <input {...input} id={id} type={shown ? "text" : "password"} className="au-input" data-ok={ok ? "true" : undefined}
        aria-invalid={invalid ? "true" : undefined} aria-describedby={hintId} />
      <button type="button" className="au-show" onClick={() => setShown(value => !value)}
        aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}>{shown ? "Hide" : "Show"}</button>
    </span>
    {hint && <span id={hintId}>{hint}</span>}
  </div>;
}

const COMMON = new Set(["password1234", "123456789012", "qwertyuiop12", "passwordpassword", "dynamicsolvents", "letmein12345", "welcome12345"]);

export function passwordChecks(password: string, email: string) {
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  const lower = password.toLowerCase();
  return [
    { label: "At least 12 characters", met: password.length >= 12 && password.length <= 128 },
    { label: "Not your email address", met: password.length > 0 && lower !== email.toLowerCase() && (!local || local.length < 4 || !lower.includes(local)) },
    { label: "Not a commonly used password", met: password.length > 0 && !COMMON.has(lower) && !/^(.)\1+$/.test(password) },
  ];
}

export function PasswordChecks({ password, email, meter = true }: { password: string; email: string; meter?: boolean }) {
  const checks = passwordChecks(password, email);
  const score = password ? checks.filter(check => check.met).length + (password.length >= 16 ? 1 : 0) : 0;
  return <>
    {meter && <div className="au-meter" aria-hidden="true">{[0, 1, 2, 3].map(i => <span key={i} data-on={i < score ? "true" : undefined} />)}</div>}
    <ul className="au-checks" aria-label="Password requirements">
      {checks.map(check => <li key={check.label} data-met={check.met ? "true" : undefined}>
        <i aria-hidden="true">{check.met ? "✓" : ""}</i>{check.label}<span className="au-sr">{check.met ? " (met)" : " (not met yet)"}</span>
      </li>)}
    </ul>
  </>;
}

export function MatchHint({ password, confirmation }: { password: string; confirmation: string }) {
  if (!confirmation) return null;
  return password === confirmation
    ? <span className="au-hint" data-tone="ok">✓ Passwords match</span>
    : <span className="au-hint" data-tone="critical">The two passwords don’t match yet.</span>;
}

export function OtpInput({ name, value, onChange, onComplete, autoFocus }: {
  name: string; value: string; onChange: (value: string) => void; onComplete?: () => void; autoFocus?: boolean;
}) {
  return <div className="au-otp">
    {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden="true" data-current={i === Math.min(value.length, 5) ? "true" : undefined}>{value[i] ?? ""}</span>)}
    <input name={name} value={value} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
      aria-label="6-digit verification code" autoFocus={autoFocus}
      onChange={event => {
        const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
        onChange(digits);
        if (digits.length === 6) onComplete?.();
      }} />
  </div>;
}

import Link from "next/link";
import type { ReactNode } from "react";
import "./auth.css";

export const RECOVERY_STEPS = ["Request a link", "Check your email", "New password", "Sign in"] as const;
export const SETUP_STEPS = ["Set password", "Set up two-step", "Workspace"] as const;

export type AuthSide = {
  eyebrow: string;
  hero: ReactNode;
  lede: string;
  steps?: readonly string[];
  at?: number;
  photo?: "port" | "yard";
};

export const SIGN_IN_SIDE: AuthSide = {
  eyebrow: "Dynamic Solvents portal",
  hero: <>Protected <em>access.</em></>,
  lede: "For Dynamic Solvents staff and invited client teams. Accounts are created by invitation only.",
};

export const recoverySide = (at: number): AuthSide => ({
  eyebrow: "Account recovery",
  hero: <>Back on the <em>road.</em></>,
  lede: "Four short steps. The link we send works once and expires after one hour.",
  steps: RECOVERY_STEPS,
  at,
});

const PHOTOS = { port: "/hero-port-truck.png", yard: "/container-yard.png" } as const;

function Route({ steps, at }: { steps: readonly string[]; at: number }) {
  return <ol className="au-route" aria-label={`Step ${at + 1} of ${steps.length}: ${steps[at]}`}>
    {steps.map((step, index) => {
      const state = index < at ? "done" : index === at ? "now" : "next";
      return <li key={step} className="au-stop" data-state={state} aria-current={state === "now" ? "step" : undefined}>
        <span className="au-dot" aria-hidden="true">{state === "done" ? "✓" : index + 1}</span><span>{step}</span>
      </li>;
    })}
  </ol>;
}

export function AuthShell({ side, children }: { side: AuthSide; children: ReactNode }) {
  return <div className="au-page">
    <div className="au-side">
      <section className="au-blue" aria-label={side.eyebrow}>
        <svg className="au-rings" viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="200" cy="200" r="150" fill="none" stroke="#0B2A4A" /><circle cx="200" cy="200" r="110" fill="none" stroke="#0B2A4A" />
          <circle cx="200" cy="200" r="70" fill="none" stroke="#0B2A4A" />
        </svg>
        <div className="au-mtop">
          <Link href="/" aria-label="Dynamic Solvents home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dynamic-solvents-logo.png" alt="Dynamic Solvents" width={424} height={299} />
          </Link>
          <Link href="/">Website</Link>
        </div>
        <span className="au-eyebrow">{side.eyebrow}</span>
        <div style={{ position: "relative" }}>
          <p className="au-hero">{side.hero}</p>
          <p className="au-lede">{side.lede}</p>
          {side.steps && side.at !== undefined && <Route steps={side.steps} at={side.at} />}
        </div>
      </section>
      <div className="au-photo" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PHOTOS[side.photo ?? "port"]} alt="" />
        <svg viewBox="0 0 720 300" preserveAspectRatio="none">
          <path d="M0 240 C 180 120, 360 280, 720 80" stroke="#56AEFF" strokeWidth="2.5" strokeDasharray="6 10" fill="none" />
        </svg>
      </div>
    </div>
    <main className="au-panel">
      <div className="au-top">
        <Link href="/" aria-label="Dynamic Solvents home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/dynamic-solvents-logo.png" alt="Dynamic Solvents" width={424} height={299} />
        </Link>
        <Link href="/">← Back to website</Link>
      </div>
      <div className="au-body">{children}</div>
    </main>
  </div>;
}

export const Icons = {
  mail: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>,
  ok: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16.5 9.5" /></svg>,
  clock: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  shield: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></svg>,
  warn: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 3.5v.5" /></svg>,
  info: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-9.5v.5" /></svg>,
};

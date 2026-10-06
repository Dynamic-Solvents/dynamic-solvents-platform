"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useRef, useState } from "react";
import { parseInviteFragment, type InviteFragment } from "../lib/supabase/invite-fragment";
import styles from "./login/login.module.css";

type EmailSession = Extract<InviteFragment, { kind: "session" }>;
type HandoffStatus = "idle" | "working" | "temporary" | "storage";

export function InviteSessionBridge() {
  const session = useRef<EmailSession | null>(null);
  const [status, setStatus] = useState<HandoffStatus>("idle");

  const complete = useCallback(async () => {
    const invite = session.current;
    if (!invite) return;
    setStatus("working");
    try {
      const response = await fetch("/api/auth/config", { cache: "no-store" });
      if (!response.ok) throw new Error("Authentication configuration unavailable");
      const config = await response.json() as { url?: string; publishableKey?: string };
      if (!config.url || !config.publishableKey) throw new Error("Authentication configuration incomplete");

      const client = createBrowserClient(config.url, config.publishableKey, { auth: { detectSessionInUrl: false } });
      const { error } = await client.auth.setSession({ access_token: invite.accessToken, refresh_token: invite.refreshToken });
      if (error) {
        if (typeof error.status === "number" && error.status >= 400 && error.status < 500) window.location.replace("/login?error=link");
        else setStatus("temporary");
        return;
      }

      const check = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" });
      if (!check.ok) throw new Error("Session check unavailable");
      const result = await check.json() as { authenticated?: boolean };
      if (!result.authenticated) {
        setStatus("storage");
        return;
      }
      window.location.replace(invite.flow === "invite" ? "/login/setup" : "/login/reset");
    } catch {
      setStatus("temporary");
    }
  }, []);

  useEffect(() => {
    const invite = parseInviteFragment(window.location.hash);
    if (invite.kind === "none") return;

    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);

    if (invite.kind === "error") {
      window.location.replace("/login?error=link");
      return;
    }

    session.current = invite;
    queueMicrotask(() => void complete());
  }, [complete]);

  if (status === "idle") return null;
  return <div className={styles.handoffBackdrop}><section className={styles.handoffPanel} role="alert" aria-live="assertive">
    <p className={styles.eyebrow}>Dynamic Solvents workspace</p>
    <h2>{status === "working" ? "Opening your workspace link…" : "We could not finish signing you in."}</h2>
    {status === "temporary" && <p>The connection was interrupted. Try again while this page is open.</p>}
    {status === "storage" && <p>Your browser did not keep the sign-in session. Allow cookies in a normal browser window, then try again.</p>}
    {status !== "working" && <div className={styles.pendingActions}>
      <button type="button" className={styles.recoveryButton} onClick={() => void complete()}>Try again</button>
      <a className={styles.supportLink} href="/login?error=session">Use email recovery</a>
    </div>}
  </section></div>;
}

"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { parseInviteFragment, type InviteFragment } from "../lib/supabase/invite-fragment";

type EmailSession = Extract<InviteFragment, { kind: "session" }>;
type Handoff = ComponentType<{ invite: EmailSession }>;

/** Public pages only load authentication code when an email link needs it. */
export function InviteSessionBridge() {
  const [session, setSession] = useState<EmailSession | null>(null);
  const active = useRef(false);
  const [Handler, setHandler] = useState<Handoff | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const load = useCallback(() => {
    setStatus("loading");
    void import("./InviteSessionHandoff").then((module) => {
      if (active.current) setHandler(() => module.InviteSessionHandoff);
    }).catch(() => { if (active.current) setStatus("error"); });
  }, []);

  useEffect(() => {
    active.current = true;
    const invite = parseInviteFragment(window.location.hash);
    if (invite.kind !== "none") {
      // Remove credentials before downloading code or making a network request.
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
      if (invite.kind === "error") window.location.replace("/login?error=link");
      else { queueMicrotask(() => { if (active.current) { setSession(invite); load(); } }); }
    }
    return () => { active.current = false; };
  }, [load]);

  if (Handler && session) return <Handler invite={session} />;
  if (status === "idle") return null;
  return <div role="alert" aria-live="assertive" style={{ position: "fixed", inset: 0, zIndex: 10000, background: "#143650", color: "white", padding: "10vh 10vw" }}>
    <h2>{status === "loading" ? "Opening your workspace link…" : "We could not load the sign-in screen."}</h2>
    {status === "error" && <><p>Once your connection is restored, reopen the original invitation or recovery link from your email.</p><a href="/login?error=session" style={{ color: "white" }}>Use email recovery</a></>}
  </div>;
}

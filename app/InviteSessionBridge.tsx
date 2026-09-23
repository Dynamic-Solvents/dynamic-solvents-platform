"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect } from "react";
import { parseInviteFragment } from "../lib/supabase/invite-fragment";

export function InviteSessionBridge() {
  useEffect(() => {
    const invite = parseInviteFragment(window.location.hash);
    if (invite.kind === "none") return;

    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);

    if (invite.kind === "error") {
      window.location.replace("/login?error=link");
      return;
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      window.location.replace("/login?error=link");
      return;
    }

    try {
      const client = createBrowserClient(url, key, { auth: { detectSessionInUrl: false } });
      void client.auth.setSession({ access_token: invite.accessToken, refresh_token: invite.refreshToken })
        .then(({ error }) => window.location.replace(error ? "/login?error=link" : invite.flow === "invite" ? "/login/setup" : "/login/reset"))
        .catch(() => window.location.replace("/login?error=link"));
    } catch {
      window.location.replace("/login?error=link");
    }
  }, []);

  return null;
}

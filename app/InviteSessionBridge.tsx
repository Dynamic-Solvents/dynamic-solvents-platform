"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect } from "react";
import { parseInviteFragment } from "../lib/supabase/invite-fragment";

export function InviteSessionBridge() {
  useEffect(() => {
    const invite = parseInviteFragment(window.location.hash);
    if (invite.kind === "none") return;

    const query = new URLSearchParams(window.location.search);
    const destination = query.get("next") === "/client" ? "/client" : "/operations";
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);

    if (invite.kind === "error") {
      window.location.replace("/login?error=invite");
      return;
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      window.location.replace("/login?error=invite");
      return;
    }

    try {
      const client = createBrowserClient(url, key, { auth: { detectSessionInUrl: false } });
      void client.auth.setSession({ access_token: invite.accessToken, refresh_token: invite.refreshToken })
        .then(({ error }) => window.location.replace(error ? "/login?error=invite" : destination))
        .catch(() => window.location.replace("/login?error=invite"));
    } catch {
      window.location.replace("/login?error=invite");
    }
  }, []);

  return null;
}

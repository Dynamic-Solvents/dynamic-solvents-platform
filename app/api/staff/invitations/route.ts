import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { requirePeopleAdmin } from "../../../../lib/supabase/auth";
import { parseInvitation } from "../../../../lib/supabase/auth-input";

import { escapedHtml, trustedMailOrigin } from "../../../../lib/security/html";

const GENERIC_ERROR = "We could not create that invitation. Check the details or try again later.";
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? "0") > 4096)
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 413, headers });
  const actor = await requirePeopleAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator verification is required." }, { status: 403, headers });
  const input = parseInvitation(await request.json().catch(() => null));
  if (!input) return NextResponse.json({ error: GENERIC_ERROR }, { status: 400, headers });
  const requestId = crypto.randomUUID();

  try {
    const admin = createSupabaseAdminClient();
    const apiKey = process.env.EMAIL_PROVIDER_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) return NextResponse.json({ error: "Invitation email is not configured.", requestId }, { status: 503, headers });
    const localMail = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
    const mailOrigin = trustedMailOrigin(process.env.NEXT_PUBLIC_SITE_URL, new URL(request.url).origin, localMail);
    let existingUser: { id: string; email_confirmed_at?: string | null } | undefined;
    let exhausted = true;
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      existingUser = data.users.find((user) => user.email?.trim().toLowerCase() === input.email);
      if (existingUser || data.users.length < 1000) { exhausted = false; break; }
    }
    if (exhausted) throw new Error("Auth user lookup limit reached");
    const previous = await admin.from("staff_invitations").select("status,invited_user_id")
      .eq("organization_id", actor.membership.organization_id).eq("canonical_email", input.email).maybeSingle();
    if (previous.error) throw previous.error;
    const unfinished = previous.data?.status === "pending" && previous.data.invited_user_id === existingUser?.id;
    let userId = existingUser?.id;
    const confirmed = Boolean(existingUser?.email_confirmed_at) && !unfinished;
    let tokenHash: string | undefined;
    let linkType: "invite" | "recovery" = "invite";
    if (!userId) {
      const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email: input.email });
      if (error || !data.user) throw error ?? new Error("Invitation user missing");
      userId = data.user.id;
      tokenHash = data.properties.hashed_token;
    }
    if (existingUser && !confirmed) {
      linkType = existingUser.email_confirmed_at ? "recovery" : "invite";
      const { data, error } = await admin.auth.admin.generateLink({ type: linkType, email: input.email });
      if (error) throw error;
      tokenHash = data.properties.hashed_token;
    }
    const { error: grantError } = await admin.rpc("grant_staff_membership", {
      p_actor: actor.membership.id, p_user: userId, p_email: input.email,
      p_role: input.role, p_account_confirmed: confirmed, p_request_id: requestId,
    });
    if (grantError) throw grantError;
    if (!confirmed && tokenHash) {
      const safeLink = new URL("/auth/confirm", mailOrigin);
      safeLink.searchParams.set("token_hash", tokenHash);
      safeLink.searchParams.set("type", linkType);
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ from, to: [input.email], subject: "Your Dynamic Solvents workspace invitation",
          html: escapedHtml`<p>You have been invited to the Dynamic Solvents workspace.</p><p><a href="${safeLink.href}">Accept invitation</a></p><p>This link expires soon. Contact your administrator if you need a new one.</p>` }),
      });
      if (!sent.ok) throw new Error(`Invitation email failed: ${sent.status}`);
    } else if (confirmed) {
      try {
        const sent = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "Idempotency-Key": requestId },
          body: JSON.stringify({ from, to: [input.email], subject: "Your Dynamic Solvents workspace access",
            html: escapedHtml`<p>You have been granted access to the Dynamic Solvents workspace.</p><p><a href="${new URL("/login", mailOrigin).href}">Sign in with your existing account</a></p>` }),
        });
        if (!sent.ok) throw new Error(`Access notification failed: ${sent.status}`);
      } catch {
        return NextResponse.json({ ok: true, status: "active", notificationWarning: "Access was granted, but the notification email could not be sent." }, { headers });
      }
    }
    return NextResponse.json({ ok: true, status: confirmed ? "active" : "pending" }, { headers });
  } catch (error) {
    const conflict = typeof error === "object" && error !== null && "code" in error && error.code === "23505";
    console.error("Staff invitation failed", { requestId, conflict });
    return NextResponse.json({ error: GENERIC_ERROR, requestId }, { status: conflict ? 409 : 503, headers });
  }
}

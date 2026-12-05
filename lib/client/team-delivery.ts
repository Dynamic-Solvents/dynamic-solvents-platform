import "server-only";
import { createSupabaseAdminClient } from "../supabase/admin";
import { escapedHtml } from "../security/html";

export async function deliverTeamInvite(id: string): Promise<"sent" | "queued"> {
  const key = process.env.EMAIL_PROVIDER_API_KEY, from = process.env.EMAIL_FROM;
  if (process.env.CLIENT_INVITATION_EMAIL_ENABLED !== "1" || !key || !from) return "queued";
  let site: URL;
  try {
    site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    if (site.protocol !== "https:" || site.username || site.password) return "queued";
  } catch { return "queued"; }
  const db = createSupabaseAdminClient();
  const claim = await db.rpc("claim_client_team_invite", { p_invite: id });
  const lease = claim.data?.[0] as { recipient: string; lease_token: string } | undefined;
  if (!lease || claim.error) return "queued";
  let sent = false;
  try {
    const result = await db.auth.admin.generateLink({ type: "magiclink", email: lease.recipient });
    const token = result.data?.properties?.hashed_token;
    if (token && !result.error) {
      const link = new URL("/portal/invitation", site.origin);
      link.hash = new URLSearchParams({ token }).toString();
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(10000),
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "Idempotency-Key": lease.lease_token },
        body: JSON.stringify({ from, to: [lease.recipient], subject: "Dynamic Solvents client portal invitation",
          html: escapedHtml`<p>You have been invited to the Dynamic Solvents client portal.</p><p><a href="${link.href}">Open your invitation</a></p><p>If the link expires, ask your company administrator for help.</p>` }),
      });
      sent = response.ok;
    }
  } catch {
    // Do not log recipients, provider error bodies or one-time credentials.
  }
  const result = await db.rpc("finish_client_team_invite", { p_invite: id, p_lease: lease.lease_token, p_sent: sent });
  if (result.error || !result.data) return "queued";
  return sent ? "sent" : "queued";
}

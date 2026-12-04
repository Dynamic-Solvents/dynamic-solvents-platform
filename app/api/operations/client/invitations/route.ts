import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../../lib/supabase/auth";
import { handleSubmission, parseClientInvitationSubmission } from "../../../../../lib/operations/submissions";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  return handleSubmission(request, {
    maxBytes: 4096, parse: parseClientInvitationSubmission, resultKey: "id", failureMessage: "Client access could not be queued. Check the client and invitation state.",
    execute: async (input, key) => {
      const reservation = await admin.rpc("reserve_client_invitation_generation", {
        p_actor: actor.membership.id, p_submission_id: key, p_client: input.clientId, p_email: input.email, p_role: input.role,
      });
      if (reservation.error) return { data: null, error: reservation.error };
      if (reservation.data?.state === "replayed") return { data: reservation.data.result, error: null };
      if (reservation.data?.state !== "acquired" || typeof reservation.data.lease !== "string")
        return { data: null, error: { code: "55P03" } };
      let existing: { id: string; email_confirmed_at?: string | null } | undefined;
      let exhausted = true;
      for (let page = 1; page <= 20; page++) {
        const lookup = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (lookup.error) return { data: null, error: lookup.error };
        existing = lookup.data.users.find(user => user.email?.trim().toLowerCase() === input.email);
        if (existing || lookup.data.users.length < 1000) { exhausted = false; break; }
      }
      if (exhausted) return { data: null, error: new Error("Auth lookup limit reached") };
      const previous = await admin.from("client_invitations").select("status")
        .eq("operator_organization_id", actor.membership.organization_id).eq("client_organization_id", input.clientId)
        .eq("canonical_email", input.email).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (previous.error) return { data: null, error: previous.error };
      const confirmed = Boolean(existing?.email_confirmed_at) && previous.data?.status !== "pending";
      let userId = existing?.id;
      let tokenHash: string | null = null;
      let linkType: "invite" | "recovery" | null = null;
      if (!confirmed) {
        linkType = existing?.email_confirmed_at ? "recovery" : "invite";
        // generateLink prepares a custom-provider message; it sends no email.
        const generated = await admin.auth.admin.generateLink({ type: linkType, email: input.email });
        if (generated.error || !generated.data.user) return { data: null, error: generated.error ?? new Error("Auth user missing") };
        userId = generated.data.user.id; tokenHash = generated.data.properties.hashed_token;
      }
      return admin.rpc("finalize_client_invitation_generation", {
        p_actor: actor.membership.id, p_submission_id: key, p_client: input.clientId, p_email: input.email, p_role: input.role,
        p_user: userId, p_account_confirmed: confirmed, p_token_hash: tokenHash, p_link_type: linkType, p_lease: reservation.data.lease,
      });
    },
  });
}

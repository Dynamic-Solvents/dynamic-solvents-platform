import { createSupabaseServerClient } from "../supabase/server";
import { getClientScope } from "../operations/client-portal";
import type { parseRequest } from "./request";

export async function portalContext() {
  const db = await createSupabaseServerClient();
  const scope = await getClientScope(db);
  return scope ? { db, scope } : null;
}
export type PortalContext = NonNullable<Awaited<ReturnType<typeof portalContext>>>;
export function shipments({ db, scope }: PortalContext) {
  return db.from("wp8_client_shipments").select("*").eq("client_organization_id", scope.clientId);
}
export function requests({ db, scope }: PortalContext) {
  return db.from("wp8_client_requests").select("*").eq("client_organization_id", scope.clientId).order("created_at", { ascending: false }).limit(100);
}
export async function shipmentDetails(context: PortalContext, id: string) {
  const { db, scope } = context;
  const job = await shipments(context).eq("id", id).maybeSingle();
  if (job.error || !job.data) return { job, updates: null, documents: null };
  const [updates, documents] = await Promise.all([
    db.from("wp8_client_updates").select("*").eq("client_organization_id", scope.clientId).eq("job_id", id).order("created_at", { ascending: false }).limit(100),
    db.from("client_document_share_projection").select("id,display_name,shared_at")
      .eq("client_organization_id", scope.clientId).eq("job_id", id).order("shared_at", { ascending: false }).limit(100),
  ]);
  return { job, updates, documents };
}
export async function submitRequest({ db, scope }: PortalContext, request: NonNullable<ReturnType<typeof parseRequest>>) {
  return db.rpc("submit_client_request", { p_client: scope.clientId, p_key: request.key, p_payload: request.payload });
}
/** Every document currently shared with the client organisation, newest first. */
export function sharedDocuments({ db, scope }: PortalContext) {
  return db.from("client_document_share_projection").select("id,job_id,display_name,shared_at")
    .eq("client_organization_id", scope.clientId).order("shared_at", { ascending: false }).limit(500);
}

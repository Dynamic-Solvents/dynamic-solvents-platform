import type { SupabaseClient } from "@supabase/supabase-js";

export const CLIENT_PAGE_SIZES = [25, 50, 100] as const;
export type ClientListQuery = Readonly<{ search: string; page: number; pageSize: typeof CLIENT_PAGE_SIZES[number]; status?: "active" | "all" }>;
export type ClientSearchParams = Record<string, string | string[] | undefined>;
export class ClientListQueryError extends Error {}

/** Only the server-selected client/operator scope may determine the audience. */
export function parseClientListQuery(source: URLSearchParams | ClientSearchParams): ClientListQuery {
  const params = source instanceof URLSearchParams ? source : new URLSearchParams();
  if (!(source instanceof URLSearchParams)) {
    for (const key of ["q", "page", "pageSize", "status"]) {
      const value = source[key];
      if (Array.isArray(value)) for (const item of value) params.append(key, item);
      else if (value !== undefined) params.set(key, value);
    }
  }
  for (const key of ["q", "page", "pageSize", "status"]) {
    if (params.getAll(key).length > 1) throw new ClientListQueryError("Use one search and page selection at a time.");
  }
  const search = (params.get("q") ?? "").trim();
  // Exclude PostgREST expression delimiters and wildcard syntax before building
  // a bounded multi-column filter. URLSearchParams performs URL decoding once.
  if (search.length > 80 || (search && !/^[\p{L}\p{N} '&./-]+$/u.test(search)))
    throw new ClientListQueryError("Search with letters, numbers, spaces, apostrophes, ampersands, dots, slashes or hyphens (up to 80 characters).");
  const rawPage = params.get("page") ?? "1";
  const page = /^\d{1,7}$/.test(rawPage) ? Number(rawPage) : NaN;
  if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000) throw new ClientListQueryError("Choose a valid page.");
  const rawSize = params.get("pageSize") ?? "25";
  const pageSize = /^\d{2,3}$/.test(rawSize) ? Number(rawSize) : NaN;
  if (!(CLIENT_PAGE_SIZES as readonly number[]).includes(pageSize)) throw new ClientListQueryError("Show 25, 50 or 100 records per page.");
  const status=params.get("status")??"all";
  if(status!=="active"&&status!=="all") throw new ClientListQueryError("Choose Active or All shipments.");
  return Object.freeze({ ...(status==="active"?{status: status as "active"}:{}), search, page, pageSize: pageSize as ClientListQuery["pageSize"] });
}

export function clientListRange(query: ClientListQuery): [number, number] {
  const start = (query.page - 1) * query.pageSize;
  return [start, start + query.pageSize - 1];
}
export function clientListHref(path: "/client" | "/client/bookings" | "/client/documents", query: ClientListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.search) params.set("q", query.search);
  if(query.status&&query.status!=="all")params.set("status",query.status);
  params.set("page", String(page));
  params.set("pageSize", String(query.pageSize));
  return `${path}?${params}`;
}
export function clientListPages(total: number, query: ClientListQuery): number { return Math.max(1, Math.ceil(total / query.pageSize)); }
export function clientShipmentSearch(search: string): string {
  // Callers pass only the output of parseClientListQuery.
  return `job_number.ilike.%${search}%,customer_reference.ilike.%${search}%`;
}

// Inner relationships are required: a revoked/withdrawn document or a shipment
// reassigned to a different company must not appear in the list or its count.
export const CLIENT_DOCUMENT_LIST_SELECT = "id,job_id,display_name,shared_at,operations_jobs!inner(id,job_number,organization_id,client_organization_id,status),source_documents!inner(id,organization_id,status,scan_status)";


type CompanyScope = { operatorId: string; clientId: string };
export function clientShipmentListQuery(client: SupabaseClient, scope: CompanyScope, query: ClientListQuery) {
  let records = client.from("operations_jobs").select("id,job_number,customer_reference,service_type,direction,status,created_at", { count: "exact" })
    .eq("organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).neq("status", "draft");
  if(query.status==="active") records=records.not("status","in","(completed,closed,cancelled)");
  if (query.search) records = records.or(clientShipmentSearch(query.search));
  return records.order("created_at", { ascending: false }).order("id", { ascending: false }).range(...clientListRange(query));
}
export function clientBookingListQuery(client: SupabaseClient, scope: CompanyScope, query: ClientListQuery) {
  let records = client.from("client_requests").select("id,reference,details,status,job_id,created_at,client_message,information_requested", { count: "exact" })
    .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId);
  if (query.search) records = records.ilike("reference", `%${query.search}%`);
  return records.order("created_at", { ascending: false }).order("id", { ascending: false }).range(...clientListRange(query));
}
export function clientDocumentListQuery(client: SupabaseClient, scope: CompanyScope, query: ClientListQuery) {
  let records = client.from("client_document_shares").select(CLIENT_DOCUMENT_LIST_SELECT, { count: "exact" })
    .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).is("revoked_at", null)
    .eq("operations_jobs.organization_id", scope.operatorId).eq("operations_jobs.client_organization_id", scope.clientId).neq("operations_jobs.status", "draft")
    .eq("source_documents.organization_id", scope.operatorId).eq("source_documents.status", "verified").eq("source_documents.scan_status", "clean");
  if (query.search) records = records.ilike("display_name", `%${query.search}%`);
  return records.order("shared_at", { ascending: false }).order("id", { ascending: false }).range(...clientListRange(query));
}

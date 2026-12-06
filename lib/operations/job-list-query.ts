export const JOB_STATUSES = ["draft", "accepted", "planned", "ready", "dispatched", "partially_completed", "completed", "closed", "cancelled"] as const;
export const OPEN_JOB_STATUSES = ["draft", "accepted", "planned", "ready", "dispatched", "partially_completed", "completed"] as const;
export const JOB_PAGE_SIZES = [25, 50, 100, 200] as const;
/** Shipment list orderings. "updated" (latest update first) is the default. */
export const JOB_SORTS = ["updated", "created", "job", "client"] as const;
export type JobSort = typeof JOB_SORTS[number];
export const OPERATIONS_JOB_SELECT = "id,job_number,client_name,customer_reference,service_type,direction,status,cargo_summary,geography,trade_process,cargo_items,container_reference,handling_requirements,primary_owner_membership_id,backup_owner_membership_id,version,created_at,updated_at,operations_movements(id,sequence_number,status,version,service_type,direction,geography,trade_process,handling_requirements,container_reference,operations_stops(id,sequence_number,stop_type,name,address_text,progress_status,progress_report_id,exception_reason))";

export class JobListQueryError extends Error {}

function validOwnerUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export type JobListQuery = Readonly<{
  view: "open" | "all";
  status: typeof JOB_STATUSES[number] | null;
  owner: string | null;
  search: string | null;
  page: number;
  pageSize: typeof JOB_PAGE_SIZES[number];
  sort: JobSort;
}>;

export function parseJobListQuery(params: URLSearchParams): JobListQuery {
  const view = params.get("view") ?? "open";
  if (view !== "open" && view !== "all") throw new JobListQueryError("Choose open work or all jobs.");

  const rawStatus = params.get("status");
  if (rawStatus && !(JOB_STATUSES as readonly string[]).includes(rawStatus)) throw new JobListQueryError("Choose a valid job status.");
  const owner = params.get("owner");
  if (owner && !validOwnerUuid(owner)) throw new JobListQueryError("Choose a valid job owner.");

  const rawSearch = params.get("q")?.trim() ?? "";
  if (rawSearch.length > 80 || (rawSearch && !/^[\p{L}\p{N} '&./-]+$/u.test(rawSearch)))
    throw new JobListQueryError("Search using letters, numbers, spaces, apostrophes, ampersands, dots, slashes or hyphens.");

  const rawPage = params.get("page") ?? "1";
  const page = /^\d{1,7}$/.test(rawPage) ? Number(rawPage) : NaN;
  if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000) throw new JobListQueryError("Choose a valid page.");

  const rawPageSize = params.get("pageSize") ?? "25";
  const pageSize = Number(rawPageSize);
  if (!(JOB_PAGE_SIZES as readonly number[]).includes(pageSize)) throw new JobListQueryError("Choose a valid page size.");

  const sort = params.get("sort") ?? "updated";
  if (!(JOB_SORTS as readonly string[]).includes(sort)) throw new JobListQueryError("Choose a valid sort order.");

  return Object.freeze({ view, status: rawStatus as JobListQuery["status"], owner: owner || null,
    search: rawSearch || null, page, pageSize: pageSize as JobListQuery["pageSize"], sort: sort as JobSort });
}

export function nextJobAction(job: { status: string; operations_movements?: { status: string }[] }): string {
  if (job.status === "draft") return "Accept job";
  if (job.status === "accepted") return "Confirm plan";
  if (job.status === "completed") return "Review evidence and close";
  const movements = job.operations_movements ?? [];
  if (movements.some((movement) => movement.status === "ready")) return "Review and dispatch movement";
  if (movements.some((movement) => movement.status === "planned")) return "Review movement readiness";
  if (movements.some((movement) => movement.status === "dispatched")) return "Review movement progress";
  if (!movements.length && ["accepted", "planned", "ready"].includes(job.status)) return "Add a movement";
  return "Review job";
}

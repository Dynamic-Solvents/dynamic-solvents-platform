import { parseJobListQuery } from "./job-list-query";

const RETURN_PATHS = ["/operations", "/operations/shipments"];

/** A job record's "Back" link: the Work queue or the Shipments list, with only validated list filters kept. */
export function safeQueueReturnPath(value: string | null): string {
  if (!value) return "/operations";
  try {
    const url = new URL(value, "https://workspace.invalid");
    if (url.origin !== "https://workspace.invalid" || !RETURN_PATHS.includes(url.pathname) || url.hash) return "/operations";
    parseJobListQuery(url.searchParams);
    const clean = new URLSearchParams();
    for (const key of ["view", "status", "owner", "q", "page", "pageSize", "sort"]) {
      const item = url.searchParams.get(key);
      if (item) clean.set(key, item);
    }
    return `${url.pathname}${clean.size ? `?${clean}` : ""}`;
  } catch { return "/operations"; }
}

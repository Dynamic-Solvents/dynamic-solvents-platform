import { parseJobListQuery } from "./job-list-query";

export function safeQueueReturnPath(value: string | null): string {
  if (!value) return "/operations";
  try {
    const url = new URL(value, "https://workspace.invalid");
    if (url.origin !== "https://workspace.invalid" || url.pathname !== "/operations" || url.hash) return "/operations";
    parseJobListQuery(url.searchParams);
    const clean = new URLSearchParams();
    for (const key of ["view", "status", "owner", "q", "page", "pageSize"]) {
      const item = url.searchParams.get(key);
      if (item) clean.set(key, item);
    }
    return `/operations${clean.size ? `?${clean}` : ""}`;
  } catch { return "/operations"; }
}

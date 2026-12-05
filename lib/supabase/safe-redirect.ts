const STAFF_WORKSPACE_PATHS = ["/staff/today", "/staff/intake", "/staff/jobs", "/staff/deadlines",
  "/staff/dispatch", "/staff/enquiries", "/staff/director"];
const ALLOWED_POST_AUTH_PATHS = new Set(["/operations", "/client", "/portal", "/portal/invitation", "/login/reset",
  ...STAFF_WORKSPACE_PATHS]);

/** Where staff land after sign-in: the new workspace once it is switched on, else the legacy one. */
export function staffHomePath(env: Record<string, string | undefined> = process.env): string {
  return env.STAFF_WORKSPACE_ENABLED === "1" ? "/staff/today" : "/operations";
}

export function safePostAuthRedirect(requested: unknown, trustedOrigin: string, fallback: string = staffHomePath()): string {
  if (typeof requested !== "string" || !requested.startsWith("/") || requested.startsWith("//"))
    return fallback;

  try {
    const origin = new URL(trustedOrigin).origin;
    const destination = new URL(requested, origin);
    if (destination.origin !== origin || !ALLOWED_POST_AUTH_PATHS.has(destination.pathname))
      return fallback;

    return destination.pathname;
  } catch {
    return fallback;
  }
}

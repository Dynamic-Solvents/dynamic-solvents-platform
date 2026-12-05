const ALLOWED_POST_AUTH_PATHS = new Set(["/operations", "/client", "/portal", "/portal/invitation", "/login/reset"]);
const DEFAULT_POST_AUTH_PATH = "/operations";

export function safePostAuthRedirect(requested: unknown, trustedOrigin: string): string {
  if (typeof requested !== "string" || !requested.startsWith("/") || requested.startsWith("//"))
    return DEFAULT_POST_AUTH_PATH;

  try {
    const origin = new URL(trustedOrigin).origin;
    const destination = new URL(requested, origin);
    if (destination.origin !== origin || !ALLOWED_POST_AUTH_PATHS.has(destination.pathname))
      return DEFAULT_POST_AUTH_PATH;

    return destination.pathname;
  } catch {
    return DEFAULT_POST_AUTH_PATH;
  }
}

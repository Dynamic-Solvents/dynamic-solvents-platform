export type InviteFragment =
  | { kind: "none" }
  | { kind: "error" }
  | { kind: "session"; flow: "invite" | "recovery"; accessToken: string; refreshToken: string };

export function parseInviteFragment(fragment: string): InviteFragment {
  const params = new URLSearchParams(fragment.startsWith("#") ? fragment.slice(1) : fragment);
  const flow = params.get("type");
  const isEmailAuth = flow === "invite" || flow === "recovery";
  const isExpiredLink = params.get("error") === "access_denied" && Boolean(params.get("error_code"));
  if (!isEmailAuth && !isExpiredLink) return { kind: "none" };

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.has("error") || !accessToken || !refreshToken) return { kind: "error" };
  return { kind: "session", flow: flow as "invite" | "recovery", accessToken, refreshToken };
}

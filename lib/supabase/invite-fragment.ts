export type InviteFragment =
  | { kind: "none" }
  | { kind: "error" }
  | { kind: "session"; accessToken: string; refreshToken: string };

export function parseInviteFragment(fragment: string): InviteFragment {
  const params = new URLSearchParams(fragment.startsWith("#") ? fragment.slice(1) : fragment);
  const isInvite = params.get("type") === "invite";
  const isExpiredLink = params.get("error") === "access_denied" && Boolean(params.get("error_code"));
  if (!isInvite && !isExpiredLink) return { kind: "none" };

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.has("error") || !accessToken || !refreshToken) return { kind: "error" };
  return { kind: "session", accessToken, refreshToken };
}

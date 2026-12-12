import { isIP } from "node:net";
import { hmacSha256Hex } from "./enquiries/fingerprint";

type Action = "contact" | "quote" | "careers";

export function trustedAddress(headers: Headers, cloudflare = globalThis.navigator?.userAgent === "Cloudflare-Workers") {
  // An explicitly trusted proxy must overwrite the header with one address.
  const proxy = !cloudflare && process.env.PUBLIC_FORM_INGRESS === "trusted-proxy";
  const address = headers.get(proxy ? "x-forwarded-for" : "cf-connecting-ip")?.trim();
  if (!address || address.includes("%")) return null;
  const family = isIP(address);
  if (family === 6) return new URL("http://[" + address + "]/").hostname.slice(1, -1);
  return family === 4 ? address : null;
}

export async function verifySubmission(request: Request, token: unknown, action: Action) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || typeof token !== "string" || !token.trim() || token.length > 2048) return null;
  const ip = trustedAddress(request.headers);
  const hashSecret = process.env.ENQUIRY_HASH_SECRET;
  if (!ip || !hashSecret) return null;
  try {
    const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({ secret, response: token }),
    });
    if (!result.ok) return null;
    const verdict = await result.json() as { success?: boolean; action?: string; hostname?: string };
    if (verdict.success !== true || verdict.action !== action || verdict.hostname !== new URL(request.url).hostname) return null;
    return await hmacSha256Hex(hashSecret, ip);
  } catch {
    return null;
  }
}

export async function reserveCareerAttempt(hash: string): Promise<204 | 429 | 503> {
  try {
    const { env } = await import("cloudflare:workers");
    const { CAREER_LIMIT } = env as { CAREER_LIMIT?: DurableObjectNamespace };
    if (!CAREER_LIMIT) return 503;
    const limiter = CAREER_LIMIT.get(CAREER_LIMIT.idFromName(hash));
    const response = await limiter.fetch("https://limit.internal/attempt", { method: "POST" });
    return response.status === 204 || response.status === 429 ? response.status : 503;
  } catch {
    return 503;
  }
}

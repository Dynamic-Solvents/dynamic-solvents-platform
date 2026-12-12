// Keep public/_headers in sync for assets served before the Worker.
// Vinext streams inline hydration scripts and React emits inline styles.
const policy = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Content-Security-Policy": [
    "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'",
    "form-action 'self'", "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:",
    "frame-src https://challenges.cloudflare.com", "connect-src 'self'", "worker-src 'self'",
  ].join("; "),
};

export function secureResponse(response: Response) {
  // Redirects and upstream responses can have immutable headers.
  const result = new Response(response.body, response);
  for (const [name, value] of Object.entries(policy)) {
    // Preserve stricter route-specific policies on private responses.
    if (name === "Referrer-Policy" && result.headers.get(name) === "no-referrer") continue;
    if (name === "Content-Security-Policy" && result.headers.has(name)) result.headers.append(name, value);
    else result.headers.set(name, value);
  }
  return result;
}

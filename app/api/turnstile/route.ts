// The widget's public key can change without rebuilding client assets.
export function GET() {
  return Response.json({ sitekey: process.env.TURNSTILE_SITE_KEY || null }, {
    headers: { "cache-control": "no-store" },
  });
}

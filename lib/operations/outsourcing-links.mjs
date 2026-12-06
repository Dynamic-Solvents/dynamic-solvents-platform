/** Only the server and trusted worker receive this key. Tokens are purpose-separated. */
export async function outsourcingToken(secret, kind, linkKey) {
  if (!/^[a-f0-9]{64}$/.test(secret ?? "") || !["offer", "execution"].includes(kind)
    || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(linkKey ?? "")) {
    throw new Error("Outsourcing link configuration is unavailable.");
  }
  const bytes = Uint8Array.from(secret.match(/../g), pair => Number.parseInt(pair, 16));
  const key = await crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`ds-outsourcing:v1:${kind}:${linkKey.toLowerCase()}`));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
}
export async function outsourcingTokenHash(token) {
  if (!/^[a-f0-9]{64}$/.test(token ?? "")) throw new Error("Invalid outsourcing credential.");
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), byte => byte.toString(16).padStart(2, "0")).join("");
}
export function outsourcingOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("An HTTPS portal origin is required.");
  }
  return url.origin;
}

const entities: Record<string, string> = {
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
};

/** For text and quoted HTML attributes, never script, style, or raw URLs. */
export function escapedHtml(strings: TemplateStringsArray, ...values: readonly string[]): string {
  return strings.reduce((result, fragment, index) => {
    const value = index === 0 ? "" : values[index - 1].replace(/[&<>"']/g, (char) => entities[char]);
    return result + value + fragment;
  }, "");
}

export function trustedMailOrigin(configured: string | undefined, requestOrigin: string, allowLoopback = false): URL {
  const candidate = new URL(configured ?? requestOrigin);
  const loopback = candidate.hostname === "localhost" || candidate.hostname === "127.0.0.1" || candidate.hostname === "[::1]";
  const localException = allowLoopback && loopback && candidate.origin === new URL(requestOrigin).origin;
  if ((!configured && !localException) || (loopback && !localException) ||
      (candidate.protocol !== "https:" && !(localException && candidate.protocol === "http:")) ||
      candidate.username || candidate.password || candidate.pathname !== "/" || candidate.search || candidate.hash) {
    throw new Error("A canonical HTTPS site origin is required for email links.");
  }
  return candidate;
}

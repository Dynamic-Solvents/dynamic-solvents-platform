// Resolves Next's router-bound modules to static stand-ins so client components render in node tests.
const FIXTURE = new URL("../fixtures/next-static.mjs", import.meta.url).href;
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/link" || specifier === "next/image" || specifier === "next/navigation") return { url: FIXTURE, shortCircuit: true };
  return nextResolve(specifier, context);
}
